import { NextResponse } from "next/server";
import { handle, isErrorResponse, requireUser } from "@/lib/http";
import { loadNonconformities, loadProposals, loadReports, loadUnits } from "@/lib/state";
import type { AppState } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;
    const [units, nonconformities, reports, proposals] = await Promise.all([
      loadUnits(),
      loadNonconformities(),
      loadReports(),
      loadProposals(),
    ]);
    const state: AppState = { user, units, nonconformities, reports, proposals };
    return NextResponse.json(state);
  });
}
