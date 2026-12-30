import { NextResponse } from "next/server";
import { handle, isErrorResponse, requireUser } from "@/lib/http";
import { loadLinkedEntities, loadNonconformities, loadProposals, loadReports, loadUnits } from "@/lib/state";
import type { AppState } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;
    const [units, linkedEntities, nonconformities, reports, proposals] = await Promise.all([
      loadUnits(),
      loadLinkedEntities(),
      loadNonconformities(),
      loadReports(),
      loadProposals(),
    ]);
    const state: AppState = { user, units, linkedEntities, nonconformities, reports, proposals };
    return NextResponse.json(state);
  });
}
