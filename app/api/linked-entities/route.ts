import { NextResponse, type NextRequest } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { cleanText, handle, isErrorResponse, jsonError, requireUser } from "@/lib/http";
import { loadLinkedEntities } from "@/lib/state";

export const dynamic = "force-dynamic";

/**
 * Entidades vinculadas / visita única configurável (2026-12-30):
 * o responsável cria e edita vínculos, tempo conjunto e equipe
 * mínima direto no sistema, sem precisar de código. Unidades com o
 * mesmo linked_group são basicamente a mesma entidade: a visita
 * única contabiliza para todos os cadastros.
 */

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function parseEntityInput(body: Record<string, unknown>) {
  const name = cleanText(body.name, 160);
  if (!name) return { error: "Informe o nome da entidade vinculada." } as const;
  let jointMinutes: number | null = null;
  if (body.jointMinutes !== null && body.jointMinutes !== undefined && body.jointMinutes !== "") {
    jointMinutes = Number(body.jointMinutes);
    if (!Number.isInteger(jointMinutes) || jointMinutes < 0 || jointMinutes > 24 * 60) {
      return { error: "O tempo conjunto precisa ser em minutos (0 a 1440)." } as const;
    }
  }
  let minTechnicians: number | null = null;
  if (body.minTechnicians !== null && body.minTechnicians !== undefined && body.minTechnicians !== "") {
    minTechnicians = Number(body.minTechnicians);
    if (!Number.isInteger(minTechnicians) || minTechnicians < 1 || minTechnicians > 20) {
      return { error: "A equipe mínima precisa ser de 1 a 20 técnicos." } as const;
    }
  }
  const unitIds = Array.isArray(body.unitIds)
    ? [...new Set(body.unitIds.map(Number).filter((id) => Number.isInteger(id) && id > 0))]
    : [];
  return { data: { name, jointMinutes, minTechnicians, unitIds } } as const;
}

export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;
    return NextResponse.json({ linkedEntities: await loadLinkedEntities() });
  });
}

export async function POST(request: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const parsed = parseEntityInput(body);
    if ("error" in parsed) return jsonError(parsed.error ?? "Dados inválidos.", 400);
    const { name, jointMinutes, minTechnicians, unitIds } = parsed.data;
    const baseKey = slugify(name) || "vinculo";
    const key = await withTransaction(async (client) => {
      let candidate = baseKey;
      for (let suffix = 2; ; suffix++) {
        const existing = await client.query(
          "SELECT group_key FROM linked_entities WHERE group_key = $1",
          [candidate],
        );
        if (!existing.rows.length) break;
        candidate = `${baseKey}-${suffix}`;
      }
      await client.query(
        `INSERT INTO linked_entities (group_key, name, joint_minutes, min_technicians)
         VALUES ($1, $2, $3, $4)`,
        [candidate, name, jointMinutes, minTechnicians],
      );
      if (unitIds.length) {
        await client.query(
          "UPDATE units SET linked_group = $1 WHERE id = ANY($2::int[])",
          [candidate, unitIds],
        );
      }
      return candidate;
    });
    return NextResponse.json({ key }, { status: 201 });
  });
}
