import { NextResponse, type NextRequest } from "next/server";
import { query } from "@/lib/db";
import { cleanText, handle, isErrorResponse, jsonError, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Abre uma pendência numa unidade (defeito, peça, retorno necessário). */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const unitId = Number(body.unitId);
    const description = cleanText(body.description, 1000);

    if (!Number.isInteger(unitId) || unitId <= 0) {
      return jsonError("Unidade inválida.", 400);
    }
    if (!description) return jsonError("Descreva a pendência.", 400);

    const unit = await query("SELECT id FROM units WHERE id = $1", [unitId]);
    if (!unit.length) return jsonError("Unidade não encontrada.", 404);

    const rows = await query(
      `INSERT INTO pendencies (unit_id, description, created_by)
       VALUES ($1, $2, $3) RETURNING id`,
      [unitId, description, user.id],
    );
    return NextResponse.json({ id: (rows[0] as { id: number }).id }, { status: 201 });
  });
}
