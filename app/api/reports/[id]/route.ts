import { NextResponse, type NextRequest } from "next/server";
import { withTransaction } from "@/lib/db";
import { handle, isErrorResponse, jsonError, parseId, requireUser } from "@/lib/http";
import { parseReportInput } from "@/lib/nc-input";
import { saveReportInTx } from "@/lib/report-db";

export const dynamic = "force-dynamic";

/** Edita um relatório técnico; marcar enviado atualiza o RT da visita. */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;
    const id = parseId((await context.params).id);
    if (!id) return jsonError("Relatório inválido.", 400);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const parsed = parseReportInput(body);
    if ("error" in parsed) return jsonError(parsed.error, 400);
    const result = await withTransaction((client) =>
      saveReportInTx(client, parsed.data, user.id, id),
    );
    if ("error" in result) {
      return jsonError(result.error, result.error.includes("não encontrado") ? 404 : 400);
    }
    return NextResponse.json({ ok: true, id: result.id });
  });
}
