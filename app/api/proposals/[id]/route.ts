import { NextResponse, type NextRequest } from "next/server";
import { withTransaction } from "@/lib/db";
import { handle, isErrorResponse, jsonError, parseId, requireUser } from "@/lib/http";
import { parseProposalInput } from "@/lib/nc-input";
import { saveProposalInTx } from "@/lib/proposal-db";

export const dynamic = "force-dynamic";

/** Edita a proposta (precificação, status, itens). */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;
    const id = parseId((await context.params).id);
    if (!id) return jsonError("Proposta inválida.", 400);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const parsed = parseProposalInput(body);
    if ("error" in parsed) return jsonError(parsed.error, 400);
    const result = await withTransaction((client) =>
      saveProposalInTx(client, parsed.data, user.id, id),
    );
    if ("error" in result) {
      return jsonError(result.error, result.error.includes("não encontrada") ? 404 : 400);
    }
    return NextResponse.json({ ok: true, id: result.id });
  });
}
