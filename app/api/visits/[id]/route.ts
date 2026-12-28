import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { handle, isErrorResponse, jsonError, parseId, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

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
