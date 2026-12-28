import { NextResponse } from "next/server";
import { parseDate, parsePeriod } from "@/lib/agenda-input";
import { query } from "@/lib/db";
import {
  cleanText,
  handle,
  isErrorResponse,
  jsonError,
  parseId,
  requireUser,
} from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Edita um item da agenda (data, período, observação).
 * Item editado vira 'manual': o planejamento automático não o sobrescreve.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const id = parseId((await context.params).id);
    if (!id) return jsonError("Item inválido.", 400);

    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const plannedDate = parseDate(body.plannedDate);
    const period = parsePeriod(body.period);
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
    if (!plannedDate) return jsonError("Informe a data planejada.", 400);
    if (!period) return jsonError("Informe o período (manhã ou tarde).", 400);

    const rows = await query(
      `UPDATE agenda_items
          SET planned_date = $1, period = $2, notes = $3,
              collaborator_id = $4,
              source = 'manual', updated_at = now()
        WHERE id = $5
        RETURNING id`,
      [plannedDate, period, notes, collaboratorId, id],
    );
    if (!rows.length) return jsonError("Item não encontrado.", 404);
    return NextResponse.json({ ok: true });
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const id = parseId((await context.params).id);
    if (!id) return jsonError("Item inválido.", 400);

    const rows = await query(
      "DELETE FROM agenda_items WHERE id = $1 RETURNING id",
      [id],
    );
    if (!rows.length) return jsonError("Item não encontrado.", 404);
    return NextResponse.json({ ok: true });
  });
}
