import { NextResponse, type NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { handle, isErrorResponse, jsonError, requireUser } from "@/lib/http";
import { parseNcInput } from "@/lib/nc-input";

export const dynamic = "force-dynamic";

/** Cadastra uma não conformidade; código sequencial por unidade+sistema. */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const parsed = parseNcInput(body, { requireUnit: true });
    if ("error" in parsed) return jsonError(parsed.error, 400);
    const data = parsed.data;

    const unit = await query("SELECT id FROM units WHERE id = $1", [data.unitId]);
    if (!unit.length) return jsonError("Unidade não encontrada.", 404);
    if (data.visitId) {
      const visit = await query(
        "SELECT id FROM visits WHERE id = $1 AND unit_id = $2",
        [data.visitId, data.unitId],
      );
      if (!visit.length) return jsonError("Visita não encontrada nesta unidade.", 404);
    }

    const id = await withTransaction(async (client) => {
      // Trava por unidade+sistema para o código não colidir.
      await client.query("SELECT pg_advisory_xact_lock($1, $2)", [
        data.unitId,
        data.system === "bombas" ? 1 : 2,
      ]);
      const next = await client.query<{ next: number }>(
        `SELECT COALESCE(MAX(code_number), 0) + 1 AS next
           FROM nonconformities WHERE unit_id = $1 AND system = $2`,
        [data.unitId, data.system],
      );
      const rows = await client.query<{ id: number; code_number: number }>(
        `INSERT INTO nonconformities
           (unit_id, visit_id, code_number, system, classification, title,
            description, impact, norms, recommendation, materials, location,
            owner, status, identified_date, target_date, corrected_date,
            recurring, source, shutdown_required, retest_required, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
         RETURNING id, code_number`,
        [
          data.unitId,
          data.visitId,
          next.rows[0].next,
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
          user.id,
        ],
      );
      return rows.rows[0];
    });
    return NextResponse.json(
      { id: id.id, code: `NC-${String(id.code_number).padStart(2, "0")}` },
      { status: 201 },
    );
  });
}
