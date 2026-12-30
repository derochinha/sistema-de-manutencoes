"use client";

import { useState, type FormEvent } from "react";
import { api } from "./api";
import { BrandMark } from "./BrandMark";
import { ThemeToggle } from "./ThemeToggle";
import type { User } from "@/lib/types";

export function ConfigScreen({ message }: { message: string }) {
  return (
    <main className="min-h-dvh grid place-items-center px-4 py-5 max-[640px]:px-3 max-[640px]:py-4">
      <div className="w-full max-w-[420px] bg-surface border border-line rounded-card shadow-card px-6 py-7 max-[640px]:px-[18px] max-[640px]:py-[22px]">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid h-11 w-11 flex-none place-items-center rounded-lg bg-sidebar">
            <BrandMark size={26} />
          </span>
          <span className="min-w-0">
            <span className="block text-[1.05rem] leading-tight font-bold text-ink">Jumper Elétrica</span>
            <span className="block text-[0.85rem] text-muted">Sistema de Manutenções</span>
          </span>
          <span className="ml-auto">
            <ThemeToggle />
          </span>
        </div>
        <div className="alert alert-info" role="alert">
          {message}
        </div>
        <p className="m-0 mb-[18px] text-muted">
          Quem publica o sistema precisa conectar um banco Postgres ao
          projeto na Vercel, definir a variável <strong>AUTH_SECRET</strong> e
          fazer um novo deploy.
        </p>
      </div>
    </main>
  );
}

interface AuthFormProps {
  mode: "setup" | "login";
  onDone: (user: User) => void;
}

export function AuthForm({ mode, onDone }: AuthFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ user: User }>(
        mode === "setup" ? "/api/auth/setup" : "/api/auth/login",
        {
          method: "POST",
          body:
            mode === "setup"
              ? { name, email, password }
              : { email, password },
        },
      );
      onDone(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-dvh grid place-items-center px-4 py-5 max-[640px]:px-3 max-[640px]:py-4">
      <form className="w-full max-w-[420px] bg-surface border border-line rounded-card shadow-card px-6 py-7 max-[640px]:px-[18px] max-[640px]:py-[22px]" onSubmit={submit}>
        <div className="mb-5 flex items-center gap-3">
          <span className="grid h-11 w-11 flex-none place-items-center rounded-lg bg-sidebar">
            <BrandMark size={26} />
          </span>
          <span className="min-w-0">
            <span className="block text-[1.05rem] leading-tight font-bold text-ink">Jumper Elétrica</span>
            <span className="block text-[0.85rem] text-muted">Sistema de Manutenções</span>
          </span>
          <span className="ml-auto">
            <ThemeToggle />
          </span>
        </div>
        <p className="m-0 mb-[18px] text-muted">
          {mode === "setup"
            ? "Primeiro acesso: crie o usuário administrador. Depois, só ele cria os demais usuários."
            : "Entre com seu email e senha para ver agenda, rotas, vencimentos e pendências. A execução é registrada no Produttivo; aqui é gestão."}
        </p>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        {mode === "setup" && (
          <label className="field">
            <span>Nome do administrador</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              required
            />
          </label>
        )}
        <label className="field">
          <span>Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </label>
        <label className="field">
          <span>Senha</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "setup" ? "new-password" : "current-password"}
            minLength={mode === "setup" ? 8 : undefined}
            required
          />
        </label>
        <button className="btn btn-primary w-full" type="submit" disabled={busy}>
          {busy
            ? "Aguarde…"
            : mode === "setup"
              ? "Criar administrador e entrar"
              : "Entrar"}
        </button>
      </form>
    </main>
  );
}
