import { NextResponse } from "next/server";
import { getCurrentUser } from "./auth";
import { ConfigError, isConfigured } from "./db";
import type { User } from "./types";

export function jsonError(message: string, status: number): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

export const CONFIG_MESSAGE =
  "O sistema ainda não foi configurado neste servidor. " +
  "Conecte um banco Postgres ao projeto, defina AUTH_SECRET e faça um novo deploy.";

/**
 * Executa um handler de API convertendo erros conhecidos em respostas
 * claras, sem vazar detalhes internos (stack, SQL, credenciais).
 */
export async function handle(
  fn: () => Promise<NextResponse>,
): Promise<NextResponse> {
  if (!isConfigured()) return jsonError(CONFIG_MESSAGE, 503);
  try {
    return await fn();
  } catch (error) {
    if (error instanceof ConfigError) return jsonError(CONFIG_MESSAGE, 503);
    console.error("Erro na API:", error);
    return jsonError("Algo deu errado no servidor. Tente de novo.", 500);
  }
}

/** Exige usuário logado; devolve o usuário ou uma resposta de erro pronta. */
export async function requireUser(): Promise<User | NextResponse> {
  const user = await getCurrentUser();
  if (!user) return jsonError("Sessão expirada. Faça login de novo.", 401);
  return user;
}

export async function requireAdmin(): Promise<User | NextResponse> {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  if (!user.isAdmin) {
    return jsonError("Só o administrador pode fazer isso.", 403);
  }
  return user;
}

export function isErrorResponse(value: User | NextResponse): value is NextResponse {
  return value instanceof NextResponse;
}

/* ------------------------------------------------------------------ */
/* Validação simples de entrada                                        */
/* ------------------------------------------------------------------ */

export function cleanText(value: unknown, maxLength = 300): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export function parseId(value: string): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}
