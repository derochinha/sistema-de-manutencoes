import { NextResponse, type NextRequest } from "next/server";
import { withTransaction } from "@/lib/db";
import { handle, isErrorResponse, jsonError, requireUser } from "@/lib/http";
import { parseReportInput } from "@/lib/nc-input";
import { saveReportInTx } from "@/lib/report-db";

export const dynamic = "force-dynamic";

/** Cria um relatório técnico (rascunho ou já enviado). */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const parsed = parseReportInput(body);
    if ("error" in parsed) return jsonError(parsed.error, 400);
    const result = await withTransaction((client) =>
      saveReportInTx(client, parsed.data, user.id, null),
    );
    if ("error" in result) return jsonError(result.error, 400);
    return NextResponse.json({ id: result.id }, { status: 201 });
  });
}
