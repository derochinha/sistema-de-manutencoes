"use client";

import { useState, type FormEvent } from "react";
import { api } from "./api";
import { BrandMark } from "./BrandMark";
import type { User } from "@/lib/types";

export function ConfigScreen({ message }: { message: string }) {
  return (
    <main className="center-screen">
      <div className="center-card">
        <h1>
          <BrandMark size={30} /> Sistema de Manutenções
        </h1>
        <div className="alert info" role="alert">
          {message}
        </div>
        <p>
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
    <main className="center-screen">
      <form className="center-card" onSubmit={submit}>
        <h1>
          <BrandMark size={30} /> Sistema de Manutenções
        </h1>
        <p>
          {mode === "setup"
            ? "Primeiro acesso: crie o usuário administrador. Depois, só ele cria os demais usuários."
            : "Entre com seu email e senha para ver agenda, rotas, vencimentos e pendências. A execução é registrada no Produttivo; aqui é gestão."}
        </p>
        {error && (
          <div className="alert error" role="alert">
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
        <button className="btn primary" type="submit" disabled={busy} style={{ width: "100%" }}>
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
