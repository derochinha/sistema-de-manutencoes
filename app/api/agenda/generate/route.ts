import { NextResponse, type NextRequest } from "next/server";
import { generatePlan } from "@/lib/agenda-db";
import { parseMonth } from "@/lib/agenda-input";
import { handle, isErrorResponse, jsonError, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * (Re)gera o planejamento automático do mês.
 * Substitui só os itens 'auto'; itens manuais/editados são preservados.
 */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const parsed = parseMonth(body.month);
    if (!parsed) return jsonError("Informe o mês (AAAA-MM).", 400);
    const [year, month] = parsed;

    const result = await generatePlan(year, month, user.id);
    return NextResponse.json({ ok: true, ...result });
  });
}
