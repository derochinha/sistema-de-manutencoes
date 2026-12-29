import { NextResponse, type NextRequest } from "next/server";
import { generatePlan, listManualItems } from "@/lib/agenda-db";
import { parseMonth } from "@/lib/agenda-input";
import { handle, isErrorResponse, jsonError, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * (Re)gera o planejamento automático do mês.
 *
 * Se houver itens manuais (criados/editados à mão) no mês, o corpo
 * precisa dizer o que fazer com eles (`manualMode`):
 * - "keep": preserva os manuais e regenera os automáticos ao redor.
 * - "discard": apaga os manuais do mês e gera tudo do zero.
 * Sem `manualMode` e havendo manuais, responde 409 com a lista e NÃO
 * muda nada — a tela abre a confirmação e reenvia com a escolha.
 * Sem itens manuais, gera direto. Só itens de agenda do mês são
 * tocados; visitas/histórico e outros meses nunca.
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

    const manualMode = body.manualMode;
    if (
      manualMode !== undefined &&
      manualMode !== "keep" &&
      manualMode !== "discard"
    ) {
      return jsonError(
        'manualMode deve ser "keep" (manter ajustes manuais) ou "discard" (descartar e regenerar tudo).',
        400,
      );
    }

    if (manualMode === undefined) {
      const manualItems = await listManualItems(year, month);
      if (manualItems.length > 0) {
        return NextResponse.json(
          {
            error:
              `Há ${manualItems.length} ajuste${manualItems.length > 1 ? "s" : ""} ` +
              "manual(is) neste mês. Confirme se quer manter ou descartar " +
              "antes de regenerar — nada foi alterado.",
            code: "manual-items-exist",
            manualCount: manualItems.length,
            manualItems,
          },
          { status: 409 },
        );
      }
    }

    const result = await generatePlan(
      year,
      month,
      user.id,
      manualMode === "discard" ? "discard" : "keep",
    );
    return NextResponse.json({ ok: true, ...result });
  });
}
