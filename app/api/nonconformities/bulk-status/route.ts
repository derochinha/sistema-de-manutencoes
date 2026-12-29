import { NextResponse, type NextRequest } from "next/server";
import { query } from "@/lib/db";
import { handle, isErrorResponse, jsonError, requireUser } from "@/lib/http";
import { parseNcStatus } from "@/lib/nc-input";

export const dynamic = "force-dynamic";

/** Muda o status de várias NCs de uma vez (ex.: em proposta). */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const status = parseNcStatus(body.status);
    if (!status) return jsonError("Status inválido.", 400);
    const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).map(Number))].filter(
      (id) => Number.isInteger(id) && id > 0,
    );
    if (!ids.length) return jsonError("Selecione ao menos uma não conformidade.", 400);

    const rows = await query<{ id: number }>(
      `UPDATE nonconformities
          SET status = $1,
              corrected_date = CASE
                WHEN $1 IN ('corrigida', 'fechada')
                  THEN COALESCE(corrected_date, CURRENT_DATE)
                ELSE corrected_date END,
              updated_at = now()
        WHERE id = ANY($2::int[])
        RETURNING id`,
      [status, ids],
    );
    return NextResponse.json({ ok: true, updated: rows.length });
  });
}
