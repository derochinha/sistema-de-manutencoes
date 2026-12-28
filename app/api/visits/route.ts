import { NextResponse, type NextRequest } from "next/server";
import { withTransaction } from "@/lib/db";
import { cleanText, handle, isErrorResponse, jsonError, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Registra uma visita, com pendência opcional para retorno. */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const unitId = Number(body.unitId);
    const visitDate = cleanText(body.visitDate, 10);
    const notes = cleanText(body.notes, 2000);
    const pendency = cleanText(body.pendency, 1000);

    if (!Number.isInteger(unitId) || unitId <= 0) {
      return jsonError("Unidade inválida.", 400);
    }
    if (!visitDate || !/^\d{4}-\d{2}-\d{2}$/.test(visitDate)) {
      return jsonError("Informe a data da visita.", 400);
    }

    const visitId = await withTransaction(async (client) => {
      const unit = await client.query("SELECT id FROM units WHERE id = $1", [unitId]);
      if (!unit.rows.length) return null;

      const inserted = await client.query<{ id: number }>(
        `INSERT INTO visits (unit_id, visit_date, notes, created_by)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [unitId, visitDate, notes, user.id],
      );
      const id = inserted.rows[0].id;

      if (pendency) {
        await client.query(
          `INSERT INTO pendencies (unit_id, visit_id, description, created_by)
           VALUES ($1, $2, $3, $4)`,
          [unitId, id, pendency, user.id],
        );
      }
      return id;
    });

    if (visitId === null) return jsonError("Unidade não encontrada.", 404);
    return NextResponse.json({ id: visitId }, { status: 201 });
  });
}
