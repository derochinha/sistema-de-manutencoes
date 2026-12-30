import { NextResponse, type NextRequest } from "next/server";
import { withTransaction } from "@/lib/db";
import { cleanText, handle, isErrorResponse, jsonError, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ key: string }> },
) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;
    const key = decodeURIComponent((await context.params).key);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const name = cleanText(body.name, 160);
    if (!name) return jsonError("Informe o nome da entidade vinculada.", 400);
    let jointMinutes: number | null = null;
    if (body.jointMinutes !== null && body.jointMinutes !== undefined && body.jointMinutes !== "") {
      jointMinutes = Number(body.jointMinutes);
      if (!Number.isInteger(jointMinutes) || jointMinutes < 0 || jointMinutes > 24 * 60) {
        return jsonError("O tempo conjunto precisa ser em minutos (0 a 1440).", 400);
      }
    }
    let minTechnicians: number | null = null;
    if (body.minTechnicians !== null && body.minTechnicians !== undefined && body.minTechnicians !== "") {
      minTechnicians = Number(body.minTechnicians);
      if (!Number.isInteger(minTechnicians) || minTechnicians < 1 || minTechnicians > 20) {
        return jsonError("A equipe mínima precisa ser de 1 a 20 técnicos.", 400);
      }
    }
    const unitIds = Array.isArray(body.unitIds)
      ? [...new Set(body.unitIds.map(Number).filter((id) => Number.isInteger(id) && id > 0))]
      : null;
    const found = await withTransaction(async (client) => {
      const updated = await client.query(
        `UPDATE linked_entities
            SET name = $1, joint_minutes = $2, min_technicians = $3, updated_at = now()
          WHERE group_key = $4
          RETURNING group_key`,
        [name, jointMinutes, minTechnicians, key],
      );
      if (!updated.rows.length) return false;
      if (unitIds !== null) {
        // Membros: quem saiu desvincula, quem entrou vincula.
        await client.query(
          "UPDATE units SET linked_group = NULL WHERE linked_group = $1 AND NOT (id = ANY($2::int[]))",
          [key, unitIds],
        );
        if (unitIds.length) {
          await client.query(
            "UPDATE units SET linked_group = $1 WHERE id = ANY($2::int[])",
            [key, unitIds],
          );
        }
      }
      return true;
    });
    if (!found) return jsonError("Entidade vinculada não encontrada.", 404);
    return NextResponse.json({ ok: true });
  });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ key: string }> },
) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;
    const key = decodeURIComponent((await context.params).key);
    const found = await withTransaction(async (client) => {
      await client.query(
        "UPDATE units SET linked_group = NULL WHERE linked_group = $1",
        [key],
      );
      const deleted = await client.query(
        "DELETE FROM linked_entities WHERE group_key = $1 RETURNING group_key",
        [key],
      );
      return deleted.rows.length > 0;
    });
    if (!found) return jsonError("Entidade vinculada não encontrada.", 404);
    return NextResponse.json({ ok: true });
  });
}
