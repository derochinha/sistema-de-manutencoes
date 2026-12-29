import { NextResponse, type NextRequest } from "next/server";
import { query } from "@/lib/db";
import { handle, isErrorResponse, jsonError, parseId, requireUser } from "@/lib/http";
import { parseNcInput } from "@/lib/nc-input";

export const dynamic = "force-dynamic";

/** Edita uma não conformidade (inclusive mudança de status do ciclo). */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const id = parseId((await context.params).id);
    if (!id) return jsonError("Não conformidade inválida.", 400);

    const existing = await query<{ unit_id: number }>(
      "SELECT unit_id FROM nonconformities WHERE id = $1",
      [id],
    );
    if (!existing.length) return jsonError("Não conformidade não encontrada.", 404);

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    // A unidade da NC não muda na edição.
    body.unitId = existing[0].unit_id;
    const parsed = parseNcInput(body, { requireUnit: true });
    if ("error" in parsed) return jsonError(parsed.error, 400);
    const data = parsed.data;

    if (data.visitId) {
      const visit = await query(
        "SELECT id FROM visits WHERE id = $1 AND unit_id = $2",
        [data.visitId, data.unitId],
      );
      if (!visit.length) return jsonError("Visita não encontrada nesta unidade.", 404);
    }

    await query(
      `UPDATE nonconformities SET
         visit_id = $1, system = $2, classification = $3, title = $4,
         description = $5, impact = $6, norms = $7, recommendation = $8,
         materials = $9, location = $10, owner = $11, status = $12,
         identified_date = $13, target_date = $14, corrected_date = $15,
         recurring = $16, source = $17, shutdown_required = $18,
         retest_required = $19, updated_at = now()
       WHERE id = $20`,
      [
        data.visitId,
        data.system,
        data.classification,
        data.title,
        data.description,
        data.impact,
        data.norms,
        data.recommendation,
        data.materials,
        data.location,
        data.owner,
        data.status,
        data.identifiedDate,
        data.targetDate,
        data.correctedDate,
        data.recurring,
        data.source,
        data.shutdownRequired,
        data.retestRequired,
        id,
      ],
    );
    return NextResponse.json({ ok: true });
  });
}
