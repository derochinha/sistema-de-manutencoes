import { loadAvailableCollaborators } from "./agenda-db";
import { query } from "./db";

/**
 * Exportação completa do estado de gestão para integração/portabilidade.
 * Nunca inclui senhas nem hashes de usuários.
 */
export async function loadExport() {
  const [units, visits, pendencies, agendaItems, users, available] =
    await Promise.all([
      query("SELECT * FROM units ORDER BY sort_order ASC, id ASC"),
      query("SELECT * FROM visits ORDER BY visit_date ASC, id ASC"),
      query("SELECT * FROM pendencies ORDER BY created_at ASC, id ASC"),
      query(
        "SELECT * FROM agenda_items ORDER BY planned_date ASC, id ASC",
      ),
      query(
        "SELECT id, name, email, is_admin, created_at FROM users ORDER BY id ASC",
      ),
      loadAvailableCollaborators(),
    ]);
  return {
    exportedAt: new Date().toISOString(),
    system: "sistema-de-manutencoes",
    version: 1,
    settings: { availableCollaborators: available },
    units,
    visits,
    pendencies,
    agendaItems,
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
