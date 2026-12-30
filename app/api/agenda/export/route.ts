import { NextResponse, type NextRequest } from "next/server";
import {
  loadAgenda,
  loadAvailableCollaborators,
  loadDayCapacities,
  todayIso,
} from "@/lib/agenda-db";
import { parseMonth } from "@/lib/agenda-input";
import { buildCalendarEvents, buildIcs } from "@/lib/calendar";
import { handle, isErrorResponse, jsonError, requireUser } from "@/lib/http";
import { loadUnits } from "@/lib/state";

export const dynamic = "force-dynamic";

/**
 * Exporta a agenda do mês em .ics para importar no Google Agenda
 * (e Outlook/Apple): GET /api/agenda/export?month=AAAA-MM.
 * Exige login, como as demais rotas da agenda. Um evento por
 * rota/período, com horários estimados (fuso America/Sao_Paulo).
 * É uma foto do mês — ver lib/calendar.ts.
 */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const parsed =
      parseMonth(request.nextUrl.searchParams.get("month")) ??
      parseMonth(todayIso().slice(0, 7));
    if (!parsed) return jsonError("Mês inválido.", 400);
    const [year, month] = parsed;
    const [items, availableCollaborators, units, dayCapacities] =
      await Promise.all([
        loadAgenda(year, month),
        loadAvailableCollaborators(),
        loadUnits(),
        loadDayCapacities(year, month),
      ]);
    const events = buildCalendarEvents(
      items,
      units,
      availableCollaborators,
      dayCapacities,
    );
    const monthKey = `${year}-${String(month).padStart(2, "0")}`;
    return new NextResponse(buildIcs(events), {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition":
          `attachment; filename="manutencoes-jumper-${monthKey}.ics"`,
      },
    });
  });
}
