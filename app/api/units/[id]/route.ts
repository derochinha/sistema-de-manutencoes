import { NextResponse, type NextRequest } from "next/server";
import { query } from "@/lib/db";
import { handle, isErrorResponse, jsonError, parseId, requireUser } from "@/lib/http";
import { parseUnitInput, unitInputParams } from "@/lib/unit-input";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const id = parseId((await context.params).id);
    if (!id) return jsonError("Unidade inválida.", 400);

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const parsed = parseUnitInput(body);
    if ("error" in parsed) return jsonError(parsed.error, 400);

    const rows = await query(
      `UPDATE units SET
         name = $1, client = $2, legal_name = $3, cnpj = $4, address = $5,
         city = $6, route_group = $7, route_note = $8, frequency_months = $9,
         service_type = $10, service_minutes = $11, min_technicians = $12,
         linked_group = $13, best_time = $14,
         contact_name = $15, contact_phone = $16, notes = $17, active = $18
       WHERE id = $19
       RETURNING id`,
      [...unitInputParams(parsed.data), id],
    );
    if (!rows.length) return jsonError("Unidade não encontrada.", 404);
    return NextResponse.json({ ok: true });
  });
}
