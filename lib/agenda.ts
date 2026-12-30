/**
 * Planejamento mensal automático da agenda de manutenções.
 *
 * Regras (resumidas também na tela da agenda):
 * - CONCENTRAR ENTRE A PRIMEIRA E A SEGUNDA SEMANA do mês (primeiros
 *   10 dias úteis como janela de concentração; ex.: janeiro/2027,
 *   com 01/01 feriado numa sexta, a janela é 04–15/01), mirando cerca
 *   de 4 unidades por dia no total (meta de equilíbrio, não teto
 *   rígido: alguns dias terão 5) e preferindo os dias mais cedo — na
 *   prática continua cabendo na primeira semana na maioria dos
 *   meses. Só dias úteis (seg–sex) fora dos feriados nacionais. O
 *   transbordo permitido é até o fim da segunda semana, nunca depois
 *   do dia 15; se nem assim couber (horário comercial é restrição
 *   dura), o aviso diz quantas unidades ficaram fora da janela e por
 *   quê. Edição manual continua livre para qualquer dia (exceções se
 *   resolvem editando).
 * - Todas as paradas de um agrupamento na mesma data e período, na ordem
 *   cadastrada (uma ida só).
 * - O nº de colaboradores é só um PARÂMETRO DE CAPACIDADE (sem nomes):
 *   controla quantas rotas/unidades cabem por dia e por período, com base
 *   na carga estimada (deslocamento + atendimento, usando os tempos do
 *   cadastro quando preenchidos). Normalmente até esse nº de rotas por
 *   dia; se não couber, compacta com mais de um agrupamento por dia em
 *   períodos distintos e avisa em vez de estourar o horário comercial.
 * - Período: respeita o "melhor horário" da maioria do grupo quando
 *   preenchido; sem preenchimento, alterna manhã/tarde entre os grupos,
 *   com os grupos mais pesados de manhã.
 * - Carga estimada por grupo = deslocamento do routeNote (ida/volta à
 *   sede) + atendimento por unidade (service_minutes quando preenchido;
 *   sem preenchimento, usa os tempos médios informados por Misael em
 *   2026-12-30 pelo tipo de serviço: 120 min (2h) para "Casa de
 *   Bombas + Central de Alarme", 60 min (1h) para "Apenas Central de
 *   Alarme" e 40 min para "Apenas Casa de Bombas" (tipo em branco:
 *   40 min) — ajustáveis ao preencher o tempo da unidade no cadastro.
 *   Casos exclusivos têm 240 min
 *   (4h) cadastrados em service_minutes por backfill único que não
 *   sobrescreve edição manual posterior.
 * - Periodicidade: mensais entram todo mês; unidades com frequência
 *   maior (ex.: trimestral) só entram se nunca foram visitadas ou se o
 *   vencimento cair até o fim do mês planejado.
 * - Unidade já visitada no mês planejado não é reagendada.
 * - Unidades pesadas (muitos dispositivos, marcadas com `heavy` no
 *   cadastro): visita mais demorada,
 *   então a atribuição penaliza empilhar unidade
 *   pesada com outra pesada ou com muitas unidades no mesmo dia
 *   (dia de pesada mira ficar abaixo da meta de ~4).
 * - Horário comercial (2026-12-29, ver lib/schedule.ts): expediente
 *   07:00–16:24, visitas só dentro de 08:00–16:24, almoço padrão
 *   12:00–13:00 sem atendimento. Manhã começa às 08:00; tarde às
 *   13:00 ou quando a manhã estimada terminar. Nenhum período
 *   automático termina depois das 16:24: se a carga não couber na
 *   janela, redistribui para o dia útil seguinte antes de
 *   estourar o horário; se não couber em nenhum dia até o dia 15, o
 *   agrupamento fica fora do automático e o aviso na tela diz o
 *   porquê (edição manual continua livre, com alerta visual quando
 *   estoura o horário).
 * - Equipe mínima (2026-12-30): bombas+alarme = 2 técnicos;
 *   alarme apenas = 2 técnicos (um aciona os dispositivos enquanto
 *   o outro monitora a central); bombas apenas = 1 técnico.
 * - Entidade vinculada / visita única (2026-12-30, configurável
 *   na tela em "Exceções e vínculos", sem código): unidades do
 *   mesmo `linked_group` são basicamente a mesma entidade; a visita
 *   única contabiliza para todos os cadastros, com tempo conjunto
 *   editável (padrão: maior tempo individual — não é a soma) e
 *   equipe mínima editável (padrão 2). Quando a visita única não
 *   for possível (técnicos insuficientes, tempo conjunto não cabe
 *   no horário comercial), o planejamento separa em dias
 *   diferentes e avisa que separou e por quê, sem gerar revisita
 *   de unidade individual. Tempo e equipe individuais também são
 *   editáveis por unidade e prevalecem sobre as médias do tipo.
 * - Regenerar com itens manuais no mês (2026-12-29): o sistema
 *   PERGUNTA se mantém ou descarta os ajustes manuais daquele mês
 *   (modal na tela; API exige o modo). Sem escolha explícita, nada
 *   manual é apagado. Sem itens manuais, regenera direto.
 */

import type { PoolClient } from "pg";
import {
  addWorkingMinutes,
  dayTeamSchedules,
  formatClock,
  PERIOD_WINDOW_MINUTES,
  simulateTeamTasks,
  VISIT_DAY_MINUTES,
  WORK_HOURS,
  type TeamTask,
} from "./schedule";

export type AgendaPeriod = "manha" | "tarde";

export interface PlanUnit {
  id: number;
  name: string;
  routeGroup: string;
  sortOrder: number;
  frequencyMonths: number;
  serviceMinutes: number | null;
  serviceType: string | null;
  bestTime: string | null;
  routeNote: string | null;
  /** Unidade pesada: muitos dispositivos, visita mais demorada. */
  heavy?: boolean;
  /** Entidade vinculada: mesmo valor = visita única p/ todos. */
  linkedGroup?: string | null;
  /** Equipe mínima própria da unidade; null = regra do tipo. */
  minTechnicians?: number | null;
  linkedName?: string | null;
  /** Tempo conjunto da visita única; null = maior individual. */
  linkedJointMinutes?: number | null;
  /** Equipe mínima da visita vinculada; null = 2. */
  linkedMinTechnicians?: number | null;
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
}

/** Ocupação já existente num período, vinda de itens manuais. */
export interface SlotOccupancy {
  routes: number;
  units: number;
  minutes: number;
  /** Tarefas do período (unidades + deslocamento) com equipe mínima. */
  tasks?: TeamTask[];
}

export interface PlanOptions {
  /** Nº de colaboradores disponíveis: parâmetro de capacidade (sem nomes). */
  capacityCollaborators?: number;
  /** Ocupação manual por "data:periodo". */
  manualOccupancy?: Map<string, SlotOccupancy>;
  /** Agrupamentos manuais já presentes por data. */
  manualGroupsPerDay?: Map<string, number>;
  /** Técnicos disponíveis por data (AAAA-MM-DD); sem registro, usa
   * a capacidade padrão do mês. Editável dia a dia (falta/férias). */
  dayTechnicians?: Map<string, number>;
  /** Dia/período onde um item manual do par vinculado já está:
   * a unidade parceira automática entra no mesmo dia/período. */
  manualLinkedSlots?: Map<string, { date: string; period: AgendaPeriod }>;
}

export interface PlanResult {
  items: PlannedItem[];
  /** Aviso de transbordo da janela / capacidade / horário. */
  warning: string | null;
  /** Agrupamentos colocados acima da capacidade estimada. */
  overflowGroups: number;
  /** Agrupamentos fora do automático por não caberem no horário
   * comercial (08:00–16:24) em nenhum dia útil até o dia 15. */
  unscheduledGroups: string[];
  /** Avisos de entidade vinculada separada (fallback) e por quê. */
  linkedPairWarnings: string[];
  /** Unidades planejadas na primeira semana (primeiros 5 dias úteis). */
  firstWeekUnits: number;
  /** Unidades depois da primeira semana (ainda na janela, em geral). */
  outsideFirstWeekUnits: number;
  /** Unidades dentro da janela das duas primeiras semanas (10 dias úteis). */
  windowUnits: number;
  /** Unidades fora da janela das duas primeiras semanas. */
  outsideWindowUnits: number;
}

/** Tempos médios de atendimento informados por Misael em 2026-12-30. */
export const DEFAULT_SERVICE_MINUTES = 40; // Apenas Casa de Bombas (e tipo em branco)
export const ALARM_ONLY_SERVICE_MINUTES = 60; // Apenas Central de Alarme: 1h
export const BOTH_SYSTEMS_SERVICE_MINUTES = 120; // Bombas + alarme: 2h
/** Portas corta-fogo: estimativa conservadora declarada (2h) até
 * o tempo real ser informado — tempo individual editável no
 * cadastro prevalece; não é dado confirmado. */
export const FIRE_DOOR_SERVICE_MINUTES = 120;
/** Casos exclusivos: 4h, via cadastro. */
export const EXCLUSIVE_SERVICE_MINUTES = 240;

/**
 * Tempo de atendimento usado na carga estimada: o tempo do cadastro,
 * quando preenchido (casos exclusivos têm 240 min cadastrados);
 * senão, o tempo médio do tipo de serviço informado em 2026-12-30
 * (120 min bombas+alarme, 60 min só alarme, 40 min só bombas).
 * Unidade pesada não altera o tempo: usa o padrão do tipo salvo
 * edição manual; `heavy` só penaliza o empilhamento.
 */
export function estimatedServiceMinutes(unit: {
  serviceMinutes: number | null;
  serviceType: string | null;
  heavy?: boolean;
}): number {
  if (unit.serviceMinutes !== null) return unit.serviceMinutes;
  const type = (unit.serviceType ?? "").toLowerCase();
  if (type.includes("corta-fogo") || type.includes("porta")) {
    return FIRE_DOOR_SERVICE_MINUTES;
  }
  const alarm = type.includes("alarme");
  const pumps = type.includes("bomba");
  if (alarm && pumps) return BOTH_SYSTEMS_SERVICE_MINUTES;
  if (alarm) return ALARM_ONLY_SERVICE_MINUTES;
  return DEFAULT_SERVICE_MINUTES;
}
/**
 * Equipe mínima da visita (regra de Misael em 2026-12-30):
 * "Casa de Bombas + Central de Alarme" exige 2 técnicos;
 * "Apenas Central de Alarme" também exige 2 (um aciona os
 * dispositivos enquanto o outro monitora a central);
 * "Apenas Casa de Bombas" e "Portas Corta-Fogo" podem ser
 * 1 técnico (padrão inicial declarado, editável por unidade).
 */
export function minimumTechnicians(unit: {
  serviceType: string | null;
  minTechnicians?: number | null;
}): number {
  if (unit.minTechnicians) return unit.minTechnicians;
  const type = (unit.serviceType ?? "").toLowerCase();
  return type.includes("alarme") ? 2 : 1;
}

/** Tempo conjunto da visita única: o editado na entidade vinculada
 * ou, sem edição, o maior tempo individual (premissa declarada —
 * a visita única contabiliza para todos, não é a soma). */
export function linkedJointMinutes(units: {
  serviceMinutes: number | null;
  serviceType: string | null;
  heavy?: boolean;
  linkedJointMinutes?: number | null;
}[]): number {
  const edited = units.find((u) => u.linkedJointMinutes != null)?.linkedJointMinutes;
  if (edited != null) return edited;
  return Math.max(...units.map((u) => estimatedServiceMinutes(u)));
}

/** Equipe mínima da visita vinculada: a editada ou 2. */
export function linkedMinTechnicians(units: {
  linkedMinTechnicians?: number | null;
}[]): number {
  return units.find((u) => u.linkedMinTechnicians != null)?.linkedMinTechnicians ?? 2;
}

/** Tarefas de um conjunto de unidades do mesmo agrupamento/período:
 * deslocamento uma vez (equipe da rota) + cada unidade inteira com
 * sua equipe mínima — unidade nunca é dividida (sem revisita).
 * Unidades da mesma entidade vinculada presentes juntas viram UMA
 * tarefa de visita única (tempo conjunto, equipe da visita
 * vinculada): a visita contabiliza para todos os cadastros. */
export function groupTasks(
  units: {
    serviceMinutes: number | null;
    serviceType: string | null;
    heavy?: boolean;
    routeNote: string | null;
    minTechnicians?: number | null;
    linkedGroup?: string | null;
    linkedJointMinutes?: number | null;
    linkedMinTechnicians?: number | null;
  }[],
): TeamTask[] {
  if (units.length === 0) return [];
  const travel = Math.max(...units.map((u) => travelMinutes(u.routeNote)));
  const linkedSets = new Map<string, typeof units>();
  for (const unit of units) {
    if (!unit.linkedGroup) continue;
    const list = linkedSets.get(unit.linkedGroup) ?? [];
    list.push(unit);
    linkedSets.set(unit.linkedGroup, list);
  }
  const jointSets = [...linkedSets.values()].filter((list) => list.length >= 2);
  const jointUnitSet = new Set(jointSets.flat());
  const routeTeam = Math.max(
    ...units.map((u) => minimumTechnicians(u)),
    ...jointSets.map((list) => linkedMinTechnicians(list)),
  );
  return [
    { minutes: travel, technicians: routeTeam },
    ...jointSets.map((list) => ({
      minutes: linkedJointMinutes(list),
      technicians: linkedMinTechnicians(list),
    })),
    ...units
      .filter((u) => !jointUnitSet.has(u))
      .map((u) => ({
        minutes: estimatedServiceMinutes(u),
        technicians: minimumTechnicians(u),
      })),
  ];
}

export const DEFAULT_TRAVEL_MINUTES = 45;
/** Janela nominal da manhã (08:00–12:00), ver lib/schedule.ts. */
export const PERIOD_CAPACITY_MINUTES = PERIOD_WINDOW_MINUTES.manha;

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

/** Meta de equilíbrio do planejamento: ~4 unidades por dia. */
export const TARGET_UNITS_PER_DAY = 4;

function workdaysUntil(year: number, month: number, lastDay: number): string[] {
  const holidays = nationalHolidays(year);
  const days: string[] = [];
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

/**
 * Dias úteis da PRIMEIRA SEMANA do mês: os primeiros 5 dias úteis
 * (seg–sex, sem feriado nacional) — a primeira semana de trabalho.
 * Ex.: janeiro/2027 começa com feriado na sexta 01/01, então a
 * primeira semana é 04–08/01.
 */
export function workdaysOfFirstWeek(year: number, month: number): string[] {
  return workdaysUntil(year, month, 15).slice(0, 5);
}

/**
 * Janela de concentração: as duas primeiras semanas do mês, ou seja,
 * os primeiros 10 dias úteis (limitados ao dia 15). As manutenções
 * devem ocorrer entre a primeira e a segunda semana.
 */
export function workdaysOfFirstTwoWeeks(year: number, month: number): string[] {
  return workdaysUntil(year, month, 15).slice(0, 10);
}

/**
 * Dias úteis até o dia 15: janela máxima do automático. A
 * concentração mira as duas primeiras semanas (10 dias úteis); o
 * transbordo mínimo usa os dias seguintes desta lista, nunca depois
 * do dia 15.
 */
export function workdaysOfFirstFortnight(year: number, month: number): string[] {
  return workdaysUntil(year, month, 15);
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
  /** routeGroup ou routeGroup#n quando o agrupamento é dividido em
   * partes que cabem inteiras num dia (sem revisita). */
  key: string;
  routeGroup: string;
  units: PlanUnit[];
  loadMinutes: number;
  tasks: TeamTask[];
  minTechnicians: number;
  period: AgendaPeriod | null;
  firstSortOrder: number;
  /** Entidade vinculada (visita única); separação só como fallback avisado. */
  linkedGroup: string | null;
  /** Dia/período manual do parceiro, quando houver. */
  manualSlot: { date: string; period: AgendaPeriod } | null;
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
): PlanResult {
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

  const referenceTechnicians = Math.max(
    1,
    Math.floor(options.capacityCollaborators ?? 2) || 1,
  );
  const groups: GroupPlan[] = [];
  const buildGroup = (
    key: string,
    routeGroup: string,
    chunk: PlanUnit[],
    linkedGroup: string | null,
    manualSlot: { date: string; period: AgendaPeriod } | null,
  ): GroupPlan => {
    const travel = Math.max(...chunk.map((u) => travelMinutes(u.routeNote)));
    const isJointVisit = linkedGroup !== null && chunk.length >= 2;
    const service = isJointVisit
      ? linkedJointMinutes(chunk)
      : chunk.reduce((sum, u) => sum + estimatedServiceMinutes(u), 0);
    // Parceiro manual já representa a visita única (deslocamento +
    // tempo conjunto contados na ocupação manual): a parceira
    // automática entra no mesmo dia sem carga extra.
    const joinsManualJointVisit =
      linkedGroup !== null && manualSlot !== null && chunk.length === 1;
    const tasks = joinsManualJointVisit
      ? []
      : manualSlot
        ? groupTasks(chunk).slice(1)
        : groupTasks(chunk);
    return {
      key,
      routeGroup,
      units: chunk,
      loadMinutes: joinsManualJointVisit
        ? 0
        : (manualSlot ? 0 : travel) + service,
      tasks,
      minTechnicians: isJointVisit || joinsManualJointVisit
        ? linkedMinTechnicians(chunk)
        : Math.max(...chunk.map((u) => minimumTechnicians(u))),
      period: manualSlot?.period ?? preferredPeriod(chunk),
      firstSortOrder: Math.min(...chunk.map((u) => u.sortOrder)),
      linkedGroup,
      manualSlot,
    };
  };
  const makeGroup = (
    key: string,
    routeGroup: string,
    chunk: PlanUnit[],
    linkedGroup: string | null,
    manualSlot: { date: string; period: AgendaPeriod } | null,
  ) => {
    groups.push(buildGroup(key, routeGroup, chunk, linkedGroup, manualSlot));
  };

  // Entidade vinculada (2026-12-30): unidades com o mesmo
  // linked_group são a mesma entidade — visita única com tempo
  // conjunto contabilizando para todos. Só separa (fallback, com
  // aviso) quando a visita única não for possível no mês.
  const linkedSets = new Map<string, PlanUnit[]>();
  for (const unit of eligible) {
    if (!unit.linkedGroup) continue;
    const list = linkedSets.get(unit.linkedGroup) ?? [];
    list.push(unit);
    linkedSets.set(unit.linkedGroup, list);
  }
  const linkedUnitIds = new Set<number>();
  for (const [linkedGroup, linkedUnits] of linkedSets) {
    const manualSlot = options.manualLinkedSlots?.get(linkedGroup) ?? null;
    // Uma unidade só, sem parceiro manual: parceiro já visitado no
    // mês; segue o fluxo normal do agrupamento.
    if (linkedUnits.length < 2 && !manualSlot) continue;
    const sorted = [...linkedUnits].sort(
      (a, b) => a.sortOrder - b.sortOrder || a.id - b.id,
    );
    for (const unit of sorted) linkedUnitIds.add(unit.id);
    makeGroup(
      `vinculado:${linkedGroup}`,
      sorted[0].routeGroup,
      sorted,
      linkedGroup,
      manualSlot,
    );
  }

  const byGroup = new Map<string, PlanUnit[]>();
  for (const unit of eligible) {
    if (linkedUnitIds.has(unit.id)) continue;
    const list = byGroup.get(unit.routeGroup) ?? [];
    list.push(unit);
    byGroup.set(unit.routeGroup, list);
  }

  // Agrupamentos divididos em partes que cabem INTEIRAS num dia
  // (sem revisita, 2026-12-30): se o agrupamento todo, com a equipe
  // mínima de cada unidade e os técnicos padrão do mês, não termina
  // até as 16:24, ele é repartido na ordem cadastrada em partes que
  // cabem — cada unidade sempre inteira num único dia/período.
  // Entidade vinculada não entra nesta repartição (fallback é por unidade, com aviso).
  for (const [routeGroup, groupUnits] of byGroup.entries()) {
    const sorted = [...groupUnits].sort(
      (a, b) => a.sortOrder - b.sortOrder || a.id - b.id,
    );
    const chunks: PlanUnit[][] = [];
    let current: PlanUnit[] = [];
    for (const unit of sorted) {
      const candidate = [...current, unit];
      const fits =
        simulateTeamTasks(groupTasks(candidate), referenceTechnicians) <=
        VISIT_DAY_MINUTES;
      if (current.length > 0 && !fits) {
        chunks.push(current);
        current = [unit];
      } else {
        current = candidate;
      }
    }
    if (current.length > 0) chunks.push(current);
    chunks.forEach((chunk, index) => {
      makeGroup(
        chunks.length > 1 ? `${routeGroup}#${index + 1}` : routeGroup,
        routeGroup,
        chunk,
        null,
        null,
      );
    });
  }
  groups.sort((a, b) => a.firstSortOrder - b.firstSortOrder);

  if (groups.length === 0) {
    return {
      items: [],
      warning: null,
      overflowGroups: 0,
      unscheduledGroups: [],
      linkedPairWarnings: [],
      firstWeekUnits: 0,
      outsideFirstWeekUnits: 0,
      windowUnits: 0,
      outsideWindowUnits: 0,
    };
  }

  // Alvo: entre a primeira e a segunda semana (10 dias úteis),
  // ~4 unidades/dia, preferindo os dias mais cedo. Janela máxima
  // do automático: dias úteis até o dia 15, para o transbordo mínimo.
  // No mês corrente, nunca no passado.
  const isCurrentMonth = todayIso.slice(0, 7) === `${year}-${pad(month)}`;
  const firstWeekDaySet = new Set(workdaysOfFirstWeek(year, month));
  const windowDaySet = new Set(workdaysOfFirstTwoWeeks(year, month));
  let days = workdaysOfFirstFortnight(year, month);
  if (isCurrentMonth) days = days.filter((day) => day >= todayIso);
  if (days.length === 0) {
    return {
      items: [],
      warning:
        "Não há dias úteis restantes até o dia 15 deste mês, então " +
        "nada foi agendado automaticamente. Adicione os itens " +
        "manualmente ou gere o planejamento do próximo mês.",
      overflowGroups: groups.length,
      unscheduledGroups: groups.map((g) => g.routeGroup),
      linkedPairWarnings: [],
      firstWeekUnits: 0,
      outsideFirstWeekUnits: 0,
      windowUnits: 0,
      outsideWindowUnits: 0,
    };
  }

  // Capacidade: o nº de colaboradores é só um parâmetro (sem nomes).
  // Normal: até esse nº de rotas por dia. Se não couber nos dias
  // candidatos, compacta até o dobro (um agrupamento por período para
  // cada colaborador); acima disso, coloca mesmo assim dentro da
  // janela (até o dia 15) e do horário comercial, e avisa.
  const capacity = Math.max(
    1,
    Math.floor(options.capacityCollaborators ?? 2) || 1,
  );
  let groupsPerDayCap = capacity;
  if (Math.ceil(groups.length / groupsPerDayCap) > days.length) {
    groupsPerDayCap = capacity * 2;
  }
  if (Math.ceil(groups.length / groupsPerDayCap) > days.length) {
    groupsPerDayCap = Math.ceil(groups.length / days.length);
  }

  // Período preferido de cada grupo: best_time, senão pesados de manhã
  // e o restante alternando manhã/tarde.
  const byLoad = [...groups].sort((a, b) => {
    // Par vinculado primeiro (indivisível; parceiro manual tem dia
    // fixo), depois do mais pesado para o mais leve.
    const rank = (g: GroupPlan) => (g.manualSlot ? 0 : g.linkedGroup ? 1 : 2);
    return rank(a) - rank(b) || b.loadMinutes - a.loadMinutes;
  });
  const heavyGroups = new Set(
    byLoad.slice(0, Math.ceil(byLoad.length / 4)).map((g) => g.key),
  );
  let alternate: AgendaPeriod = "tarde";
  const preferredByGroup = new Map<string, AgendaPeriod>();
  for (const group of groups) {
    if (group.period) {
      preferredByGroup.set(group.key, group.period);
    } else if (
      group.loadMinutes > PERIOD_CAPACITY_MINUTES ||
      heavyGroups.has(group.key)
    ) {
      preferredByGroup.set(group.key, "manha");
    } else {
      preferredByGroup.set(group.key, alternate);
      alternate = alternate === "tarde" ? "manha" : "tarde";
    }
  }

  // Atribuição gulosa do grupo mais pesado para o mais leve,
  // concentrando entre a primeira e a segunda semana com
  // ~4 unidades/dia. Horário
  // comercial é restrição dura do automático: o período estimado
  // (carga dividida entre os colaboradores, manhã a partir das
  // 08:00, tarde a partir das 13:00 ou do fim da manhã, pulando o
  // almoço) nunca termina depois das 16:24 — transbordar para o dia
  // útil seguinte vem antes de estourar o horário. Níveis (tier):
  // 0 = dentro da capacidade (rotas/dia) e do horário comercial;
  // 1 = compactação (mais rotas no dia), ainda dentro do horário;
  // 2 = rotas do período acima da capacidade, dentro do horário;
  // 3 = estouraria as 16:24 em qualquer dia — fica fora do automático
  //     e o aviso nomeia o agrupamento.
  const occupancy = new Map<string, SlotOccupancy>();
  for (const [key, value] of options.manualOccupancy ?? []) {
    occupancy.set(key, { ...value });
  }
  const groupsPerDay = new Map<string, number>(
    options.manualGroupsPerDay ?? [],
  );
  const dayMinutes = new Map<string, number>();
  const dayUnits = new Map<string, number>();
  const dayHeavy = new Map<string, number>();
  const dayExclusive = new Map<string, number>();
  for (const [key, value] of occupancy) {
    const date = key.slice(0, 10);
    dayMinutes.set(date, (dayMinutes.get(date) ?? 0) + value.minutes);
    dayUnits.set(date, (dayUnits.get(date) ?? 0) + value.units);
  }
  const assignment = new Map<
    string,
    { date: string; period: AgendaPeriod; tier: number }
  >();
  const unscheduledGroups: string[] = [];
  const separatedLinked: { group: GroupPlan; reason: string }[] = [];
  const queue = [...byLoad];
  for (let queueIndex = 0; queueIndex < queue.length; queueIndex++) {
    const group = queue[queueIndex];
    const preferred = preferredByGroup.get(group.key) as AgendaPeriod;
    // Par vinculado com parceiro manual: só o dia/período do parceiro.
    const periods: AgendaPeriod[] = group.manualSlot
      ? [group.manualSlot.period]
      : preferred === "manha"
        ? ["manha", "tarde"]
        : ["tarde", "manha"];
    const candidateDays = group.manualSlot ? [group.manualSlot.date] : days;
    let best: {
      date: string;
      period: AgendaPeriod;
      tier: number;
      score: number;
    } | null = null;

    for (const date of candidateDays) {
      const dayGroups = groupsPerDay.get(date) ?? 0;
      for (const period of periods) {
        const slot = occupancy.get(`${date}:${period}`) ?? {
          routes: 0,
          units: 0,
          minutes: 0,
        };
        const other = occupancy.get(
          `${date}:${period === "manha" ? "tarde" : "manha"}`,
        ) ?? { routes: 0, units: 0, minutes: 0 };
        // Horário estimado do dia com este grupo no período: manhã e
        // tarde recalculadas juntas (a tarde pode ser empurrada pela
        // manhã). Fora do horário se qualquer período passar das
        // 16:24 — inclusive um período manual já estourado, caso em
        // que o automático não empilha mais carga naquele dia.
        // Técnicos disponíveis NESTE dia (editável dia a dia;
        // padrão = capacidade do mês) e equipe mínima do grupo:
        // unidade com alarme nunca cai em dia com menos de 2 técnicos.
        const dayTechnicians = Math.max(
          0,
          Math.floor(options.dayTechnicians?.get(date) ?? capacity) || 0,
        );
        const teamOk = group.minTechnicians <= dayTechnicians;
        // Sem revisita: simula o dia inteiro com a equipe mínima de
        // cada unidade; só agenda se tudo terminar até as 16:24.
        const schedules = dayTeamSchedules(
          period === "manha"
            ? [...(slot.tasks ?? []), ...group.tasks]
            : (other.tasks ?? []),
          period === "tarde"
            ? [...(slot.tasks ?? []), ...group.tasks]
            : (other.tasks ?? []),
          dayTechnicians,
        );
        const timeOk =
          teamOk &&
          !(schedules.manha?.overflows ?? false) &&
          !(schedules.tarde?.overflows ?? false);
        const routesOk = slot.routes < Math.max(1, dayTechnicians);
        let tier: number;
        if (!timeOk) tier = 3;
        else if (dayGroups < groupsPerDayCap && routesOk) tier = 0;
        else if (routesOk) tier = 1;
        else tier = 2;
        // Dentro do nível, nesta ordem de peso: ficar na janela das
        // duas primeiras semanas (preferindo a primeira); não passar
        // muito da meta de ~4 unidades/dia (5 é
        // aceitável, 6+ só se transbordar for pior); dia de unidade
        // pesada mais leve e sem empilhar pesadas; período
        // preferido; dia com menos carga/unidades; dia mais cedo.
        const resultingUnits =
          (dayUnits.get(date) ?? 0) + group.units.length;
        const excess = resultingUnits - TARGET_UNITS_PER_DAY;
        const excessPenalty =
          excess <= 0
            ? 0
            : excess === 1
              ? 600_000
              : 600_000 + (excess - 1) * 4_000_000;
        const groupHeavy = group.units.filter((u) => u.heavy).length;
        const dayHasHeavy = (dayHeavy.get(date) ?? 0) > 0;
        const heavyPenalty =
          groupHeavy > 0 && dayHasHeavy
            ? 1_200_000
            : (groupHeavy > 0 || dayHasHeavy) &&
                resultingUnits > TARGET_UNITS_PER_DAY
              ? 300_000
              : 0;
        // Casos exclusivos de 4h (2026-12-30) não empilham: um
        // agrupamento com unidade de 240 min ou mais evita dia que já
        // tenha outra exclusiva.
        const groupExclusive = group.units.filter(
          (u) => estimatedServiceMinutes(u) >= EXCLUSIVE_SERVICE_MINUTES,
        ).length;
        const exclusivePenalty =
          groupExclusive > 0 && (dayExclusive.get(date) ?? 0) > 0
            ? 1_500_000
            : 0;
        const score =
          tier * 10_000_000 +
          (windowDaySet.has(date) ? (firstWeekDaySet.has(date) ? 0 : 250_000) : 3_000_000) +
          excessPenalty +
          heavyPenalty +
          exclusivePenalty +
          (period === preferred ? 0 : 100_000) +
          ((dayMinutes.get(date) ?? 0) + group.loadMinutes) * 10 +
          resultingUnits * 100 +
          Math.max(0, days.indexOf(date)) * 20_000;
        if (!best || score < best.score) {
          best = { date, period, tier, score };
        }
      }
    }
    // days nunca é vazio aqui, então best sempre existe.
    const chosen = best as { date: string; period: AgendaPeriod; tier: number };
    if (chosen.tier >= 3) {
      // Não coube no horário comercial em nenhum dia útil até o
      // dia 15: não agenda fora do horário; avisa e deixa para
      // edição manual / mais colaboradores.
      if (group.linkedGroup && (group.units.length >= 2 || group.manualSlot)) {
        // Fallback da entidade vinculada: visita única impossível
        // neste mês — separa em dias diferentes, com aviso, sem
        // gerar revisita de unidade individual.
        const candidateTechs = (group.manualSlot
          ? [group.manualSlot.date]
          : days
        ).map((date) =>
          Math.max(0, Math.floor(options.dayTechnicians?.get(date) ?? capacity) || 0),
        );
        const reason = group.manualSlot
          ? `o parceiro já está planejado manualmente em ${group.manualSlot.date.split("-").reverse().join("/")} e a visita única não coube nesse dia com os técnicos disponíveis`
          : Math.max(...candidateTechs) < group.minTechnicians
            ? `técnicos insuficientes em todos os dias da janela (visita única exige ${group.minTechnicians})`
            : `o tempo conjunto da visita única não coube no horário comercial em nenhum dia da janela com os técnicos disponíveis`;
        separatedLinked.push({ group, reason });
        const singles = group.units.map((unit) =>
          buildGroup(
            `vinculado-separado:${group.linkedGroup}:${unit.id}`,
            unit.routeGroup,
            [unit],
            null,
            null,
          ),
        );
        queue.splice(queueIndex + 1, 0, ...singles);
        groups.push(...singles);
        continue;
      }
      unscheduledGroups.push(group.routeGroup);
      continue;
    }
    assignment.set(group.key, chosen);
    groupsPerDay.set(chosen.date, (groupsPerDay.get(chosen.date) ?? 0) + 1);
    const key = `${chosen.date}:${chosen.period}`;
    const slot = occupancy.get(key) ?? {
      routes: 0,
      units: 0,
      minutes: 0,
      tasks: [],
    };
    slot.routes += 1;
    slot.units += group.units.length;
    slot.minutes += group.loadMinutes;
    slot.tasks = [...(slot.tasks ?? []), ...group.tasks];
    occupancy.set(key, slot);
    dayMinutes.set(
      chosen.date,
      (dayMinutes.get(chosen.date) ?? 0) + group.loadMinutes,
    );
    dayUnits.set(
      chosen.date,
      (dayUnits.get(chosen.date) ?? 0) + group.units.length,
    );
    dayHeavy.set(
      chosen.date,
      (dayHeavy.get(chosen.date) ?? 0) +
        group.units.filter((u) => u.heavy).length,
    );
    dayExclusive.set(
      chosen.date,
      (dayExclusive.get(chosen.date) ?? 0) +
        group.units.filter(
          (u) => estimatedServiceMinutes(u) >= EXCLUSIVE_SERVICE_MINUTES,
        ).length,
    );
  }

  const compactedGroups = groups.filter((group) => {
    const slot = assignment.get(group.key);
    return slot !== undefined && slot.tier >= 1;
  }).length;
  const overflowGroups = compactedGroups + unscheduledGroups.length;
  let firstWeekUnits = 0;
  let outsideFirstWeekUnits = 0;
  let windowUnits = 0;
  let outsideWindowUnits = 0;
  for (const group of groups) {
    const slot = assignment.get(group.key);
    if (!slot) continue;
    if (firstWeekDaySet.has(slot.date)) firstWeekUnits += group.units.length;
    else outsideFirstWeekUnits += group.units.length;
    if (windowDaySet.has(slot.date)) windowUnits += group.units.length;
    else outsideWindowUnits += group.units.length;
  }
  const warningParts: string[] = [];
  if (outsideWindowUnits > 0) {
    const windowWorkdays = days.filter((d) => windowDaySet.has(d)).length;
    warningParts.push(
      `${outsideWindowUnits} unidade${outsideWindowUnits > 1 ? "s ficaram" : " ficou"} ` +
        `fora da janela das duas primeiras semanas (transbordo mínimo ` +
        `para os dias úteis seguintes, nunca depois do dia 15): a ` +
        `janela tem ${windowWorkdays} ` +
        `${windowWorkdays === 1 ? "dia útil" : "dias úteis"} e, com a meta de ` +
        `~${TARGET_UNITS_PER_DAY} unidades/dia, as regras das unidades ` +
        "pesadas e o horário comercial (08:00–16:24), não coube tudo " +
        "nela sem estourar o dia. Edição manual continua livre.",
    );
  }
  // Entidade vinculada separada (fallback): aviso explícito de
  // que separou e por quê, com o caminho de ajuste na tela.
  const linkedPairWarnings: string[] = [];
  const fmtDuration = (minutes: number) =>
    minutes % 60 === 0
      ? `${minutes / 60}h`
      : `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}`;
  for (const { group, reason } of separatedLinked) {
    const names = group.units.map((u) => u.name).join(" + ");
    const entityName = group.units[0]?.linkedName ?? names;
    linkedPairWarnings.push(
      `Entidade vinculada ${entityName} (${names}) foi separada ` +
        `em dias diferentes neste mês: ${reason}. A visita única ` +
        `seria de ${fmtDuration(linkedJointMinutes(group.units))} ` +
        `com equipe mínima de ${linkedMinTechnicians(group.units)} ` +
        `técnicos, contabilizando para todos os cadastros. Para ` +
        `voltar à visita única, ajuste o tempo conjunto/equipe em ` +
        `"Exceções e vínculos" ou os técnicos de um dia e gere o ` +
        `planejamento de novo.`,
    );
  }
  warningParts.push(...linkedPairWarnings);
  const unscheduledPlain = unscheduledGroups;
  if (unscheduledPlain.length > 0) {
    warningParts.push(
      `${unscheduledPlain.join(", ")} não coube` +
        (unscheduledPlain.length > 1 ? "ram" : "") +
        ` no horário comercial das visitas (08:00–${Math.floor(WORK_HOURS.workdayEnd / 60)}:${String(WORK_HOURS.workdayEnd % 60).padStart(2, "0")}, ` +
        "com almoço 12:00–13:00) em nenhum dia útil até o dia 15 " +
        "com os técnicos disponíveis de cada dia e a equipe mínima " +
        "de cada unidade (bombas+alarme e alarme apenas exigem 2 " +
        "técnicos; bombas apenas, 1), então " +
        "ficou fora do planejamento automático para não gerar " +
        "revisita. Aumente os técnicos de algum dia ou adicione " +
        "manualmente.",
    );
  }
  if (compactedGroups > 0) {
    warningParts.push(
      `A capacidade de ${capacity} colaborador${capacity > 1 ? "es" : ""} ` +
        `não coube folgada: ${compactedGroups} ` +
        `agrupamento${compactedGroups > 1 ? "s ficaram" : " ficou"} ` +
        "compactado(s) dentro do horário comercial, acima da " +
        "capacidade estimada por dia/período. Aumente o nº de " +
        "colaboradores ou mova itens manualmente se ficar pesado.",
    );
  }
  const warning = warningParts.length > 0 ? warningParts.join(" ") : null;

  const items: PlannedItem[] = [];
  for (const group of groups) {
    const slot = assignment.get(group.key);
    if (!slot) continue;
    for (const unit of group.units) {
      items.push({
        unitId: unit.id,
        unitName: unit.name,
        routeGroup: group.routeGroup,
        plannedDate: slot.date,
        period: slot.period,
        groupLoadMinutes: group.loadMinutes,
      });
    }
  }
  items.sort(
    (a, b) =>
      a.plannedDate.localeCompare(b.plannedDate) ||
      a.period.localeCompare(b.period),
  );
  return {
    items,
    warning,
    overflowGroups,
    unscheduledGroups,
    linkedPairWarnings,
    firstWeekUnits,
    outsideFirstWeekUnits,
    windowUnits,
    outsideWindowUnits,
  };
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
            un.frequency_months, un.service_minutes, un.service_type, un.best_time,
            un.route_note, un.heavy, un.linked_group, un.min_technicians,
            le.name AS linked_name, le.joint_minutes AS linked_joint_minutes,
            le.min_technicians AS linked_min_technicians,
            (SELECT MAX(v.visit_date) FROM visits v
              WHERE v.unit_id = un.id) AS last_visit,
            EXISTS (
              SELECT 1 FROM visits v
               WHERE v.unit_id = un.id
                 AND v.visit_date >= $1::date
                 AND v.visit_date <= $2::date
            ) AS visited_in_month
       FROM units un
       LEFT JOIN linked_entities le ON le.group_key = un.linked_group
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
    serviceType: (row.service_type as string | null) ?? null,
    bestTime: (row.best_time as string | null) ?? null,
    routeNote: (row.route_note as string | null) ?? null,
    heavy: Boolean(row.heavy),
    linkedGroup: (row.linked_group as string | null) ?? null,
    minTechnicians:
      row.min_technicians === null || row.min_technicians === undefined
        ? null
        : Number(row.min_technicians),
    linkedName: (row.linked_name as string | null) ?? null,
    linkedJointMinutes:
      row.linked_joint_minutes === null || row.linked_joint_minutes === undefined
        ? null
        : Number(row.linked_joint_minutes),
    linkedMinTechnicians:
      row.linked_min_technicians === null || row.linked_min_technicians === undefined
        ? null
        : Number(row.linked_min_technicians),
    lastVisitDate: row.last_visit ? toDateOnly(row.last_visit) : null,
    visitedInMonth: Boolean(row.visited_in_month),
  }));
}

/**
 * O que fazer com os itens manuais do mês ao regenerar (2026-12-29):
 * a tela pergunta ao usuário e o servidor só descarta com escolha
 * explícita. "keep" preserva os manuais e regenera os automáticos ao
 * redor; "discard" apaga os manuais do mês e gera tudo do zero.
 */
export type ManualMode = "keep" | "discard";

/**
 * (Re)gera o planejamento automático do mês: substitui os itens 'auto'.
 * Os itens 'manual' são preservados (unidades já agendadas à mão não
 * duplicam), salvo quando `manualMode === "discard"` — escolha
 * explícita do usuário na confirmação da tela; o padrão é preservar,
 * então nenhuma chamada sem modo apaga ajuste manual. Só itens de
 * agenda do mês são tocados: visitas/histórico e outros meses nunca.
 * Roda dentro da transação recebida.
 */
export async function generatePlanInTx(
  client: PoolClient,
  year: number,
  month: number,
  userId: number | null,
  today: string,
  manualMode: ManualMode = "keep",
): Promise<{
  created: number;
  preservedManual: number;
  discardedManual: number;
  capacityCollaborators: number;
  warning: string | null;
  overflowGroups: number;
  unscheduledGroups: string[];
  linkedPairWarnings: string[];
  firstWeekUnits: number;
  outsideFirstWeekUnits: number;
  windowUnits: number;
  outsideWindowUnits: number;
}> {
  const [start, end] = monthRange(year, month);
  const manual = await client.query<{
    unit_id: number;
    planned_date: unknown;
    period: string;
    route_group: string;
    service_minutes: number | null;
    service_type: string | null;
    route_note: string | null;
    heavy: boolean | null;
    linked_group: string | null;
    min_technicians: number | null;
    linked_joint_minutes: number | null;
    linked_min_technicians: number | null;
  }>(
    `SELECT a.unit_id, a.planned_date, a.period,
            un.route_group, un.service_minutes, un.service_type, un.route_note, un.heavy, un.linked_group,
            un.min_technicians, le.joint_minutes AS linked_joint_minutes,
            le.min_technicians AS linked_min_technicians
       FROM agenda_items a
       JOIN units un ON un.id = a.unit_id
       LEFT JOIN linked_entities le ON le.group_key = un.linked_group
      WHERE a.planned_date >= $1::date AND a.planned_date <= $2::date
        AND a.source = 'manual'`,
    [start, end],
  );
  const discardManual = manualMode === "discard";
  const manualUnitIds = discardManual
    ? new Set<number>()
    : new Set(manual.rows.map((r) => r.unit_id));
  // Ocupação dos itens manuais conta para a capacidade do dia/período.
  const manualOccupancy = new Map<string, SlotOccupancy>();
  const manualGroupsPerDay = new Map<string, number>();
  const seenManualGroup = new Set<string>();
  const seenManualLinked = new Set<string>();
  for (const row of discardManual ? [] : manual.rows) {
    const date = toDateOnly(row.planned_date);
    const key = `${date}:${row.period}`;
    const slot = manualOccupancy.get(key) ?? {
      routes: 0,
      units: 0,
      minutes: 0,
      tasks: [],
    };
    slot.units += 1;
    // Visita única manual: tempo conjunto contado uma vez só.
    const linkedKey = row.linked_group ? `${key}:vinculado:${row.linked_group}` : null;
    const isJointRepeat = linkedKey !== null && seenManualLinked.has(linkedKey);
    if (linkedKey) seenManualLinked.add(linkedKey);
    const service = isJointRepeat
      ? 0
      : row.linked_group && row.linked_joint_minutes !== null
        ? Number(row.linked_joint_minutes)
        : estimatedServiceMinutes({
      serviceMinutes:
        row.service_minutes === null ? null : Number(row.service_minutes),
      serviceType: row.service_type,
          heavy: Boolean(row.heavy),
        });
    slot.minutes += service;
    slot.tasks = [
      ...(slot.tasks ?? []),
      { minutes: service, technicians: row.linked_group && !isJointRepeat ? (row.linked_min_technicians ?? 2) : minimumTechnicians({ serviceType: row.service_type, minTechnicians: row.min_technicians }) },
    ];
    const groupKey = `${key}:${row.route_group}`;
    if (!seenManualGroup.has(groupKey)) {
      seenManualGroup.add(groupKey);
      slot.routes += 1;
      slot.minutes += travelMinutes(row.route_note);
      slot.tasks = [
        { minutes: travelMinutes(row.route_note), technicians: minimumTechnicians({ serviceType: row.service_type, minTechnicians: row.min_technicians }) },
        ...(slot.tasks ?? []),
      ];
      manualGroupsPerDay.set(date, (manualGroupsPerDay.get(date) ?? 0) + 1);
    }
    manualOccupancy.set(key, slot);
  }

  // Entidade vinculada com item manual: a parceira automática
  // entra no mesmo dia/período do item manual (visita única); se
  // não couber, fallback separa com aviso.
  const manualLinkedSlots = new Map<
    string,
    { date: string; period: AgendaPeriod }
  >();
  if (!discardManual) {
    for (const row of manual.rows) {
      if (row.linked_group && !manualLinkedSlots.has(row.linked_group)) {
        manualLinkedSlots.set(row.linked_group, {
          date: toDateOnly(row.planned_date),
          period: row.period === "tarde" ? "tarde" : "manha",
        });
      }
    }
  }

  // Nº de colaboradores: só parâmetro de capacidade (sem nomes),
  // conforme a configuração da tela da agenda (padrão 2).
  const setting = await client.query<{ value: string | null }>(
    "SELECT value FROM app_meta WHERE key = 'agenda_available_collaborators'",
  );
  const capacityCollaborators = Math.max(
    1,
    Number(setting.rows[0]?.value ?? 2) || 2,
  );

  await client.query(
    `DELETE FROM agenda_items
      WHERE planned_date >= $1::date AND planned_date <= $2::date
        AND source = 'auto'`,
    [start, end],
  );
  if (discardManual) {
    // Escolha explícita do usuário: apaga só os itens manuais DESTE
    // mês. Visitas confirmadas/histórico e outros meses não são
    // tocados.
    await client.query(
      `DELETE FROM agenda_items
        WHERE planned_date >= $1::date AND planned_date <= $2::date
          AND source = 'manual'`,
      [start, end],
    );
  }

  // Técnicos disponíveis por dia (editável dia a dia na tela;
  // sem registro no dia, vale a capacidade padrão do mês).
  const dayCapacityRows = await client.query<{
    planned_date: unknown;
    technicians: number;
  }>(
    `SELECT planned_date, technicians FROM agenda_day_capacity
      WHERE planned_date >= $1::date AND planned_date <= $2::date`,
    [start, end],
  );
  const dayTechnicians = new Map<string, number>(
    dayCapacityRows.rows.map((row) => [
      toDateOnly(row.planned_date),
      Number(row.technicians),
    ]),
  );

  const units = await loadPlanUnits(client, year, month);
  const planned = planMonth(units, year, month, today, manualUnitIds, {
    capacityCollaborators,
    manualOccupancy,
    manualGroupsPerDay,
    dayTechnicians,
    manualLinkedSlots,
  });
  for (const item of planned.items) {
    await client.query(
      `INSERT INTO agenda_items
         (unit_id, planned_date, period, source, notes, created_by)
       VALUES ($1, $2, $3, 'auto', NULL, $4)`,
      [item.unitId, item.plannedDate, item.period, userId],
    );
  }
  return {
    created: planned.items.length,
    preservedManual: manualUnitIds.size,
    discardedManual: discardManual ? manual.rows.length : 0,
    capacityCollaborators,
    warning: planned.warning,
    overflowGroups: planned.overflowGroups,
    unscheduledGroups: planned.unscheduledGroups,
    linkedPairWarnings: planned.linkedPairWarnings,
    firstWeekUnits: planned.firstWeekUnits,
    outsideFirstWeekUnits: planned.outsideFirstWeekUnits,
    windowUnits: planned.windowUnits,
    outsideWindowUnits: planned.outsideWindowUnits,
  };
}
