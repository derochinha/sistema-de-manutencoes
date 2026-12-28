import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import {
  cleanText,
  handle,
  isErrorResponse,
  jsonError,
  parseId,
  requireAdmin,
} from "@/lib/http";

export const dynamic = "force-dynamic";

/** Renomeia ou ativa/desativa um colaborador (admin). */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    const user = await requireAdmin();
    if (isErrorResponse(user)) return user;

    const id = parseId((await context.params).id);
    if (!id) return jsonError("Colaborador inválido.", 400);

    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const name = cleanText(body.name, 120);
    const active = typeof body.active === "boolean" ? body.active : null;
    if (!name && active === null) {
      return jsonError("Nada para atualizar.", 400);
    }

    const rows = await query(
      `UPDATE collaborators
          SET name = COALESCE($1, name),
              active = COALESCE($2, active)
        WHERE id = $3
        RETURNING id`,
      [name, active, id],
    );
    if (!rows.length) return jsonError("Colaborador não encontrado.", 404);
    return NextResponse.json({ ok: true });
  });
}
