import { NextResponse, type NextRequest } from "next/server";
import { hashPassword, rowToUser, setSessionCookie, verifyPassword } from "@/lib/auth";
import { query } from "@/lib/db";
import { cleanText, handle, jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

// Freio simples contra tentativa e erro de senha (por email, em memória).
const attempts = new Map<string, { count: number; until: number }>();
const MAX_ATTEMPTS = 10;
const BLOCK_MS = 5 * 60 * 1000;

let dummyHash: string | null = null;

export async function POST(request: NextRequest) {
  return handle(async () => {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const email = cleanText(body.email, 254)?.toLowerCase() ?? "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password) {
      return jsonError("Informe email e senha.", 400);
    }

    const record = attempts.get(email);
    if (record && record.count >= MAX_ATTEMPTS && record.until > Date.now()) {
      return jsonError("Muitas tentativas. Aguarde alguns minutos e tente de novo.", 429);
    }

    const rows = await query(
      `SELECT id, name, email, is_admin, created_at, password_hash
         FROM users WHERE email = $1`,
      [email],
    );
    const row = rows[0] as (Record<string, unknown> & { password_hash: string }) | undefined;

    // Compara com um hash fictício quando o email não existe, para o tempo
    // de resposta não entregar se o usuário existe ou não.
    dummyHash ??= await hashPassword("senha-ficticia-para-comparacao");
    const ok = await verifyPassword(password, row?.password_hash ?? dummyHash);

    if (!row || !ok) {
      const next = {
        count: (record?.count ?? 0) + 1,
        until: Date.now() + BLOCK_MS,
      };
      attempts.set(email, next);
      return jsonError("Email ou senha incorretos.", 401);
    }

    attempts.delete(email);
    const user = rowToUser(row as never);
    await setSessionCookie(user.id);
    return NextResponse.json({ user });
  });
}
