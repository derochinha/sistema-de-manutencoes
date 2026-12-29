import type { PoolClient } from "pg";
import type { ReportInput } from "./nc-input";

/**
 * Salva um relatório técnico (novo ou edição) e suas NCs.
 * Ao marcar como enviado, atualiza o controle do relatório do RT da
 * visita vinculada (status enviado + data de envio), quando houver.
 * As NCs incluídas precisam ser da mesma unidade e do mesmo sistema
 * — relatório de bombas nunca mistura NC de alarme, e vice-versa.
 */
export async function saveReportInTx(
  client: PoolClient,
  data: ReportInput,
  userId: number,
  existingId: number | null,
): Promise<{ id: number } | { error: string }> {
  const unit = await client.query("SELECT id FROM units WHERE id = $1", [
    data.unitId,
  ]);
  if (!unit.rows.length) return { error: "Unidade não encontrada." };
  if (data.visitId) {
    const visit = await client.query(
      "SELECT id FROM visits WHERE id = $1 AND unit_id = $2",
      [data.visitId, data.unitId],
    );
    if (!visit.rows.length) return { error: "Visita não encontrada nesta unidade." };
  }
  if (data.ncIds.length) {
    const valid = await client.query<{ id: number }>(
      `SELECT id FROM nonconformities
        WHERE id = ANY($1::int[]) AND unit_id = $2 AND system = $3`,
      [data.ncIds, data.unitId, data.system],
    );
    if (valid.rows.length !== data.ncIds.length) {
      return {
        error:
          "Há NC de outra unidade ou de outro sistema selecionada. Relatórios de bombas e de alarme são separados.",
      };
    }
  }

  const params = [
    data.unitId,
    data.visitId,
    data.system,
    data.status,
    data.reportDate,
    data.authorName,
    data.classification,
    data.introduction,
    data.objective,
    data.norms,
    data.procedures,
    data.considerations,
    data.conclusion,
    data.certifications,
  ];

  let id: number;
  if (existingId) {
    const rows = await client.query<{ id: number }>(
      `UPDATE technical_reports SET
         unit_id = $1, visit_id = $2, system = $3, status = $4,
         report_date = $5, author_name = $6, classification = $7,
         introduction = $8, objective = $9, norms = $10,
         procedures = $11, considerations = $12, conclusion = $13,
         certifications = $14,
         sent_at = CASE WHEN $4 = 'enviado'
                        THEN COALESCE(sent_at, now()) ELSE NULL END,
         updated_at = now()
       WHERE id = $15
       RETURNING id`,
      [...params, existingId],
    );
    if (!rows.rows.length) return { error: "Relatório não encontrado." };
    id = rows.rows[0].id;
    await client.query("DELETE FROM report_ncs WHERE report_id = $1", [id]);
  } else {
    const rows = await client.query<{ id: number }>(
      `INSERT INTO technical_reports
         (unit_id, visit_id, system, status, report_date, author_name,
          classification, introduction, objective, norms, procedures,
          considerations, conclusion, certifications, sent_at, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,
               CASE WHEN $4 = 'enviado' THEN now() ELSE NULL END, $15)
       RETURNING id`,
      [...params, userId],
    );
    id = rows.rows[0].id;
  }

  for (const ncId of data.ncIds) {
    await client.query(
      "INSERT INTO report_ncs (report_id, nc_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [id, ncId],
    );
  }

  if (data.status === "enviado" && data.visitId) {
    await client.query(
      `UPDATE visits
          SET rt_report_status = 'enviado',
              rt_report_sent_at = COALESCE(rt_report_sent_at, now())
        WHERE id = $1`,
      [data.visitId],
    );
  }
  return { id };
}
