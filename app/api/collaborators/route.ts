import { NextResponse, type NextRequest } from "next/server";
import { loadCollaborators } from "@/lib/agenda-db";
import { query } from "@/lib/db";
import {
  cleanText,
  handle,
  isErrorResponse,
  jsonError,
  requireAdmin,
  requireUser,
} from "@/lib/http";

export const dynamic = "force-dynamic";

/** Lista a equipe técnica (colaboradores das visitas). */
export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;
    return NextResponse.json({ collaborators: await loadCollaborators() });
  });
}

/** Cadastra um colaborador da equipe técnica (admin). */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const user = await requireAdmin();
    if (isErrorResponse(user)) return user;

    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const name = cleanText(body.name, 120);
    if (!name) return jsonError("Informe o nome do colaborador.", 400);

    const rows = await query(
      `INSERT INTO collaborators (name, sort_order)
       VALUES ($1, (SELECT COALESCE(MAX(sort_order), -1) + 1 FROM collaborators))
       RETURNING id`,
      [name],
    );
    return NextResponse.json({ id: rows[0].id }, { status: 201 });
  });
}
