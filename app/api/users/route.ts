import { NextResponse, type NextRequest } from "next/server";
import { hashPassword, rowToUser } from "@/lib/auth";
import { query } from "@/lib/db";
import {
  cleanText,
  handle,
  isErrorResponse,
  isValidEmail,
  jsonError,
  requireAdmin,
} from "@/lib/http";

export const dynamic = "force-dynamic";

/** Lista de usuários (só admin). */
export async function GET() {
  return handle(async () => {
    const admin = await requireAdmin();
    if (isErrorResponse(admin)) return admin;

    const rows = await query(
      `SELECT id, name, email, is_admin, created_at
         FROM users ORDER BY is_admin DESC, name ASC`,
    );
    return NextResponse.json({ users: rows.map((row) => rowToUser(row as never)) });
  });
}

/** Admin cria um novo usuário (não existe cadastro público). */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const admin = await requireAdmin();
    if (isErrorResponse(admin)) return admin;

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const name = cleanText(body.name, 120);
    const email = cleanText(body.email, 254)?.toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    const isAdmin = body.isAdmin === true;

    if (!name) return jsonError("Informe o nome.", 400);
    if (!email || !isValidEmail(email)) return jsonError("Informe um email válido.", 400);
    if (password.length < 8) {
      return jsonError("A senha precisa ter pelo menos 8 caracteres.", 400);
    }

    const existing = await query("SELECT id FROM users WHERE email = $1", [email]);
    if (existing.length) return jsonError("Já existe um usuário com esse email.", 409);

    const rows = await query(
      `INSERT INTO users (name, email, password_hash, is_admin)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, is_admin, created_at`,
      [name, email, await hashPassword(password), isAdmin],
    );
    return NextResponse.json({ user: rowToUser(rows[0] as never) }, { status: 201 });
  });
}
