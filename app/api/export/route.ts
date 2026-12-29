import { NextResponse, type NextRequest } from "next/server";
import { loadExport, unitsCsv } from "@/lib/export";
import { handle, isErrorResponse, requireAdmin } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Exportação do estado de gestão (somente administrador):
 * - GET /api/export            -> JSON completo (unidades, visitas,
 *   pendências, agenda, configurações e usuários sem senha/hash)
 * - GET /api/export?format=csv -> CSV das unidades
 * Serve para integração com outros sistemas e para portabilidade.
 */
export async function GET(request: NextRequest) {
  return handle(async () => {
    const user = await requireAdmin();
    if (isErrorResponse(user)) return user;

    const today = new Date().toISOString().slice(0, 10);
    if (request.nextUrl.searchParams.get("format") === "csv") {
      return new NextResponse(await unitsCsv(), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="unidades-${today}.csv"`,
        },
      });
    }
    return new NextResponse(JSON.stringify(await loadExport(), null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="sistema-manutencoes-export-${today}.json"`,
      },
    });
  });
}
