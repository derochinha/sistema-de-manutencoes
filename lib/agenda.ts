/**
 * Planejamento mensal automático da agenda de manutenções.
 *
 * Regras (resumidas também na tela da agenda):
 * - Só dias úteis (seg–sex), fora dos feriados nacionais.
 * - Todas as paradas de um agrupamento na mesma data e período, na ordem
 *   cadastrada (uma ida só), com um responsável por rota.
 * - Responsivo ao nº de colaboradores disponíveis: rotas em paralelo no
 *   mesmo dia/período até esse limite, sem sobrepor o mesmo colaborador;
 *   carga (unidades + tempo estimado) equilibrada entre eles. Com 1
 *   colaborador o plano espalha mais os dias; com mais, compacta o mês
 *   mantendo os dias de rota espalhados pelas semanas.
 * - Período: respeita o "melhor horário" da maioria do grupo quando
 *   preenchido; sem preenchimento, alterna manhã/tarde entre os grupos,
 *   com os grupos mais pesados de manhã.
 * - Carga estimada por grupo = deslocamento do routeNote (ida/volta à
 *   sede) + atendimento por unidade (service_minutes quando preenchido;
 *   sem preenchimento, assume 40 min por unidade — estimativa ajustável
 *   ao preencher o tempo real no cadastro da unidade).
 * - Periodicidade: mensais entram todo mês; unidades com frequência
 *   maior (ex.: trimestral) só entram se nunca foram visitadas ou se o
 *   vencimento cair até o fim do mês planejado.
 * - Unidade já visitada no mês planejado não é reagendada.
 */

import type { PoolClient } from "pg";

export type AgendaPeriod = "manha" | "tarde";

export interface PlanUnit {
  id: number;
  name: string;
  routeGroup: string;
  sortOrder: number;
  frequencyMonths: number;
  serviceMinutes: number | null;
  bestTime: string | null;
  routeNote: string | null;
  /** Última visita registrada (AAAA-MM-DD) ou null. */
  lastVisitDate: string | null;
  /** Já tem visita registrada no mês planejado. */
  visitedInMonth: boolean;
}

export interface PlannedItem {
  unitId: number;
  unitName: string;
  routeGroup: string;
  plannedDate: string; // AAAA-MM-DD
  period: AgendaPeriod;
  /** Carga estimada do grupo naquele dia, em minutos. */
  groupLoadMinutes: number;
  /** Responsável pela rota (null se não houver colaboradores). */
  collaboratorId: number | null;
}

export interface PlanOptions {
  /** Colaboradores disponíveis, em ordem de preferência. */
  collaboratorIds?: number[];
  /** Slots já ocupados por itens manuais: "data:periodo:colaboradorId". */
  occupiedSlots?: Set<string>;
  /** Carga manual já atribuída por colaborador (minutos estimados). */
  manualLoadByCollaborator?: Map<number, number>;
}

export const DEFAULT_SERVICE_MINUTES = 40;
export const DEFAULT_TRAVEL_MINUTES = 45;
export const PERIOD_CAPACITY_MINUTES = 240;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Domingo de Páscoa (algoritmo de computus gregoriano). */
function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

function shiftDays(date: Date, days: number): string {
  const d = new Date(date.getTime() + days * 86400000);
  return d.toISOString().slice(0, 10);
}

/** Feriados nacionais (fixos + móveis derivados da Páscoa). */
export function nationalHolidays(year: number): Set<string> {
  const fixed = [
    "01-01", // Confraternização Universal
    "04-21", // Tiradentes
    "05-01", // Dia do Trabalho
    "09-07", // Independência
    "10-12", // Nossa Senhora Aparecida
    "11-02", // Finados
    "11-15", // Proclamação da República
    "11-20", // Consciência Negra
    "12-25", // Natal
  ].map((md) => `${year}-${md}`);
  const easter = easterSunday(year);
  const movable = [
    shiftDays(easter, -48), // segunda de Carnaval
    shiftDays(easter, -47), // terça de Carnaval
    shiftDays(easter, -2), // Sexta-feira Santa
    shiftDays(easter, 60), // Corpus Christi
  ];
  return new Set([...fixed, ...movable]);
}

/** Dias úteis do mês (seg–sex, sem feriado nacional), em ordem. */
export function workdaysOfMonth(year: number, month: number): string[] {
  const holidays = nationalHolidays(year);
  const days: string[] = [];
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  for (let day = 1; day <= lastDay; day++) {
    const date = new Date(Date.UTC(year, month - 1, day));
    const dow = date.getUTCDay();
    if (dow === 0 || dow === 6) continue;
    const iso = toIsoDate(year, month, day);
    if (holidays.has(iso)) continue;
    days.push(iso);
  }
  return days;
}

function addMonthsIso(isoDate: string, months: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + months, day));
  if (date.getUTCDate() !== day) date.setUTCDate(0);
  return date.toISOString().slice(0, 10);
}

/** Extrai o deslocamento estimado do routeNote ("≈1h30", "≈48 min"). */
export function travelMinutes(routeNote: string | null): number {
  if (!routeNote) return DEFAULT_TRAVEL_MINUTES;
  const hours = routeNote.match(/(\d+)\s*h\s*(\d+)?/);
  if (hours) return Number(hours[1]) * 60 + Number(hours[2] ?? 0);
  const minutes = routeNote.match(/(\d+)\s*min/);
  if (minutes) return Number(minutes[1]);
  return DEFAULT_TRAVEL_MINUTES;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function preferredPeriod(units: PlanUnit[]): AgendaPeriod | null {
  let morning = 0;
  let afternoon = 0;
  for (const unit of units) {
    if (!unit.bestTime) continue;
    const text = normalize(unit.bestTime);
    if (text.includes("manha")) morning++;
    else if (text.includes("tarde")) afternoon++;
  }
  if (morning === 0 && afternoon === 0) return null;
  return morning >= afternoon ? "manha" : "tarde";
}

interface GroupPlan {
  routeGroup: string;
  units: PlanUnit[];
  loadMinutes: number;
  period: AgendaPeriod | null;
  firstSortOrder: number;
}

/**
 * Gera o planejamento de um mês. `todayIso` evita agendar no passado
 * quando o mês planejado é o mês corrente. `excludeUnitIds` são unidades
 * já agendadas manualmente no mês (não são duplicadas).
 */
export function planMonth(
  units: PlanUnit[],
  year: number,
  month: number,
  todayIso: string,
  excludeUnitIds: Set<number> = new Set(),
  options: PlanOptions = {},
): PlannedItem[] {
  const monthEnd = toIsoDate(
    year,
    month,
    new Date(Date.UTC(year, month, 0)).getUTCDate(),
  );

  const eligible = units.filter((unit) => {
    if (excludeUnitIds.has(unit.id)) return false;
    if (unit.visitedInMonth) return false;
    if (unit.frequencyMonths <= 1) return true;
    if (!unit.lastVisitDate) return true;
    return addMonthsIso(unit.lastVisitDate, unit.frequencyMonths) <= monthEnd;
  });

  const byGroup = new Map<string, PlanUnit[]>();
  for (const unit of eligible) {
    const list = byGroup.get(unit.routeGroup) ?? [];
    list.push(unit);
    byGroup.set(unit.routeGroup, list);
  }

  const groups: GroupPlan[] = [...byGroup.entries()]
    .map(([routeGroup, groupUnits]) => {
      const sorted = [...groupUnits].sort(
        (a, b) => a.sortOrder - b.sortOrder || a.id - b.id,
      );
      const travel = Math.max(...sorted.map((u) => travelMinutes(u.routeNote)));
      const service = sorted.reduce(
        (sum, u) => sum + (u.serviceMinutes ?? DEFAULT_SERVICE_MINUTES),
        0,
      );
      return {
        routeGroup,
        units: sorted,
        loadMinutes: travel + service,
        period: preferredPeriod(sorted),
        firstSortOrder: Math.min(...sorted.map((u) => u.sortOrder)),
      };
    })
    .sort((a, b) => a.firstSortOrder - b.firstSortOrder);

  if (groups.length === 0) return [];

  const isCurrentMonth =
    todayIso.slice(0, 7) === `${year}-${pad(month)}`;
  let days = workdaysOfMonth(year, month);
  if (isCurrentMonth) days = days.filter((day) => day >= todayIso);
  if (days.length === 0) return [];

  // Dias de rota: com C colaboradores, até C rotas em paralelo por dia.
  // Os dias são espalhados pelas semanas do mês.
  const collaboratorIds =
    options.collaboratorIds && options.collaboratorIds.length
      ? options.collaboratorIds
      : [null as unknown as number];
  const capacityPerDay = collaboratorIds.length;
  const routeDaysNeeded = Math.min(
    days.length,
    Math.ceil(groups.length / capacityPerDay),
  );
  const chosenDays: string[] = [];
  {
    const used = new Set<number>();
    for (let i = 0; i < routeDaysNeeded; i++) {
      let index = Math.floor(((i + 0.5) * days.length) / routeDaysNeeded);
      index = Math.min(index, days.length - 1);
      while (used.has(index) && index < days.length - 1) index++;
      while (used.has(index) && index > 0) index--;
      used.add(index);
      chosenDays.push(days[index]);
    }
    chosenDays.sort();
  }

  // Período preferido de cada grupo: best_time, senão pesados de manhã
  // e o restante alternando manhã/tarde.
  const byLoad = [...groups].sort((a, b) => b.loadMinutes - a.loadMinutes);
  const heavyGroups = new Set(
    byLoad.slice(0, Math.ceil(byLoad.length / 4)).map((g) => g.routeGroup),
  );
  let alternate: AgendaPeriod = "tarde";
  const preferredByGroup = new Map<string, AgendaPeriod>();
  for (const group of groups) {
    if (group.period) {
      preferredByGroup.set(group.routeGroup, group.period);
    } else if (
      group.loadMinutes > PERIOD_CAPACITY_MINUTES ||
      heavyGroups.has(group.routeGroup)
    ) {
      preferredByGroup.set(group.routeGroup, "manha");
    } else {
      preferredByGroup.set(group.routeGroup, alternate);
      alternate = alternate === "tarde" ? "manha" : "tarde";
    }
  }

  // Atribuição gulosa do grupo mais pesado para o mais leve: escolhe o
  // (dia, período, colaborador) que equilibra a carga total, respeitando
  // o limite de rotas paralelas por dia e sem sobrepor colaborador.
  const occupied = new Set(options.occupiedSlots ?? []);
  const loadByCollaborator = new Map<number, number>(
    options.manualLoadByCollaborator ?? [],
  );
  const groupsPerDay = new Map<string, number>();
  const assignment = new Map<
    string,
    { date: string; period: AgendaPeriod; collaboratorId: number | null }
  >();

  for (const group of byLoad) {
    const preferred = preferredByGroup.get(group.routeGroup) as AgendaPeriod;
    const periods: AgendaPeriod[] =
      preferred === "manha" ? ["manha", "tarde"] : ["tarde", "manha"];
    let best: {
      date: string;
      period: AgendaPeriod;
      collaboratorId: number | null;
      score: number;
    } | null = null;

    for (const date of chosenDays) {
      if ((groupsPerDay.get(date) ?? 0) >= capacityPerDay) continue;
      for (const period of periods) {
        for (const collaboratorId of collaboratorIds) {
          if (
            collaboratorId !== null &&
            occupied.has(`${date}:${period}:${collaboratorId}`)
          ) {
            continue;
          }
          const currentLoad =
            collaboratorId === null
              ? 0
              : (loadByCollaborator.get(collaboratorId) ?? 0);
          // Menor carga resultante vence; desempate: período preferido,
          // dia com menos rotas e dia mais cedo.
          const sameDay =
            collaboratorId !== null &&
            (occupied.has(`${date}:manha:${collaboratorId}`) ||
              occupied.has(`${date}:tarde:${collaboratorId}`));
          const score =
            (currentLoad + group.loadMinutes) * 1000 +
            (period === preferred ? 0 : 400) +
            (sameDay ? 300 : 0) +
            (groupsPerDay.get(date) ?? 0) * 10 +
            chosenDays.indexOf(date);
          if (!best || score < best.score) {
            best = { date, period, collaboratorId, score };
          }
        }
      }
    }
    // Mês corrente muito avançado: reaproveita o último dia disponível.
    if (!best) {
      best = {
        date: days[days.length - 1],
        period: preferred,
        collaboratorId: collaboratorIds[0],
        score: 0,
      };
    }
    assignment.set(group.routeGroup, best);
    groupsPerDay.set(best.date, (groupsPerDay.get(best.date) ?? 0) + 1);
    if (best.collaboratorId !== null) {
      occupied.add(`${best.date}:${best.period}:${best.collaboratorId}`);
      loadByCollaborator.set(
        best.collaboratorId,
        (loadByCollaborator.get(best.collaboratorId) ?? 0) + group.loadMinutes,
      );
    }
  }

  const items: PlannedItem[] = [];
  for (const group of groups) {
    const slot = assignment.get(group.routeGroup);
    if (!slot) continue;
    for (const unit of group.units) {
      items.push({
        unitId: unit.id,
        unitName: unit.name,
        routeGroup: group.routeGroup,
        plannedDate: slot.date,
        period: slot.period,
        groupLoadMinutes: group.loadMinutes,
        collaboratorId: slot.collaboratorId,
      });
    }
  }
  return items.sort(
    (a, b) =>
      a.plannedDate.localeCompare(b.plannedDate) ||
      a.period.localeCompare(b.period),
  );
}

/* ------------------------------------------------------------------ */
/* Persistência do planejamento (transação recebida de quem chama)     */
/* ------------------------------------------------------------------ */

export function monthRange(year: number, month: number): [string, string] {
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  return [start, end];
}

function toDateOnly(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

type Row = Record<string, unknown>;

async function loadPlanUnits(
  client: PoolClient,
  year: number,
  month: number,
): Promise<PlanUnit[]> {
  const [start, end] = monthRange(year, month);
  const { rows } = await client.query(
    `SELECT un.id, un.name, un.route_group, un.sort_order,
            un.frequency_months, un.service_minutes, un.best_time,
            un.route_note,
            (SELECT MAX(v.visit_date) FROM visits v
              WHERE v.unit_id = un.id) AS last_visit,
            EXISTS (
              SELECT 1 FROM visits v
               WHERE v.unit_id = un.id
                 AND v.visit_date >= $1::date
                 AND v.visit_date <= $2::date
            ) AS visited_in_month
       FROM units un
      WHERE un.active = TRUE
      ORDER BY un.sort_order ASC, un.id ASC`,
    [start, end],
  );
  return (rows as Row[]).map((row) => ({
    id: row.id as number,
    name: row.name as string,
    routeGroup: row.route_group as string,
    sortOrder: row.sort_order as number,
    frequencyMonths: row.frequency_months as number,
    serviceMinutes:
      row.service_minutes === null ? null : Number(row.service_minutes),
    bestTime: (row.best_time as string | null) ?? null,
    routeNote: (row.route_note as string | null) ?? null,
    lastVisitDate: row.last_visit ? toDateOnly(row.last_visit) : null,
    visitedInMonth: Boolean(row.visited_in_month),
  }));
}

/**
 * (Re)gera o planejamento automático do mês: substitui os itens 'auto'
 * e preserva os 'manual' (unidades já agendadas à mão não duplicam).
 * Roda dentro da transação recebida.
 */
export async function generatePlanInTx(
  client: PoolClient,
  year: number,
  month: number,
  userId: number | null,
  today: string,
): Promise<{
  created: number;
  preservedManual: number;
  collaboratorsUsed: number;
}> {
  const [start, end] = monthRange(year, month);
  const manual = await client.query<{
    unit_id: number;
    planned_date: unknown;
    period: string;
    collaborator_id: number | null;
  }>(
    `SELECT unit_id, planned_date, period, collaborator_id
       FROM agenda_items
      WHERE planned_date >= $1::date AND planned_date <= $2::date
        AND source = 'manual'`,
    [start, end],
  );
  const manualUnitIds = new Set(manual.rows.map((r) => r.unit_id));
  const occupiedSlots = new Set<string>();
  const manualLoad = new Map<number, number>();
  for (const row of manual.rows) {
    if (row.collaborator_id !== null) {
      occupiedSlots.add(
        `${toDateOnly(row.planned_date)}:${row.period}:${row.collaborator_id}`,
      );
      manualLoad.set(
        row.collaborator_id,
        (manualLoad.get(row.collaborator_id) ?? 0) + DEFAULT_SERVICE_MINUTES,
      );
    }
  }

  // Colaboradores disponíveis: os primeiros N ativos, conforme a
  // configuração da tela da agenda (padrão 2).
  const setting = await client.query<{ value: string | null }>(
    "SELECT value FROM app_meta WHERE key = 'agenda_available_collaborators'",
  );
  const availableCount = Math.max(
    1,
    Number(setting.rows[0]?.value ?? 2) || 2,
  );
  const collaborators = await client.query<{ id: number }>(
    `SELECT id FROM collaborators WHERE active = TRUE
      ORDER BY sort_order ASC, id ASC LIMIT $1`,
    [availableCount],
  );
  const collaboratorIds = collaborators.rows.map((r) => r.id);

  await client.query(
    `DELETE FROM agenda_items
      WHERE planned_date >= $1::date AND planned_date <= $2::date
        AND source = 'auto'`,
    [start, end],
  );

  const units = await loadPlanUnits(client, year, month);
  const planned = planMonth(units, year, month, today, manualUnitIds, {
    collaboratorIds,
    occupiedSlots,
    manualLoadByCollaborator: manualLoad,
  });
  for (const item of planned) {
    await client.query(
      `INSERT INTO agenda_items
         (unit_id, planned_date, period, source, notes, created_by, collaborator_id)
       VALUES ($1, $2, $3, 'auto', NULL, $4, $5)`,
      [item.unitId, item.plannedDate, item.period, userId, item.collaboratorId],
    );
  }
  return {
    created: planned.length,
    preservedManual: manualUnitIds.size,
    collaboratorsUsed: collaboratorIds.length,
  };
}
