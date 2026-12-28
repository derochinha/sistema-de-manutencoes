import { NextResponse, type NextRequest } from "next/server";
import {
  loadAgenda,
  loadAvailableCollaborators,
  loadCollaborators,
  todayIso,
} from "@/lib/agenda-db";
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

/** Lista os itens da agenda de um mês (?month=AAAA-MM). */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const parsed =
      parseMonth(request.nextUrl.searchParams.get("month")) ??
      parseMonth(todayIso().slice(0, 7));
    if (!parsed) return jsonError("Mês inválido.", 400);
    const [year, month] = parsed;
    const [items, collaborators, availableCollaborators] = await Promise.all([
      loadAgenda(year, month),
      loadCollaborators(),
      loadAvailableCollaborators(),
    ]);
    return NextResponse.json({ items, collaborators, availableCollaborators });
  });
}

/** Adiciona uma unidade avulsa à agenda (item manual). */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const unitId = Number(body.unitId);
    const plannedDate = parseDate(body.plannedDate);
    const period = parsePeriod(body.period) ?? "manha";
    const notes = cleanText(body.notes, 1000);
    const collaboratorId =
      body.collaboratorId === null || body.collaboratorId === undefined
        ? null
        : Number(body.collaboratorId);
    if (
      collaboratorId !== null &&
      (!Number.isInteger(collaboratorId) || collaboratorId <= 0)
    ) {
      return jsonError("Colaborador inválido.", 400);
    }

    if (!Number.isInteger(unitId) || unitId <= 0) {
      return jsonError("Unidade inválida.", 400);
    }
    if (!plannedDate) return jsonError("Informe a data planejada.", 400);

    const unit = await query("SELECT id FROM units WHERE id = $1", [unitId]);
    if (!unit.length) return jsonError("Unidade não encontrada.", 404);

    const rows = await query(
      `INSERT INTO agenda_items
         (unit_id, planned_date, period, source, notes, created_by, collaborator_id)
       VALUES ($1, $2, $3, 'manual', $4, $5, $6)
       RETURNING id`,
      [unitId, plannedDate, period, notes, user.id, collaboratorId],
    );
    return NextResponse.json({ id: rows[0].id }, { status: 201 });
  });
}
