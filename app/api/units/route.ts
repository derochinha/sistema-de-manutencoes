import { NextResponse, type NextRequest } from "next/server";
import { query } from "@/lib/db";
import { handle, isErrorResponse, jsonError, requireUser } from "@/lib/http";
import { parseUnitInput, unitInputParams } from "@/lib/unit-input";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const parsed = parseUnitInput(body);
    if ("error" in parsed) return jsonError(parsed.error, 400);

    const rows = await query(
      `INSERT INTO units
         (name, client, legal_name, cnpj, address, city, route_group, route_note,
          frequency_months, service_type, service_minutes, min_technicians,
          linked_group, best_time,
          contact_name, contact_phone, notes, active, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,
               (SELECT COALESCE(MAX(sort_order), -1) + 1 FROM units))
       RETURNING id`,
      unitInputParams(parsed.data),
    );
    return NextResponse.json({ id: (rows[0] as { id: number }).id }, { status: 201 });
  });
}
