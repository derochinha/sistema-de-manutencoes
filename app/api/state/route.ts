import { NextResponse } from "next/server";
import { handle, isErrorResponse, requireUser } from "@/lib/http";
import { loadUnits } from "@/lib/state";
import type { AppState } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    if (isErrorResponse(user)) return user;
    const state: AppState = { user, units: await loadUnits() };
    return NextResponse.json(state);
  });
}
