import { generatePlanInTx, monthRange, type ManualMode } from "./agenda";
import { query, withTransaction } from "./db";
import type { AgendaItem, AgendaStatus } from "./types";

type Row = Record<string, unknown>;

function toDateOnly(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

export function todayIso(): string {
  // Data no fuso de São Paulo (a operação é em BH).
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function loadAgenda(
  year: number,
  month: number,
): Promise<AgendaItem[]> {
  const [start, end] = monthRange(year, month);
  return loadAgendaRange(start, end);
}

/** Itens da agenda de um ano inteiro (visão/impressão anual). */
export async function loadAgendaYear(year: number): Promise<AgendaItem[]> {
  return loadAgendaRange(`${year}-01-01`, `${year}-12-31`);
}

async function loadAgendaRange(
  start: string,
  end: string,
): Promise<AgendaItem[]> {
  const rows = (await query(
    `SELECT a.id, a.unit_id, a.planned_date, a.period, a.source, a.notes,
            un.name AS unit_name, un.client, un.route_group,
            cu.name AS created_by_name,
            EXISTS (
              SELECT 1 FROM visits v
               WHERE v.unit_id = a.unit_id
                 AND v.visit_date >= $1::date
                 AND v.visit_date <= $2::date
            ) AS visited_in_month
       FROM agenda_items a
       JOIN units un ON un.id = a.unit_id
       LEFT JOIN users cu ON cu.id = a.created_by
      WHERE a.planned_date >= $1::date AND a.planned_date <= $2::date
      ORDER BY a.planned_date ASC,
               CASE a.period WHEN 'manha' THEN 0 ELSE 1 END,
               un.sort_order ASC, a.id ASC`,
    [start, end],
  )) as Row[];

  const today = todayIso();
  return rows.map((row) => {
    const plannedDate = toDateOnly(row.planned_date);
    const status: AgendaStatus = row.visited_in_month
      ? "concluida"
      : plannedDate < today
        ? "atrasada"
        : "planejada";
    return {
      id: row.id as number,
      unitId: row.unit_id as number,
      unitName: row.unit_name as string,
      client: row.client as AgendaItem["client"],
      routeGroup: row.route_group as string,
      plannedDate,
      period: row.period as AgendaItem["period"],
      source: row.source as AgendaItem["source"],
      notes: (row.notes as string | null) ?? null,
      status,
      createdByName: (row.created_by_name as string | null) ?? null,
    };
  });
}

export interface ManualAgendaItemSummary {
  unitName: string;
  plannedDate: string;
  period: AgendaItem["period"];
}

/**
 * Itens manuais (criados/editados à mão) do mês, para a confirmação
 * de regeneração: a tela pergunta se mantém ou descarta, e o
 * servidor não apaga nada manual sem o modo explícito.
 */
export async function listManualItems(
  year: number,
  month: number,
): Promise<ManualAgendaItemSummary[]> {
  const [start, end] = monthRange(year, month);
  const rows = (await query(
    `SELECT un.name AS unit_name, a.planned_date, a.period
       FROM agenda_items a
       JOIN units un ON un.id = a.unit_id
      WHERE a.planned_date >= $1::date AND a.planned_date <= $2::date
        AND a.source = 'manual'
      ORDER BY a.planned_date ASC,
               CASE a.period WHEN 'manha' THEN 0 ELSE 1 END,
               un.sort_order ASC, a.id ASC`,
    [start, end],
  )) as Row[];
  return rows.map((row) => ({
    unitName: row.unit_name as string,
    plannedDate: toDateOnly(row.planned_date),
    period: row.period as AgendaItem["period"],
  }));
}

export async function generatePlan(
  year: number,
  month: number,
  userId: number,
  manualMode: ManualMode = "keep",
): Promise<{
  created: number;
  preservedManual: number;
  discardedManual: number;
  capacityCollaborators: number;
  warning: string | null;
  overflowGroups: number;
}> {
  return withTransaction((client) =>
    generatePlanInTx(client, year, month, userId, todayIso(), manualMode),
  );
}

/**
 * Nº de colaboradores disponíveis: só um parâmetro de capacidade da
 * agenda (quantas rotas/unidades cabem por dia/período), sem nomes.
 */
/** Técnicos disponíveis por dia do mês (só dias editados à mão). */
export async function loadDayCapacities(
  year: number,
  month: number,
): Promise<Record<string, number>> {
  const [start, end] = monthRange(year, month);
  const rows = (await query(
    `SELECT planned_date, technicians FROM agenda_day_capacity
      WHERE planned_date >= $1::date AND planned_date <= $2::date
      ORDER BY planned_date ASC`,
    [start, end],
  )) as Row[];
  return Object.fromEntries(
    rows.map((row) => [toDateOnly(row.planned_date), Number(row.technicians)]),
  );
}

export async function loadAvailableCollaborators(): Promise<number> {
  const rows = (await query(
    "SELECT value FROM app_meta WHERE key = 'agenda_available_collaborators'",
  )) as Row[];
  const value = Number(rows[0]?.value ?? 2);
  return Number.isInteger(value) && value >= 1 ? value : 2;
}
