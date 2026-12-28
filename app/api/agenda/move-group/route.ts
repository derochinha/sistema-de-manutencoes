import { NextResponse, type NextRequest } from "next/server";
import { monthRange } from "@/lib/agenda";
import { parseDate, parseMonth, parsePeriod } from "@/lib/agenda-input";
import { query } from "@/lib/db";
import {
  cleanText,
  handle,
  isErrorResponse,
  jsonError,
  requireUser,
} from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Move um agrupamento inteiro de rota para outra data (e período,
 * se informado) dentro do mês. Itens movidos viram 'manual'.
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
    const routeGroup = cleanText(body.routeGroup, 200);
    const plannedDate = parseDate(body.plannedDate);
    const period = parsePeriod(body.period);
    if (!parsed) return jsonError("Informe o mês (AAAA-MM).", 400);
    if (!routeGroup) return jsonError("Informe o agrupamento.", 400);
    if (!plannedDate) return jsonError("Informe a nova data.", 400);

    const [start, end] = monthRange(parsed[0], parsed[1]);
    const rows = await query(
      `UPDATE agenda_items a
          SET planned_date = $1,
              period = COALESCE($2, a.period),
              source = 'manual',
              updated_at = now()
         FROM units un
        WHERE un.id = a.unit_id
          AND un.route_group = $3
          AND a.planned_date >= $4::date
          AND a.planned_date <= $5::date
        RETURNING a.id`,
      [plannedDate, period, routeGroup, start, end],
    );
    if (!rows.length) {
      return jsonError("Nenhum item desse agrupamento no mês.", 404);
    }
    return NextResponse.json({ ok: true, moved: rows.length });
  });
}
