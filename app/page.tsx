"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/components/api";
import { AuthForm, ConfigScreen } from "@/components/AuthScreens";
import { UnitDetail } from "@/components/UnitDetail";
import { EMPTY_UNIT_FORM, UnitForm, type UnitFormValues } from "@/components/UnitForm";
import { UsersPanel } from "@/components/UsersPanel";
import { PrintBoard } from "@/components/PrintBoard";
import { triggerPrint } from "@/components/print";
import { Agenda } from "@/components/Agenda";
import { BrandMark } from "@/components/BrandMark";
import {
  allRoutesWhatsappMessage,
  formatDate,
  fullAddress,
  groupRouteUrl,
  groupWhatsappMessage,
  isDue,
  lastVisitDate,
  nextDueDate,
  openPendencies,
  SEDE,
  SEDE_COORDS,
  unitRouteUrl,
  visitedInMonth,
  whatsappShareUrl,
} from "@/lib/routes";
import type { AppState, AuthStatus, Unit, User } from "@/lib/types";

type Filter = "todos" | "rede-a" | "rede-b";

const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export default function HomePage() {
  const [status, setStatus] = useState<(AuthStatus & { message?: string }) | null>(null);
  const [state, setState] = useState<AppState | null>(null);
  const [filter, setFilter] = useState<Filter>("todos");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<"manutencoes" | "agenda">("manutencoes");
  const [showUsers, setShowUsers] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const loadState = useCallback(async () => {
    const data = await api<AppState>("/api/state");
    setState(data);
  }, []);

  useEffect(() => {
    api<AuthStatus & { message?: string }>("/api/auth/status")
      .then(async (auth) => {
        setStatus(auth);
        if (auth.configured && auth.user) await loadState();
      })
      .catch(() =>
        setStatus({
          configured: false,
          needsSetup: false,
          user: null,
          message: "Não foi possível falar com o servidor. Tente recarregar a página.",
        }),
      );
  }, [loadState]);

  const refresh = useCallback(
    async (message: string) => {
      await loadState();
      notify(message);
    },
    [loadState, notify],
  );

  async function handleAuthDone(user: User) {
    setStatus({ configured: true, needsSetup: false, user });
    try {
      await loadState();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Algo deu errado.");
    }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setState(null);
    setSelectedId(null);
    setStatus({ configured: true, needsSetup: false, user: null });
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      notify("Link da rota copiado.");
    } catch {
      notify("Não consegui copiar. Abra a rota e copie da barra de endereço.");
    }
  }

  const today = useMemo(() => new Date(), []);
  const units = useMemo(() => state?.units ?? [], [state]);

  const visibleUnits = useMemo(() => {
    const term = normalize(search.trim());
    return units.filter((unit) => {
      if (filter !== "todos" && unit.client !== filter) return false;
      if (!term) return true;
      const haystack = normalize(
        `${unit.name} ${unit.address} ${unit.city} ${unit.routeGroup} ${unit.legalName ?? ""}`,
      );
      return haystack.includes(term);
    });
  }, [units, filter, search]);

  const groups = useMemo(() => {
    const map = new Map<string, Unit[]>();
    for (const unit of visibleUnits) {
      const list = map.get(unit.routeGroup) ?? [];
      list.push(unit);
      map.set(unit.routeGroup, list);
    }
    return [...map.entries()].map(([group, groupUnits]) => ({
      group,
      units: groupUnits,
    }));
  }, [visibleUnits]);

  const allGroupNames = useMemo(
    () => [...new Set(units.map((unit) => unit.routeGroup))],
    [units],
  );

  if (!status) {
    return (
      <main className="center-screen">
        <p>Carregando…</p>
      </main>
    );
  }
  if (!status.configured) {
    return <ConfigScreen message={status.message ?? "Sistema ainda não configurado."} />;
  }
  if (!status.user) {
    return (
      <AuthForm mode={status.needsSetup ? "setup" : "login"} onDone={handleAuthDone} />
    );
  }
  if (!state) {
    return (
      <main className="center-screen">
        <div className="center-card">
          <h1 className="brand-title">
          <BrandMark /> Sistema de Manutenções
        </h1>
          {loadError ? (
            <>
              <div className="alert error" role="alert">
                {loadError}
              </div>
              <button
                className="btn primary"
                type="button"
                onClick={() => loadState().catch(() => undefined)}
              >
                Tentar de novo
              </button>
            </>
          ) : (
            <p>Carregando as manutenções…</p>
          )}
        </div>
      </main>
    );
  }

  const user = state.user;
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const visitedCount = units.filter((unit) => visitedInMonth(unit, year, month)).length;
  const dueCount = units.filter((unit) => isDue(unit, today)).length;
  const pendencyCount = units.filter((unit) => openPendencies(unit).length > 0).length;
  const rtPendingCount = units.reduce(
    (total, unit) =>
      total + unit.visits.filter((visit) => visit.rtReportStatus === "pendente").length,
    0,
  );
  const selected = units.find((unit) => unit.id === selectedId) ?? null;

  async function addUnit(values: UnitFormValues) {
    await api("/api/units", { method: "POST", body: values });
    setAdding(false);
    await refresh("Unidade/cliente adicionado.");
  }

  return (
    <main className="shell">
      <header className="topbar">
        <h1>Sistema de Manutenções</h1>
        <span className="spacer" />
        <span className="who">{user.name}</span>
        {user.isAdmin && (
          <button className="btn ghost-light small" type="button" onClick={() => setShowUsers(true)}>
            Usuários
          </button>
        )}
        <button className="btn ghost-light small" type="button" onClick={logout}>
          Sair
        </button>
        <span className="subtitle">
          Gestão de manutenções · Rede A e Rede B · {MONTHS[today.getMonth()]} de {year} ·
          sede na Rua Exemplo, 100 · a execução é registrada no Produttivo; aqui é
          planejamento e controle
        </span>
      </header>

      <section className="stats" aria-label="Painel do mês">
        <div className="month-hero">
          <div className="hero-number">
            {visitedCount}
            <span className="hero-total">/{units.length}</span>
          </div>
          <div className="hero-label">manutenções feitas no mês</div>
          <div
            className="month-progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={units.length}
            aria-valuenow={visitedCount}
            aria-label="Progresso do mês"
          >
            <div
              style={{
                width: `${units.length ? Math.round((visitedCount / units.length) * 100) : 0}%`,
              }}
            />
          </div>
        </div>
        <div className="stat">
          <div className="number">{units.length}</div>
          <div className="label">manutenções</div>
        </div>
        <div className="stat">
          <div className="number">{visitedCount}</div>
          <div className="label">visitadas neste mês</div>
        </div>
        <div className={`stat${dueCount > 0 ? " attention" : ""}`}>
          <div className="number">{dueCount}</div>
          <div className="label">faltam (vencidas ou vencem neste mês)</div>
        </div>
        <div className={`stat${pendencyCount > 0 ? " attention" : ""}`}>
          <div className="number">{pendencyCount}</div>
          <div className="label">com pendência aberta</div>
        </div>
        <div className={`stat${rtPendingCount > 0 ? " attention" : ""}`}>
          <div className="number">{rtPendingCount}</div>
          <div className="label">relatórios do RT pendentes</div>
        </div>
      </section>

      <div className="segmented view-tabs" role="tablist" aria-label="Área do sistema">
        <button
          type="button"
          role="tab"
          aria-selected={view === "manutencoes"}
          className={view === "manutencoes" ? "active" : ""}
          onClick={() => setView("manutencoes")}
        >
          Manutenções
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "agenda"}
          className={view === "agenda" ? "active" : ""}
          onClick={() => setView("agenda")}
        >
          Agenda mensal
        </button>
      </div>

      {view === "agenda" ? (
        <Agenda
          units={units}
          today={today}
          notify={notify}
          clientLabel={(unit) =>
            unit.client === "rede-a" ? "Rede A" : "Rede B"
          }
          printTitle="Jumper Elétrica"
          printResponsible="Líder de Operações Técnicas: Misael Rocha"
          sedeAddress={SEDE}
        />
      ) : (
        <>
      <div className="toolbar">
        <div className="segmented" role="tablist" aria-label="Filtrar por cliente">
          {(
            [
              ["todos", "Todos"],
              ["rede-a", "Rede A"],
              ["rede-b", "Rede B"],
            ] as [Filter, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              className={filter === value ? "active" : ""}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="search">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, endereço ou rota…"
            aria-label="Buscar unidade"
          />
        </label>
        <a
          className="btn whatsapp"
          href={whatsappShareUrl(allRoutesWhatsappMessage(groups, today))}
          target="_blank"
          rel="noreferrer"
          aria-disabled={groups.length === 0}
          onClick={(event) => {
            if (groups.length === 0) event.preventDefault();
          }}
        >
          Enviar todas as rotas no WhatsApp
        </a>
        <button className="btn" type="button" onClick={() => triggerPrint("board")}>
          Imprimir mapa/quadro
        </button>
        {user.isAdmin && (
          <>
            <a className="btn" href="/api/export" download>
              Exportar dados (JSON)
            </a>
            <a className="btn" href="/api/export?format=csv" download>
              Exportar unidades (CSV)
            </a>
          </>
        )}
        <button className="btn primary" type="button" onClick={() => setAdding(true)}>
          Nova unidade/cliente
        </button>
      </div>

      {groups.length === 0 ? (
        <div className="card empty">
          Nenhuma unidade encontrada com esse filtro/busca.
        </div>
      ) : (
        <div className="routes-grid">
        {groups.map(({ group, units: groupUnits }) => {
          const routeUrl = groupRouteUrl(group, groupUnits);
          const note = groupUnits[0]?.routeNote;
          return (
            <section className="card" key={group} aria-label={`Rota ${group}`}>
              <div className="group-head">
                <h2>{group}</h2>
                <span className="badge neutral">
                  {groupUnits[0].client === "rede-a" ? "Rede A" : "Rede B"}
                </span>
                {note && <span className="note">{note}</span>}
              </div>
              <div className="group-actions">
                <a className="btn primary small" href={routeUrl} target="_blank" rel="noreferrer">
                  Rota completa
                </a>
                <a
                  className="btn whatsapp small"
                  href={whatsappShareUrl(groupWhatsappMessage(group, groupUnits, today))}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp
                </a>
                <button className="btn small" type="button" onClick={() => copyLink(routeUrl)}>
                  Copiar link
                </button>
              </div>
              <ul className="unit-list">
                {groupUnits.map((unit) => {
                  const last = lastVisitDate(unit);
                  const due = nextDueDate(unit);
                  const open = openPendencies(unit).length;
                  const visited = visitedInMonth(unit, year, month);
                  const overdue = due !== null && due < today.toISOString().slice(0, 10);
                  return (
                    <li className="unit-item" key={unit.id}>
                      <div className="main">
                        <div className="name">{unit.name}</div>
                        <div className="address">{fullAddress(unit)}</div>
                        <div className="meta">
                          {visited ? (
                            <span className="badge ok">✓ visitada neste mês</span>
                          ) : !last ? (
                            <span className="badge warn">○ sem visita</span>
                          ) : overdue ? (
                            <span className="badge danger">▲ vencida</span>
                          ) : (
                            <span className="badge neutral">● em dia</span>
                          )}
                          {open > 0 && (
                            <span className="badge danger">
                              ⚠ {open} pendência{open > 1 ? "s" : ""}
                            </span>
                          )}
                          {unit.serviceType && (
                            <span className="badge neutral">{unit.serviceType}</span>
                          )}
                          {unit.bestTime && (
                            <span className="badge neutral">{unit.bestTime}</span>
                          )}
                          <span className="due">
                            {last ? `última: ${formatDate(last)}` : "última: —"}
                            {due ? ` · vence: ${formatDate(due)}` : ""}
                            {unit.frequencyMonths > 1
                              ? ` · a cada ${unit.frequencyMonths} meses`
                              : ""}
                          </span>
                        </div>
                      </div>
                      <a
                        className="btn small"
                        href={unitRouteUrl(unit)}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Rota até ${unit.name} no Maps`}
                      >
                        ➤ Rota
                      </a>
                      <button
                        className="btn small"
                        type="button"
                        onClick={() => setSelectedId(unit.id)}
                      >
                        Abrir
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        </div>
      )}

        </>
      )}

      {selected && (
        <UnitDetail
          unit={selected}
          groups={allGroupNames}
          onClose={() => setSelectedId(null)}
          onChanged={refresh}
        />
      )}

      {adding && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Nova unidade">
          <div className="sheet">
            <div className="sheet-head">
              <h2>Nova unidade/cliente</h2>
              <button className="btn small" type="button" onClick={() => setAdding(false)}>
                Fechar
              </button>
            </div>
            <UnitForm
              initial={EMPTY_UNIT_FORM}
              groups={allGroupNames}
              submitLabel="Adicionar"
              onSubmit={addUnit}
              onCancel={() => setAdding(false)}
            />
          </div>
        </div>
      )}

      {showUsers && user.isAdmin && (
        <UsersPanel
          currentUser={user}
          onClose={() => setShowUsers(false)}
          notify={notify}
        />
      )}

      <PrintBoard
        units={units}
        today={today}
        title="Manutenções Rede A + Rede B — Mapa de rotas e controle de visitas"
        sede={{ label: "Sede", address: SEDE, lat: SEDE_COORDS.lat, lng: SEDE_COORDS.lng }}
        clientLabel={(unit) => (unit.client === "rede-a" ? "Rede A" : "Rede B")}
      />

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </main>
  );
}
