import { NextResponse } from "next/server";
import { countUsers, getCurrentUser } from "@/lib/auth";
import { isConfigured } from "@/lib/db";
import { CONFIG_MESSAGE } from "@/lib/http";
import type { AuthStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isConfigured()) {
    const body: AuthStatus & { message: string } = {
      configured: false,
      needsSetup: false,
      user: null,
      message: CONFIG_MESSAGE,
    };
    return NextResponse.json(body);
  }
  try {
    const [total, user] = await Promise.all([countUsers(), getCurrentUser()]);
    const body: AuthStatus = {
      configured: true,
      needsSetup: total === 0,
      user,
    };
    return NextResponse.json(body);
  } catch (error) {
    console.error("Erro ao consultar status:", error);
    return NextResponse.json(
      {
        configured: true,
        needsSetup: false,
        user: null,
        message:
          "Não foi possível falar com o banco de dados. Confira a conexão do banco e tente de novo.",
      },
      { status: 503 },
    );
  }
}
