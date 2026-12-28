import { NextResponse, type NextRequest } from "next/server";
import { countUsers, hashPassword, rowToUser, setSessionCookie } from "@/lib/auth";
import { query } from "@/lib/db";
import { cleanText, handle, isValidEmail, jsonError } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Primeiro acesso: só funciona enquanto não existir nenhum usuário.
 * Cria o administrador e já deixa a sessão aberta. Depois disso, novos
 * usuários só são criados pelo admin (sem cadastro público).
 */
export async function POST(request: NextRequest) {
  return handle(async () => {
    if ((await countUsers()) > 0) {
      return jsonError("O primeiro acesso já foi feito. Faça login.", 409);
    }
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const name = cleanText(body.name, 120);
    const email = cleanText(body.email, 254)?.toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";

    if (!name) return jsonError("Informe o nome do administrador.", 400);
    if (!email || !isValidEmail(email)) return jsonError("Informe um email válido.", 400);
    if (password.length < 8) {
      return jsonError("A senha precisa ter pelo menos 8 caracteres.", 400);
    }

    const rows = await query(
      `INSERT INTO users (name, email, password_hash, is_admin)
       VALUES ($1, $2, $3, TRUE)
       RETURNING id, name, email, is_admin, created_at`,
      [name, email, await hashPassword(password)],
    );
    const user = rowToUser(rows[0] as never);
    await setSessionCookie(user.id);
    return NextResponse.json({ user }, { status: 201 });
  });
}
