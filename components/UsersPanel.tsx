"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "./api";
import type { User } from "@/lib/types";

interface Props {
  currentUser: User;
  onClose: () => void;
  notify: (message: string) => void;
}

export function UsersPanel({ currentUser, onClose, notify }: Props) {
  const [users, setUsers] = useState<User[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await api<{ users: User[] }>("/api/users");
    setUsers(data.users);
  }, []);

  useEffect(() => {
    load().catch((err) =>
      setError(err instanceof Error ? err.message : "Algo deu errado."),
    );
  }, [load]);

  async function create(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/users", {
        method: "POST",
        body: { name, email, password, isAdmin },
      });
      setName("");
      setEmail("");
      setPassword("");
      setIsAdmin(false);
      await load();
      notify("Usuário criado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(user: User) {
    if (!window.confirm(`Remover o acesso de ${user.name} (${user.email})?`)) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/users/${user.id}`, { method: "DELETE" });
      await load();
      notify("Usuário removido.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Usuários">
      <div className="sheet">
        <div className="sheet-head">
          <h2>Usuários</h2>
          <button className="btn small" type="button" onClick={onClose}>
            Fechar
          </button>
        </div>
        <p style={{ color: "var(--muted)", marginTop: 0 }}>
          Não há cadastro público: só o administrador cria novos usuários. Passe a
          senha inicial para a pessoa por um canal seguro.
        </p>
        {error && (
          <div className="alert error" role="alert">
            {error}
          </div>
        )}

        <ul className="history">
          {users.map((user) => (
            <li key={user.id}>
              <div className="grow">
                <strong>{user.name}</strong>
                {user.id === currentUser.id ? " (você)" : ""}
                <div className="small">{user.email}</div>
              </div>
              <span className={`badge ${user.isAdmin ? "warn" : "neutral"}`}>
                {user.isAdmin ? "administrador" : "usuário"}
              </span>
              {user.id !== currentUser.id && (
                <button
                  className="btn small danger-ghost"
                  type="button"
                  disabled={busy}
                  onClick={() => remove(user)}
                >
                  Remover
                </button>
              )}
            </li>
          ))}
        </ul>

        <h3>Novo usuário</h3>
        <form onSubmit={create}>
          <div className="field-row">
            <label className="field">
              <span>Nome</span>
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
          </div>
          <label className="field">
            <span>Senha inicial (mínimo 8 caracteres)</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </label>
          <label className="field" style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input
              type="checkbox"
              checked={isAdmin}
              onChange={(e) => setIsAdmin(e.target.checked)}
              style={{ width: "auto" }}
            />
            <span style={{ margin: 0 }}>Também é administrador (pode criar usuários)</span>
          </label>
          <button className="btn primary" type="submit" disabled={busy}>
            {busy ? "Criando…" : "Criar usuário"}
          </button>
        </form>
      </div>
    </div>
  );
}
