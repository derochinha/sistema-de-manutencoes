import { NextResponse, type NextRequest } from "next/server";
import { query } from "@/lib/db";
import { handle, isErrorResponse, jsonError, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Define o nº de colaboradores disponíveis: só um parâmetro de
 * capacidade (quantas rotas/unidades cabem por dia/período), sem nomes.
 * Usado pelo planejamento automático ao gerar/regenerar o mês.
 */
export async function PATCH(request: NextRequest) {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;

    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    // Técnicos de um dia específico (editável dia a dia):
    // { date: "AAAA-MM-DD", technicians: n } grava; technicians
    // null remove o registro e o dia volta ao padrão do mês.
    if (typeof body.date === "string") {
      const date = body.date;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return jsonError("Data inválida.", 400);
      }
      if (body.technicians === null) {
        await query(
          "DELETE FROM agenda_day_capacity WHERE planned_date = $1::date",
          [date],
        );
        return NextResponse.json({ ok: true, date, technicians: null });
      }
      const technicians = Number(body.technicians);
      if (!Number.isInteger(technicians) || technicians < 0 || technicians > 20) {
        return jsonError("Informe de 0 a 20 técnicos no dia.", 400);
      }
      await query(
        `INSERT INTO agenda_day_capacity (planned_date, technicians)
         VALUES ($1::date, $2)
         ON CONFLICT (planned_date) DO UPDATE
           SET technicians = EXCLUDED.technicians, updated_at = now()`,
        [date, technicians],
      );
      return NextResponse.json({ ok: true, date, technicians });
    }

    const count = Number(body.availableCollaborators);
    if (!Number.isInteger(count) || count < 1 || count > 20) {
      return jsonError("Informe de 1 a 20 colaboradores disponíveis.", 400);
    }

    await query(
      `INSERT INTO app_meta (key, value)
       VALUES ('agenda_available_collaborators', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [String(count)],
    );
    return NextResponse.json({ ok: true, availableCollaborators: count });
  });
}
