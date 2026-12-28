import { generatePlanInTx, monthRange } from "./agenda";
import { query, withTransaction } from "./db";
import type { AgendaItem, AgendaStatus, Collaborator } from "./types";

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
  const rows = (await query(
    `SELECT a.id, a.unit_id, a.planned_date, a.period, a.source, a.notes,
            un.name AS unit_name, un.client, un.route_group,
            cu.name AS created_by_name,
            a.collaborator_id, co.name AS collaborator_name,
            EXISTS (
              SELECT 1 FROM visits v
               WHERE v.unit_id = a.unit_id
                 AND v.visit_date >= $1::date
                 AND v.visit_date <= $2::date
            ) AS visited_in_month
       FROM agenda_items a
       JOIN units un ON un.id = a.unit_id
       LEFT JOIN users cu ON cu.id = a.created_by
       LEFT JOIN collaborators co ON co.id = a.collaborator_id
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
      collaboratorId:
        row.collaborator_id === null || row.collaborator_id === undefined
          ? null
          : Number(row.collaborator_id),
      collaboratorName: (row.collaborator_name as string | null) ?? null,
    };
  });
}

export async function generatePlan(
  year: number,
  month: number,
  userId: number,
): Promise<{ created: number; preservedManual: number }> {
  return withTransaction((client) =>
    generatePlanInTx(client, year, month, userId, todayIso()),
  );
}

export async function loadCollaborators(): Promise<Collaborator[]> {
  const rows = (await query(
    `SELECT id, name, active, sort_order FROM collaborators
      ORDER BY sort_order ASC, id ASC`,
  )) as Row[];
  return rows.map((row) => ({
    id: row.id as number,
    name: row.name as string,
    active: row.active as boolean,
    sortOrder: row.sort_order as number,
  }));
}

export async function loadAvailableCollaborators(): Promise<number> {
  const rows = (await query(
    "SELECT value FROM app_meta WHERE key = 'agenda_available_collaborators'",
  )) as Row[];
  const value = Number(rows[0]?.value ?? 2);
  return Number.isInteger(value) && value >= 1 ? value : 2;
}
