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
      <main className="min-h-dvh grid place-items-center px-4 py-5 max-[640px]:px-3 max-[640px]:py-4">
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
      <main className="min-h-dvh grid place-items-center px-4 py-5 max-[640px]:px-3 max-[640px]:py-4">
        <div className="w-full max-w-[420px] bg-surface border border-line border-t-4 border-t-alarm rounded-card shadow-card px-6 py-7 max-[640px]:px-[18px] max-[640px]:py-[22px]">
          <h1 className="m-0 mb-1.5 text-[1.4rem] max-[640px]:text-[clamp(1.15rem,5.5vw,1.4rem)] text-brand flex items-center gap-2.5">Sistema de Manutenções</h1>
          {loadError ? (
            <>
              <div className="alert alert-error" role="alert">
                {loadError}
              </div>
              <button
                className="btn btn-primary"
                type="button"
                onClick={() => loadState().catch(() => undefined)}
              >
                Tentar de novo
              </button>
            </>
          ) : (
            <p className="text-muted m-0 mb-[18px]">Carregando as manutenções…</p>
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
    <main className="shell max-w-[1180px] mx-auto px-[clamp(12px,3vw,28px)] pb-16">
      <header className="sticky top-0 z-20 bg-brand border-b-[3px] border-alarm text-white -mx-[clamp(12px,3vw,28px)] mb-5 px-[clamp(12px,3vw,28px)] py-3.5 flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <h1 className="text-[clamp(1rem,2.6vw,1.2rem)] m-0 font-bold tracking-[0.01em] min-w-0 [overflow-wrap:anywhere] inline-flex items-center gap-2.5">
          <BrandMark /> Sistema de Manutenções · Jumper Elétrica
        </h1>
        <span className="flex-1" />
        <span className="text-[0.9rem] opacity-90 max-w-[40vw] overflow-hidden text-ellipsis whitespace-nowrap max-[400px]:hidden">{user.name}</span>
        {user.isAdmin && (
          <button className="btn btn-ghost-light btn-small" type="button" onClick={() => setShowUsers(true)}>
            Usuários
          </button>
        )}
        <button className="btn btn-ghost-light btn-small" type="button" onClick={logout}>
          Sair
        </button>
        <span className="text-[0.85rem] opacity-85 w-full -mt-1.5">
          Gestão de manutenções · Rede A e outros clientes · {MONTHS[today.getMonth()]} de{" "}
          {year} · sede na Rua Exemplo, 100 · a execução é registrada no Produttivo;
          aqui é planejamento e controle
        </span>
      </header>

      <section className="grid gap-2.5 mb-4 bg-brand border-b-[3px] border-alarm rounded-card shadow-card p-[18px] [grid-template-columns:repeat(auto-fit,minmax(140px,1fr))] max-[721px]:grid-cols-2 max-[400px]:grid-cols-[repeat(2,minmax(0,1fr))] min-[721px]:max-[1024px]:grid-cols-3 max-[640px]:p-3 max-[640px]:gap-2" aria-label="Painel do mês">
        <div className="col-span-full text-[#f2f5f8]">
          <div className="text-[clamp(2rem,8vw,2.6rem)] font-extrabold leading-none tabular-nums">
            {visitedCount}
            <span className="text-[1.4rem] text-[#9fb0c0] font-bold">/{units.length}</span>
          </div>
          <div className="text-[#c8d2dc] font-semibold mt-1 mb-2.5">manutenções feitas no mês</div>
          <div
            className="h-2.5 rounded-full bg-white/16 overflow-hidden"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={units.length}
            aria-valuenow={visitedCount}
            aria-label="Progresso do mês"
          >
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,var(--alarm-2),var(--ok))] transition-[width] duration-300"
              style={{
                width: `${units.length ? Math.round((visitedCount / units.length) * 100) : 0}%`,
              }}
            />
          </div>
        </div>
        <div className="bg-white/6 border border-white/10 rounded-xl px-3.5 py-3 min-w-0 max-[400px]:p-2.5">
          <div className="text-[clamp(1.3rem,5vw,1.7rem)] font-extrabold leading-[1.1] tabular-nums text-[#f2f5f8]">{units.length}</div>
          <div className="text-[#b9c6d2] text-[0.86rem] font-semibold [overflow-wrap:anywhere]">manutenções</div>
        </div>
        <div className="bg-white/6 border border-white/10 rounded-xl px-3.5 py-3 min-w-0 max-[400px]:p-2.5">
          <div className="text-[clamp(1.3rem,5vw,1.7rem)] font-extrabold leading-[1.1] tabular-nums text-[#f2f5f8]">{visitedCount}</div>
          <div className="text-[#b9c6d2] text-[0.86rem] font-semibold [overflow-wrap:anywhere]">visitadas neste mês</div>
        </div>
        <div className="bg-white/6 border border-white/10 rounded-xl px-3.5 py-3 min-w-0 max-[400px]:p-2.5">
          <div className={`text-[clamp(1.3rem,5vw,1.7rem)] font-extrabold leading-[1.1] tabular-nums ${dueCount > 0 ? "text-[#ffb4ab]" : "text-[#f2f5f8]"}`}>{dueCount}</div>
          <div className="text-[#b9c6d2] text-[0.86rem] font-semibold [overflow-wrap:anywhere]">faltam (vencidas ou vencem neste mês)</div>
        </div>
        <div className="bg-white/6 border border-white/10 rounded-xl px-3.5 py-3 min-w-0 max-[400px]:p-2.5">
          <div className={`text-[clamp(1.3rem,5vw,1.7rem)] font-extrabold leading-[1.1] tabular-nums ${pendencyCount > 0 ? "text-[#ffb4ab]" : "text-[#f2f5f8]"}`}>{pendencyCount}</div>
          <div className="text-[#b9c6d2] text-[0.86rem] font-semibold [overflow-wrap:anywhere]">com pendência aberta</div>
        </div>
        <div className="bg-white/6 border border-white/10 rounded-xl px-3.5 py-3 min-w-0 max-[400px]:p-2.5">
          <div className={`text-[clamp(1.3rem,5vw,1.7rem)] font-extrabold leading-[1.1] tabular-nums ${rtPendingCount > 0 ? "text-[#ffb4ab]" : "text-[#f2f5f8]"}`}>{rtPendingCount}</div>
          <div className="text-[#b9c6d2] text-[0.86rem] font-semibold [overflow-wrap:anywhere]">relatórios do RT pendentes</div>
        </div>
      </section>

      <div className="segmented mb-4" role="tablist" aria-label="Área do sistema">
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
      <div className="flex flex-wrap gap-2.5 items-center mb-4">
        <div className="segmented max-[640px]:flex-[1_1_100%] max-[640px]:[&>button]:flex-1 max-[640px]:[&>button]:px-1.5" role="tablist" aria-label="Filtrar por cliente">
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
        <label className="flex-[1_1_220px] max-[640px]:flex-[1_1_100%] max-[640px]:order-2">
          <input
            className="w-full border border-line rounded-full px-4 py-[11px] bg-white text-base min-h-[46px] focus:outline-2 focus:outline-offset-1 focus:outline-brand-2"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, endereço ou rota…"
            aria-label="Buscar unidade"
          />
        </label>
        <a
          className="btn btn-whatsapp max-[640px]:flex-[1_1_calc(50%-5px)] max-[400px]:flex-[1_1_100%]"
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
        <button className="btn max-[640px]:flex-[1_1_calc(50%-5px)] max-[400px]:flex-[1_1_100%]" type="button" onClick={() => triggerPrint("board")}>
          Imprimir mapa/quadro
        </button>
        {user.isAdmin && (
          <>
            <a className="btn max-[640px]:flex-[1_1_calc(50%-5px)] max-[400px]:flex-[1_1_100%]" href="/api/export" download>
              Exportar dados (JSON)
            </a>
            <a className="btn max-[640px]:flex-[1_1_calc(50%-5px)] max-[400px]:flex-[1_1_100%]" href="/api/export?format=csv" download>
              Exportar unidades (CSV)
            </a>
          </>
        )}
        <button className="btn btn-primary max-[640px]:flex-[1_1_calc(50%-5px)] max-[400px]:flex-[1_1_100%]" type="button" onClick={() => setAdding(true)}>
          Nova unidade/cliente
        </button>
      </div>

      {groups.length === 0 ? (
        <div className="card text-muted text-center px-3 py-7">
          Nenhuma unidade encontrada com esse filtro/busca.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-4 items-start min-[1024px]:grid-cols-2">
        {groups.map(({ group, units: groupUnits }) => {
          const routeUrl = groupRouteUrl(group, groupUnits);
          const note = groupUnits[0]?.routeNote;
          return (
            <section className="card" key={group} aria-label={`Rota ${group}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mb-1.5">
                <h2 className="m-0 text-[1.12rem] text-brand pl-2.5 border-l-4 border-alarm leading-[1.25] [overflow-wrap:anywhere] min-w-0">{group}</h2>
                <span className="badge badge-neutral">
                  {groupUnits[0].client === "rede-a" ? "Rede A" : "Rede B"}
                </span>
                {note && <span className="text-muted text-[0.88rem]">{note}</span>}
              </div>
              <div className="flex flex-wrap gap-2 mt-2.5 mb-3.5">
                <a className="btn btn-primary btn-small max-[640px]:flex-[1_1_auto]" href={routeUrl} target="_blank" rel="noreferrer">
                  Rota completa
                </a>
                <a
                  className="btn btn-whatsapp btn-small max-[640px]:flex-[1_1_auto]"
                  href={whatsappShareUrl(groupWhatsappMessage(group, groupUnits, today))}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp
                </a>
                <button className="btn btn-small max-[640px]:flex-[1_1_auto]" type="button" onClick={() => copyLink(routeUrl)}>
                  Copiar link
                </button>
              </div>
              <ul className="list-none m-0 p-0 grid gap-2.5">
                {groupUnits.map((unit) => {
                  const last = lastVisitDate(unit);
                  const due = nextDueDate(unit);
                  const open = openPendencies(unit).length;
                  const visited = visitedInMonth(unit, year, month);
                  const overdue = due !== null && due < today.toISOString().slice(0, 10);
                  return (
                    <li className="border border-line rounded-xl px-3.5 py-3 flex flex-wrap gap-x-3.5 gap-y-2 items-center bg-unit-bg max-[640px]:p-3" key={unit.id}>
                      <div className="flex-[1_1_260px] min-w-0 max-[640px]:flex-[1_1_100%]">
                        <div className="text-[1.02rem] font-bold [overflow-wrap:anywhere]">{unit.name}</div>
                        <div className="text-muted text-[0.9rem] [overflow-wrap:anywhere]">{fullAddress(unit)}</div>
                        <div className="flex flex-wrap gap-1.5 mt-1.5 items-center">
                          {visited ? (
                            <span className="badge badge-ok">✓ visitada neste mês</span>
                          ) : !last ? (
                            <span className="badge badge-warn">○ sem visita</span>
                          ) : overdue ? (
                            <span className="badge badge-danger">▲ vencida</span>
                          ) : (
                            <span className="badge badge-neutral">● em dia</span>
                          )}
                          {open > 0 && (
                            <span className="badge badge-danger">
                              ⚠ {open} pendência{open > 1 ? "s" : ""}
                            </span>
                          )}
                          {unit.serviceType && (
                            <span className="badge badge-neutral">{unit.serviceType}</span>
                          )}
                          {unit.heavy && (
                            <span className="badge badge-warn">
                              muitos dispositivos
                            </span>
                          )}
                          {unit.bestTime && (
                            <span className="badge badge-neutral">{unit.bestTime}</span>
                          )}
                          <span className="text-[0.86rem] text-muted">
                            {last ? `última: ${formatDate(last)}` : "última: —"}
                            {due ? ` · vence: ${formatDate(due)}` : ""}
                            {unit.frequencyMonths > 1
                              ? ` · a cada ${unit.frequencyMonths} meses`
                              : ""}
                          </span>
                        </div>
                      </div>
                      <a
                        className="btn btn-small max-[640px]:flex-[1_1_calc(50%-7px)]"
                        href={unitRouteUrl(unit)}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Rota até ${unit.name} no Maps`}
                      >
                        ➤ Rota
                      </a>
                      <button
                        className="btn btn-small max-[640px]:flex-[1_1_calc(50%-7px)]"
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
        <div className="fixed inset-0 z-40 grid items-end justify-items-center bg-[rgba(24,26,30,0.58)] min-[720px]:place-items-center min-[720px]:p-6" role="dialog" aria-modal="true" aria-label="Nova unidade">
          <div className="max-h-[92dvh] w-full max-w-[680px] overflow-y-auto rounded-t-[18px] bg-surface p-5 max-[640px]:px-3.5 max-[640px]:pt-4 max-[640px]:pb-[calc(16px+env(safe-area-inset-bottom))] min-[720px]:rounded-[18px]">
            <div className="mb-1.5 flex items-start gap-3">
              <h2 className="m-0 min-w-0 flex-1 text-[1.25rem] font-bold text-brand [overflow-wrap:anywhere]">Nova unidade/cliente</h2>
              <button className="btn btn-small" type="button" onClick={() => setAdding(false)}>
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
        title="Jumper Elétrica — Mapa de rotas e controle de visitas"
        responsible="Líder de Operações Técnicas: Misael Rocha"
        sede={{ label: "Sede", address: SEDE, lat: SEDE_COORDS.lat, lng: SEDE_COORDS.lng }}
        clientLabel={(unit) => (unit.client === "rede-a" ? "Rede A" : "Rede B")}
      />

      {toast && (
        <div className="fixed left-1/2 bottom-[22px] -translate-x-1/2 bg-brand border-b-[3px] border-alarm text-white rounded-full px-5 py-[11px] font-semibold z-[60] shadow-card max-w-[calc(100vw-32px)] text-center" role="status">
          {toast}
        </div>
      )}
    </main>
  );
}
