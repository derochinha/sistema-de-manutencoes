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
    <div className="fixed inset-0 z-40 grid items-end justify-items-center bg-[rgba(24,26,30,0.58)] min-[720px]:place-items-center min-[720px]:p-6" role="dialog" aria-modal="true" aria-label="Usuários">
      <div className="w-full max-w-[680px] max-h-[92dvh] overflow-y-auto rounded-t-[18px] bg-surface p-5 max-[640px]:px-3.5 max-[640px]:pt-4 max-[640px]:pb-[calc(16px+env(safe-area-inset-bottom))] min-[720px]:rounded-[18px]">
        <div className="mb-1.5 flex items-start gap-3">
          <h2 className="m-0 min-w-0 flex-1 text-[1.25rem] font-bold text-brand [overflow-wrap:anywhere]">Usuários</h2>
          <button className="btn btn-small" type="button" onClick={onClose}>
            Fechar
          </button>
        </div>
        <p className="mt-0 mb-4 text-muted">
          Não há cadastro público: só o administrador cria novos usuários. Passe a
          senha inicial para a pessoa por um canal seguro.
        </p>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <ul className="m-0 grid list-none gap-2 p-0">
          {users.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[10px] border border-line px-3 py-2.5 [&>*]:min-w-0">
              <div className="min-w-0 flex-[1_1_220px] [overflow-wrap:anywhere]">
                <strong>{user.name}</strong>
                {user.id === currentUser.id ? " (você)" : ""}
                <div className="text-[0.86rem] text-muted">{user.email}</div>
              </div>
              <span className={`badge ${user.isAdmin ? "badge-warn" : "badge-neutral"}`}>
                {user.isAdmin ? "administrador" : "usuário"}
              </span>
              {user.id !== currentUser.id && (
                <button
                  className="btn btn-small btn-danger-ghost"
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

        <h3 className="mt-[22px] mb-2.5 border-t border-line pt-4 text-base font-bold text-brand">Novo usuário</h3>
        <form onSubmit={create}>
          <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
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
          <label className="field flex items-center gap-2">
            <input
              type="checkbox"
              checked={isAdmin}
              onChange={(e) => setIsAdmin(e.target.checked)}
              className="w-auto"
            />
            <span className="m-0">Também é administrador (pode criar usuários)</span>
          </label>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            {busy ? "Criando…" : "Criar usuário"}
          </button>
        </form>
      </div>
    </div>
  );
}
