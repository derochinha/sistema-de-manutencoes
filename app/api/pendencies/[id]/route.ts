import { NextResponse, type NextRequest } from "next/server";
import { query } from "@/lib/db";
import { handle, isErrorResponse, jsonError, parseId, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Marca uma pendência como resolvida ou reabre uma já resolvida. */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const id = parseId((await context.params).id);
    if (!id) return jsonError("Pendência inválida.", 400);

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const status = body.status === "resolved" ? "resolved" : body.status === "open" ? "open" : null;
    if (!status) return jsonError("Situação inválida.", 400);

    const rows = await query(
      `UPDATE pendencies
          SET status = $1,
              resolved_at = CASE WHEN $1 = 'resolved' THEN now() ELSE NULL END
        WHERE id = $2
        RETURNING id`,
      [status, id],
    );
    if (!rows.length) return jsonError("Pendência não encontrada.", 404);
    return NextResponse.json({ ok: true });
  });
}
