import { NextResponse, type NextRequest } from "next/server";
import { withTransaction } from "@/lib/db";
import { cleanText, handle, isErrorResponse, jsonError, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Confirma uma visita como espelho de gestão: data, referência ao
 * relatório de campo do Produttivo (onde a execução é registrada),
 * controle do relatório do RT e pendência opcional. Nada do que foi
 * executado é redigitado aqui.
 */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const unitId = Number(body.unitId);
    const visitDate = cleanText(body.visitDate, 10);
    const notes = cleanText(body.notes, 500);
    const produttivoRef = cleanText(body.produttivoRef, 500);
    const rtReportDue = cleanText(body.rtReportDue, 10);
    const rtReportStatus = body.rtReportStatus === "enviado" ? "enviado" : "pendente";
    const pendency = cleanText(body.pendency, 1000);

    if (!Number.isInteger(unitId) || unitId <= 0) {
      return jsonError("Unidade inválida.", 400);
    }
    if (!visitDate || !DATE_RE.test(visitDate)) {
      return jsonError("Informe a data da visita.", 400);
    }
    if (rtReportDue && !DATE_RE.test(rtReportDue)) {
      return jsonError("Prazo do relatório do RT inválido.", 400);
    }

    const result = await withTransaction(async (client) => {
      const unit = await client.query<{ id: number; linked_group: string | null }>(
        "SELECT id, linked_group FROM units WHERE id = $1",
        [unitId],
      );
      if (!unit.rows.length) return null;

      // Entidade vinculada (visita única): confirmar a visita
      // contabiliza para todos os cadastros vinculados — histórico
      // e vencimento de cada um são atualizados. Relatórios de
      // alarme e bombas continuam separados por sistema.
      const linkedGroup = unit.rows[0].linked_group;
      const targetIds = linkedGroup
        ? (
            await client.query<{ id: number }>(
              "SELECT id FROM units WHERE linked_group = $1 AND active = TRUE ORDER BY sort_order, id",
              [linkedGroup],
            )
          ).rows.map((row) => row.id)
        : [unitId];
      const ids: number[] = [];
      for (const targetId of targetIds) {
        const existing = await client.query<{ id: number }>(
          "SELECT id FROM visits WHERE unit_id = $1 AND visit_date = $2::date ORDER BY id LIMIT 1",
          [targetId, visitDate],
        );
        if (existing.rows.length) {
          ids.push(existing.rows[0].id);
          continue;
        }
        const inserted = await client.query<{ id: number }>(
          `INSERT INTO visits
             (unit_id, visit_date, notes, produttivo_ref, rt_report_status,
              rt_report_due, rt_report_sent_at, created_by)
           VALUES ($1, $2, $3, $4, $5, $6,
                   CASE WHEN $5 = 'enviado' THEN now() ELSE NULL END, $7)
           RETURNING id`,
          [targetId, visitDate, notes, produttivoRef, rtReportStatus, rtReportDue, user.id],
        );
        ids.push(inserted.rows[0].id);
      }
      const id = ids[targetIds.indexOf(unitId)] ?? ids[0];

      if (pendency) {
        await client.query(
          `INSERT INTO pendencies (unit_id, visit_id, description, created_by)
           VALUES ($1, $2, $3, $4)`,
          [unitId, id, pendency, user.id],
        );
      }
      return { id, ids, unitIds: targetIds };
    });

    if (result === null) return jsonError("Unidade não encontrada.", 404);
    return NextResponse.json(
      { id: result.id, visitIds: result.ids, unitIds: result.unitIds },
      { status: 201 },
    );
  });
}
