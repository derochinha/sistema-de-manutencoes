import { loadAvailableCollaborators } from "./agenda-db";
import { query } from "./db";

/**
 * Exportação completa do estado de gestão para integração/portabilidade.
 * Nunca inclui senhas nem hashes de usuários.
 */
export async function loadExport() {
  const [
    units,
    visits,
    pendencies,
    agendaItems,
    nonconformities,
    technicalReports,
    reportNcs,
    correctiveProposals,
    proposalItems,
    users,
    available,
    dayCapacities,
    linkedEntities,
  ] = await Promise.all([
      query("SELECT * FROM units ORDER BY sort_order ASC, id ASC"),
      query("SELECT * FROM visits ORDER BY visit_date ASC, id ASC"),
      query("SELECT * FROM pendencies ORDER BY created_at ASC, id ASC"),
      query(
        "SELECT * FROM agenda_items ORDER BY planned_date ASC, id ASC",
      ),
      query(
        "SELECT * FROM nonconformities ORDER BY unit_id ASC, system ASC, code_number ASC",
      ),
      query("SELECT * FROM technical_reports ORDER BY report_date ASC, id ASC"),
      query("SELECT * FROM report_ncs ORDER BY report_id ASC, nc_id ASC"),
      query("SELECT * FROM corrective_proposals ORDER BY created_at ASC, id ASC"),
      query("SELECT * FROM proposal_items ORDER BY proposal_id ASC, sequence ASC"),
      query(
        "SELECT id, name, email, is_admin, created_at FROM users ORDER BY id ASC",
      ),
      loadAvailableCollaborators(),
      query(
        "SELECT planned_date, technicians FROM agenda_day_capacity ORDER BY planned_date ASC",
      ),
      query("SELECT * FROM linked_entities ORDER BY group_key ASC"),
    ]);
  return {
    exportedAt: new Date().toISOString(),
    system: "sistema-de-manutencoes",
    version: 1,
    settings: { availableCollaborators: available },
    agendaDayCapacity: dayCapacities,
    linkedEntities,
    units,
    visits,
    pendencies,
    agendaItems,
    nonconformities,
    technicalReports,
    reportNcs,
    correctiveProposals,
    proposalItems,
    users,
  };
}

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const text = value instanceof Date ? value.toISOString() : String(value);
  return /[";\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** CSV (separador ;) das unidades, para planilha/integração simples. */
export async function unitsCsv(): Promise<string> {
  const rows = await query(
    "SELECT * FROM units ORDER BY sort_order ASC, id ASC",
  );
  if (!rows.length) return "";
  const columns = Object.keys(rows[0]);
  const lines = [
    columns.join(";"),
    ...rows.map((row) =>
      columns.map((column) => csvCell(row[column])).join(";"),
    ),
  ];
  return "﻿" + lines.join("\r\n") + "\r\n";
}
