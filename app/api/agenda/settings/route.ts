import { NextResponse, type NextRequest } from "next/server";
import { query } from "@/lib/db";
import { handle, isErrorResponse, jsonError, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Define o nº de colaboradores disponíveis: só um parâmetro de
 * capacidade (quantas rotas/unidades cabem por dia/período), sem nomes.
 * Usado pelo planejamento automático ao gerar/regenerar o mês.
 */
export async function PATCH(request: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const count = Number(body.availableCollaborators);
    if (!Number.isInteger(count) || count < 1 || count > 20) {
      return jsonError("Informe de 1 a 20 colaboradores disponíveis.", 400);
    }

    await query(
      `INSERT INTO app_meta (key, value)
       VALUES ('agenda_available_collaborators', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [String(count)],
    );
    return NextResponse.json({ ok: true, availableCollaborators: count });
  });
}
