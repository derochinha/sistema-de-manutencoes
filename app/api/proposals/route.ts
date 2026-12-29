import { NextResponse, type NextRequest } from "next/server";
import { withTransaction } from "@/lib/db";
import { handle, isErrorResponse, jsonError, requireUser } from "@/lib/http";
import { parseProposalInput } from "@/lib/nc-input";
import { saveProposalInTx } from "@/lib/proposal-db";

export const dynamic = "force-dynamic";

/** Cria o guia/proposta corretiva a partir das NCs selecionadas. */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const parsed = parseProposalInput(body);
    if ("error" in parsed) return jsonError(parsed.error, 400);
    const result = await withTransaction((client) =>
      saveProposalInTx(client, parsed.data, user.id, null),
    );
    if ("error" in result) return jsonError(result.error, 400);
    return NextResponse.json({ id: result.id }, { status: 201 });
  });
}
