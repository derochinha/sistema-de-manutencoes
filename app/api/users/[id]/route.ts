import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { handle, isErrorResponse, jsonError, parseId, requireAdmin } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Admin remove um usuário. Não pode remover a si mesmo nem o último admin. */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    const admin = await requireAdmin();
    if (isErrorResponse(admin)) return admin;

    const id = parseId((await context.params).id);
    if (!id) return jsonError("Usuário inválido.", 400);
    if (id === admin.id) return jsonError("Você não pode remover o seu próprio usuário.", 400);

    const target = await query<{ is_admin: boolean }>(
      "SELECT is_admin FROM users WHERE id = $1",
      [id],
    );
    if (!target.length) return jsonError("Usuário não encontrado.", 404);

    if (target[0].is_admin) {
      const admins = await query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM users WHERE is_admin = TRUE",
      );
      if (Number(admins[0].count) <= 1) {
        return jsonError("Não é possível remover o último administrador.", 400);
      }
    }

    await query("DELETE FROM users WHERE id = $1", [id]);
    return NextResponse.json({ ok: true });
  });
}
