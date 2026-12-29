import { NextResponse, type NextRequest } from "next/server";
import { query } from "@/lib/db";
import { cleanText, handle, isErrorResponse, jsonError, parseId, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Atualiza o espelho de gestão da visita: referência do Produttivo,
 * status/prazo do relatório do RT e nota curta de gestão.
 * A execução em si continua registrada só no Produttivo.
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const id = parseId((await context.params).id);
    if (!id) return jsonError("Visita inválida.", 400);

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const sets: string[] = [];
    const params: unknown[] = [];

    if ("produttivoRef" in body) {
      params.push(cleanText(body.produttivoRef, 500));
      sets.push(`produttivo_ref = $${params.length}`);
    }
    if ("notes" in body) {
      params.push(cleanText(body.notes, 500));
      sets.push(`notes = $${params.length}`);
    }
    if ("rtReportDue" in body) {
      const due = cleanText(body.rtReportDue, 10);
      if (due && !DATE_RE.test(due)) {
        return jsonError("Prazo do relatório do RT inválido.", 400);
      }
      params.push(due);
      sets.push(`rt_report_due = $${params.length}`);
    }
    if ("rtReportStatus" in body) {
      if (body.rtReportStatus !== "pendente" && body.rtReportStatus !== "enviado") {
        return jsonError("Status do relatório do RT inválido.", 400);
      }
      params.push(body.rtReportStatus);
      sets.push(`rt_report_status = $${params.length}`);
      sets.push(
        `rt_report_sent_at = CASE WHEN $${params.length} = 'enviado' THEN now() ELSE NULL END`,
      );
    }
    if (!sets.length) return jsonError("Nada para atualizar.", 400);

    params.push(id);
    const rows = await query(
      `UPDATE visits SET ${sets.join(", ")} WHERE id = $${params.length} RETURNING id`,
      params,
    );
    if (!rows.length) return jsonError("Visita não encontrada.", 404);
    return NextResponse.json({ ok: true });
  });
}

/** Remove uma visita lançada por engano. Pendências ligadas a ela são mantidas. */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const id = parseId((await context.params).id);
    if (!id) return jsonError("Visita inválida.", 400);

    const rows = await query("DELETE FROM visits WHERE id = $1 RETURNING id", [id]);
    if (!rows.length) return jsonError("Visita não encontrada.", 404);
    return NextResponse.json({ ok: true });
  });
}
