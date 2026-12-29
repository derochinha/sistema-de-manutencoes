"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/components/api";
import { AuthForm, ConfigScreen } from "@/components/AuthScreens";
import { UnitDetail } from "@/components/UnitDetail";
import { EMPTY_UNIT_FORM, UnitForm, type UnitFormValues } from "@/components/UnitForm";
import { UsersPanel } from "@/components/UsersPanel";
import { PrintBoard } from "@/components/PrintBoard";
import { UnitsMap } from "@/components/UnitsMap";
import { generatePrintMapImage, groupOrder } from "@/lib/map";
import { triggerPrint } from "@/components/print";
import { Agenda } from "@/components/Agenda";
import { Nonconformities } from "@/components/Nonconformities";
import { daysBetween, ncAgeDays, ncIsOpen } from "@/lib/nc";
import { BrandMark } from "@/components/BrandMark";
import {
  allRoutesWhatsappMessage,
  formatDate,
  fullAddress,
  groupRouteUrl,
  groupWhatsappMessage,
  isDue,
  lastVisitDate,
  MONTH_NAMES,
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
type View = "painel" | "agenda" | "unidades" | "ncs" | "pendencias";

const MONTHS = MONTH_NAMES;

const VIEW_LABEL: Record<View, string> = {
  painel: "Painel",
  agenda: "Agenda mensal",
  unidades: "Unidades e rotas",
  ncs: "Não conformidades",
  pendencias: "Pendências",
};

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/* Ícones de linha no padrão do sistema interno da Jumper (JP Gestão
   de Negócios): traço fino, currentColor, sem preenchimento. */
function Icon({ d, size = 19 }: { d: string | string[]; size?: number }) {
  const paths = Array.isArray(d) ? d : [d];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="flex-none"
    >
      {paths.map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}

const ICONS = {
  home: ["m3 10.5 9-7.5 9 7.5", "M5 9.5V21h14V9.5", "M9.5 21v-6h5v6"],
  calendar: ["M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z", "M4 10h16", "M8 3v4", "M16 3v4"],
  route: ["M12 21s-6.5-5.3-6.5-10.4A6.5 6.5 0 0 1 12 4a6.5 6.5 0 0 1 6.5 6.6C18.5 15.7 12 21 12 21Z", "M12 13.2a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8Z"],
  alert: ["M12 4 2.8 20h18.4L12 4Z", "M12 10v4.5", "M12 17.4h.01"],
  users: ["M16 20v-1.6a4 4 0 0 0-4-4H6.5a4 4 0 0 0-4 4V20", "M9.2 11a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2Z", "M21.5 20v-1.6a4 4 0 0 0-2.8-3.8", "M15.4 3.9a3.6 3.6 0 0 1 0 6.7"],
  download: ["M12 4v11", "m6.5 10.5 5.5 5.5 5.5-5.5", "M4 20h16"],
  search: ["M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z", "m20.5 20.5-4.8-4.8"],
  clock: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M12 7v5l3.2 2"],
  logout: ["M9 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3", "m16 17 5-5-5-5", "M21 12H9"],
  plus: ["M12 5v14", "M5 12h14"],
  check: ["m4.5 12.5 5 5 10-11"],
  wrench: ["M14.7 6.3a4.2 4.2 0 0 0-5.6 5L3 17.4V21h3.6l6.1-6.1a4.2 4.2 0 0 0 5-5.6l-2.9 2.9-2.4-.6-.6-2.4 2.9-2.9Z"],
  file: ["M7 3h7l4 4v14H7z", "M14 3v4h4", "M10 13h5", "M10 17h5"],
  bell: ["M18 9a6 6 0 1 0-12 0c0 6-2.5 7-2.5 7h17S18 15 18 9Z", "M10 20a2.2 2.2 0 0 0 4 0"],
};

/** Relógio da topbar no padrão JP: hora atual e data, BH-MG. */
function TopClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  if (!now) return null;
  const tz = "America/Sao_Paulo";
  const time = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZone: tz,
  }).format(now);
  const date = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric", timeZone: tz,
  }).format(now);
  return (
    <span className="hidden items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-[0.86rem] text-muted md:inline-flex">
      <Icon d={ICONS.clock} size={16} />
      <strong className="font-semibold text-ink tabular-nums">{time}</strong>
      <span className="tabular-nums">{date} · BH-MG</span>
    </span>
  );
}

function greetingFor(date: Date): string {
  const hour = Number(
    new Intl.DateTimeFormat("pt-BR", {
      hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo",
    }).format(date),
  );
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

export default function HomePage() {
  const [status, setStatus] = useState<(AuthStatus & { message?: string }) | null>(null);
  const [state, setState] = useState<AppState | null>(null);
  const [filter, setFilter] = useState<Filter>("todos");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<View>("painel");
  const [ncFocusUnitId, setNcFocusUnitId] = useState<number | null>(null);
  const [showUsers, setShowUsers] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [printMapUrl, setPrintMapUrl] = useState<string | null>(null);
  const [preparingPrint, setPreparingPrint] = useState(false);
  const printMapSignature = useRef<string>("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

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

  // Ctrl+K (ou Cmd+K) foca a busca da topbar, como no JP.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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

  /**
   * Imprimir mapa/quadro: gera antes a imagem do mapa com ruas
   * (tiles OpenStreetMap) e só então abre a impressão. Se os tiles
   * falharem (sem internet), imprime com o mapa esquemático.
   */
  async function handlePrintBoard() {
    if (preparingPrint) return;
    const order = groupOrder(units);
    const located = units
      .filter((u) => u.lat !== null && u.lng !== null)
      .map((unit) => ({ unit, groupIndex: order.get(unit.routeGroup) ?? 0 }));
    const signature = located
      .map(({ unit }) => `${unit.id}:${unit.lat},${unit.lng}:${unit.name}`)
      .join("|");
    if (printMapUrl && printMapSignature.current === signature) {
      triggerPrint("board");
      return;
    }
    setPreparingPrint(true);
    try {
      const url = await generatePrintMapImage(located, {
        lat: SEDE_COORDS.lat,
        lng: SEDE_COORDS.lng,
        label: "Sede",
      });
      printMapSignature.current = signature;
      setPrintMapUrl(url);
      // Espera a imagem entrar no DOM antes de abrir a prévia.
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 60)));
    } catch {
      setPrintMapUrl(null);
      notify("Não consegui baixar o mapa com ruas; imprimindo o esquemático.");
    } finally {
      setPreparingPrint(false);
    }
    triggerPrint("board");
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
      <main className="min-h-dvh grid place-items-center px-4 py-5">
        <p className="text-muted" role="status">Carregando…</p>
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
      <main className="min-h-dvh grid place-items-center px-4 py-5">
        <div className="w-full max-w-[420px] rounded-card border border-line bg-surface px-6 py-7 shadow-card">
          <h1 className="m-0 mb-1.5 flex items-center gap-2.5 text-[1.3rem] font-bold text-ink">
            <BrandMark size={28} /> Sistema de Manutenções
          </h1>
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
            <div role="status" aria-label="Carregando as manutenções">
              <div className="grid animate-pulse gap-2.5" aria-hidden="true">
                <div className="h-4 w-3/4 rounded bg-segmented-bg" />
                <div className="h-4 w-1/2 rounded bg-segmented-bg" />
                <div className="h-4 w-2/3 rounded bg-segmented-bg" />
              </div>
              <p className="text-muted m-0 mt-3">Carregando as manutenções…</p>
            </div>
          )}
        </div>
      </main>
    );
  }

  const user = state.user;
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const todayIso = today.toISOString().slice(0, 10);
  const visitedCount = units.filter((unit) => visitedInMonth(unit, year, month)).length;
  const dueUnits = units.filter((unit) => isDue(unit, today));
  const dueCount = dueUnits.length;
  const overdueCount = units.filter((unit) => {
    const due = nextDueDate(unit);
    return due !== null && due < todayIso && !visitedInMonth(unit, year, month);
  }).length;
  const openPendencyList = units.flatMap((unit) =>
    openPendencies(unit).map((pendency) => ({ unit, pendency })),
  );
  const pendencyUnitCount = units.filter((unit) => openPendencies(unit).length > 0).length;
  const rtPending = units.flatMap((unit) =>
    unit.visits
      .filter((visit) => visit.rtReportStatus === "pendente")
      .map((visit) => ({ unit, visit })),
  );
  const rtOverdueCount = rtPending.filter(
    ({ visit }) => visit.rtReportDue !== null && visit.rtReportDue < todayIso,
  ).length;
  const allNcs = state.nonconformities ?? [];
  const openNcs = allNcs.filter(ncIsOpen);
  const restrictiveOpenNcs = openNcs.filter(
    (nc) => nc.classification === "restritiva",
  );
  const oldRestrictiveNcs = restrictiveOpenNcs.filter(
    (nc) => ncAgeDays(nc, todayIso) > 30,
  );
  const rtDueSoon = rtPending.filter(
    ({ visit }) =>
      visit.rtReportDue !== null &&
      daysBetween(todayIso, visit.rtReportDue) <= 7,
  );
  const rtUrgentCount = rtDueSoon.length;
  const bellCount =
    openPendencyList.length + rtUrgentCount + oldRestrictiveNcs.length;
  const attentionUnitIds = new Set<number>([
    ...dueUnits.map((unit) => unit.id),
    ...openPendencyList.map(({ unit }) => unit.id),
    ...rtPending.map(({ unit }) => unit.id),
    ...restrictiveOpenNcs.map((nc) => nc.unitId),
  ]);
  const attentionCount = attentionUnitIds.size;
  const progress = units.length ? Math.round((visitedCount / units.length) * 100) : 0;
  const selected = units.find((unit) => unit.id === selectedId) ?? null;
  const firstName = user.name.trim().split(/\s+/)[0] ?? user.name;
  const dateLine = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo",
  }).format(today);
  const dateLineCap = dateLine.charAt(0).toUpperCase() + dateLine.slice(1);

  async function addUnit(values: UnitFormValues) {
    await api("/api/units", { method: "POST", body: values });
    setAdding(false);
    await refresh("Unidade/cliente adicionado.");
  }

  function goTo(next: View) {
    setView(next);
    window.scrollTo({ top: 0 });
  }

  const navItems: { view: View; label: string; icon: string[]; badge?: number }[] = [
    { view: "painel", label: "Início", icon: ICONS.home },
    { view: "agenda", label: "Agenda mensal", icon: ICONS.calendar },
    { view: "unidades", label: "Unidades e rotas", icon: ICONS.route },
    {
      view: "ncs",
      label: "Não conformidades",
      icon: ICONS.file,
      badge: restrictiveOpenNcs.length || undefined,
    },
    {
      view: "pendencias",
      label: "Pendências",
      icon: ICONS.alert,
      badge: openPendencyList.length + rtPending.length || undefined,
    },
  ];

  const indicators: {
    title: string;
    icon: string[];
    value: string;
    caption: string;
    attention: boolean;
    footer?: string;
    target: View;
  }[] = [
    {
      title: "Manutenções do mês",
      icon: ICONS.wrench,
      value: `${visitedCount}/${units.length}`,
      caption: `visitadas em ${MONTHS[today.getMonth()]}`,
      attention: dueCount > 0,
      footer: `${progress}% do mês concluído`,
      target: "agenda",
    },
    {
      title: "Faltam visitar",
      icon: ICONS.route,
      value: String(dueCount),
      caption: "vencidas ou vencem neste mês",
      attention: dueCount > 0,
      footer: overdueCount > 0 ? `▲ ${overdueCount} já vencida${overdueCount > 1 ? "s" : ""}` : undefined,
      target: "unidades",
    },
    {
      title: "Pendências abertas",
      icon: ICONS.alert,
      value: String(openPendencyList.length),
      caption: `em ${pendencyUnitCount} unidade${pendencyUnitCount === 1 ? "" : "s"}`,
      attention: openPendencyList.length > 0,
      target: "pendencias",
    },
    {
      title: "Relatórios do RT",
      icon: ICONS.file,
      value: String(rtPending.length),
      caption: "pendentes de envio",
      attention: rtPending.length > 0,
      footer:
        rtOverdueCount > 0
          ? `▲ ${rtOverdueCount} com prazo vencido`
          : rtUrgentCount > 0
            ? `⚠ ${rtUrgentCount} vencendo em até 7 dias`
            : undefined,
      target: "pendencias",
    },
    {
      title: "NCs restritivas abertas",
      icon: ICONS.alert,
      value: String(restrictiveOpenNcs.length),
      caption: `de ${openNcs.length} NCs em aberto`,
      attention: restrictiveOpenNcs.length > 0,
      footer:
        oldRestrictiveNcs.length > 0
          ? `▲ ${oldRestrictiveNcs.length} há mais de 30 dias`
          : undefined,
      target: "ncs",
    },
  ];

  const attentionRows = units
    .filter((unit) => attentionUnitIds.has(unit.id))
    .map((unit) => {
      const reasons: string[] = [];
      const due = nextDueDate(unit);
      if (dueUnits.some((u) => u.id === unit.id)) {
        reasons.push(
          due && due < todayIso
            ? `▲ vencida desde ${formatDate(due)}`
            : `○ vence ${due ? formatDate(due) : "neste mês"}`,
        );
      }
      const open = openPendencies(unit).length;
      if (open > 0) reasons.push(`⚠ ${open} pendência${open > 1 ? "s" : ""} aberta${open > 1 ? "s" : ""}`);
      const rt = unit.visits.filter((v) => v.rtReportStatus === "pendente").length;
      if (rt > 0) reasons.push(`relatório do RT pendente`);
      const restrictive = restrictiveOpenNcs.filter(
        (nc) => nc.unitId === unit.id,
      ).length;
      if (restrictive > 0)
        reasons.push(
          `▲ ${restrictive} NC restritiva${restrictive > 1 ? "s" : ""} aberta${restrictive > 1 ? "s" : ""}`,
        );
      return { unit, reasons };
    })
    .slice(0, 6);

  return (
    <main className="shell min-h-dvh">
      {/* Sidebar escura (desktop), padrão JP Gestão de Negócios */}
      <aside className="app-chrome fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col bg-sidebar text-white lg:flex">
        <div className="flex items-center gap-3 px-4 pt-4 pb-5">
          <span className="grid h-10 w-10 flex-none place-items-center rounded-lg bg-white">
            <BrandMark size={24} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[0.98rem] leading-tight font-bold">
              Jumper Elétrica
            </span>
            <span className="block truncate text-[0.78rem] text-sidebar-muted">
              Sistema de Manutenções
            </span>
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3" aria-label="Navegação principal">
          <p className="px-3 pt-1 pb-2 text-[0.7rem] font-bold tracking-[0.12em] text-sidebar-muted/70 uppercase">
            Operação
          </p>
          <ul className="m-0 grid list-none gap-1 p-0">
            {navItems.map((item) => (
              <li key={item.view}>
                <button
                  type="button"
                  className={`nav-item ${view === item.view ? "active" : ""}`}
                  aria-current={view === item.view ? "page" : undefined}
                  onClick={() => goTo(item.view)}
                >
                  <Icon d={item.icon} />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="rounded-full bg-warn-bg px-2 py-0.5 text-[0.72rem] font-bold text-warn tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>

          {user.isAdmin && (
            <>
              <p className="px-3 pt-6 pb-2 text-[0.7rem] font-bold tracking-[0.12em] text-sidebar-muted/70 uppercase">
                Administração
              </p>
              <ul className="m-0 grid list-none gap-1 p-0">
                <li>
                  <button type="button" className="nav-item" onClick={() => setShowUsers(true)}>
                    <Icon d={ICONS.users} />
                    <span className="min-w-0 flex-1 truncate">Usuários</span>
                  </button>
                </li>
                <li>
                  <a className="nav-item" href="/api/export" download>
                    <Icon d={ICONS.download} />
                    <span className="min-w-0 flex-1 truncate">Exportar dados (JSON)</span>
                  </a>
                </li>
                <li>
                  <a className="nav-item" href="/api/export?format=csv" download>
                    <Icon d={ICONS.download} />
                    <span className="min-w-0 flex-1 truncate">Exportar unidades (CSV)</span>
                  </a>
                </li>
              </ul>
            </>
          )}
        </nav>

        <div className="flex items-center gap-3 border-t border-white/10 px-4 py-3.5">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-[#2a333d] text-[0.9rem] font-bold" aria-hidden="true">
            {firstName.charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[0.9rem] leading-tight font-semibold">{user.name}</span>
            <span className="block truncate text-[0.76rem] text-sidebar-muted">
              {user.isAdmin ? "Administrador" : "Usuário"}
            </span>
          </span>
          <button
            type="button"
            className="grid h-11 w-11 flex-none cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-sidebar-muted transition-colors hover:bg-white/5 hover:text-white"
            onClick={logout}
            aria-label="Sair"
            title="Sair"
          >
            <Icon d={ICONS.logout} />
          </button>
        </div>
      </aside>

      <div className="lg:pl-[248px]">
        {/* Topbar clara: breadcrumb, busca Ctrl+K, relógio BH-MG */}
        <header className="app-chrome sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-[1240px] items-center gap-3 px-4 py-2.5 sm:px-6">
            <span className="flex items-center gap-2 lg:hidden">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-sidebar">
                <BrandMark size={20} />
              </span>
              <span className="hidden min-[480px]:block">
                <span className="block text-[0.9rem] leading-tight font-bold">Jumper Elétrica</span>
                <span className="block text-[0.72rem] leading-tight text-muted">Manutenções</span>
              </span>
            </span>
            <nav className="hidden items-center gap-1.5 text-[0.92rem] whitespace-nowrap md:flex" aria-label="Você está em">
              <button
                type="button"
                className="min-h-[44px] cursor-pointer border-0 bg-transparent px-1 font-medium text-muted hover:text-ink"
                onClick={() => goTo("painel")}
              >
                Início
              </button>
              <span className="text-muted/60" aria-hidden="true">/</span>
              <span className="font-semibold text-ink" aria-current="page">{VIEW_LABEL[view]}</span>
            </nav>

            <label className="relative mx-auto w-full max-w-[420px] flex-1">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">
                <Icon d={ICONS.search} size={17} />
              </span>
              <input
                ref={searchRef}
                className="min-h-[44px] w-full rounded-lg border border-line bg-[#f7f9fb] pr-16 pl-9 text-base text-ink placeholder:text-muted focus:border-alarm focus:bg-white focus:outline-2 focus:outline-offset-1 focus:outline-alarm/40"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (e.target.value.trim()) setView("unidades");
                }}
                placeholder="Buscar unidade"
                aria-label="Buscar unidade"
              />
              <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded border border-line bg-white px-1.5 py-0.5 font-sans text-[0.7rem] font-semibold text-muted sm:block">
                Ctrl K
              </kbd>
            </label>

            <TopClock />
            <button
              type="button"
              className="relative grid h-11 w-11 flex-none cursor-pointer place-items-center rounded-lg border border-line bg-surface text-muted transition-colors hover:text-ink"
              onClick={() => goTo("pendencias")}
              aria-label={`Pendências, prazos de relatório e NCs restritivas antigas em atenção: ${bellCount}`}
              title="Pendências"
            >
              <Icon d={ICONS.bell} />
              {bellCount > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-alarm ring-2 ring-white" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              className="grid h-11 w-11 flex-none cursor-pointer place-items-center rounded-lg border border-line bg-surface text-muted transition-colors hover:text-ink lg:hidden"
              onClick={logout}
              aria-label="Sair"
              title="Sair"
            >
              <Icon d={ICONS.logout} />
            </button>
          </div>
        </header>

        <div className="app-content mx-auto max-w-[1240px] px-4 pt-6 pb-28 sm:px-6 lg:pb-12">
          {view === "painel" && (
            <>
              <div className="mb-6 flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h1 className="m-0 text-[clamp(1.55rem,4.5vw,1.9rem)] leading-tight font-bold tracking-tight text-ink">
                    {greetingFor(today)}, {firstName}.
                  </h1>
                  <p className="m-0 mt-1 text-[0.95rem] text-muted">
                    {dateLineCap}.{" "}
                    {attentionCount > 0
                      ? `${attentionCount} ${attentionCount === 1 ? "unidade" : "unidades"} em atenção.`
                      : "Tudo em dia por aqui."}
                  </p>
                </div>
                <button className="btn" type="button" onClick={() => setAdding(true)}>
                  <Icon d={ICONS.plus} size={17} /> Nova unidade
                </button>
              </div>

              <section
                className="mb-5 grid gap-4 min-[640px]:grid-cols-2 min-[1100px]:grid-cols-3 min-[1400px]:grid-cols-5"
                aria-label="Indicadores do mês"
              >
                {indicators.map((card) => (
                  <article
                    key={card.title}
                    className="flex cursor-pointer flex-col rounded-card border border-line bg-surface shadow-card transition-colors hover:border-[#c9d3dc]"
                    role="button"
                    tabIndex={0}
                    aria-label={`${card.title}: ${card.value}. Abrir ${VIEW_LABEL[card.target]}`}
                    onClick={() => goTo(card.target)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        goTo(card.target);
                      }
                    }}
                  >
                    <div className="flex items-center gap-2 px-5 pt-4">
                      <span className="text-muted">
                        <Icon d={card.icon} size={18} />
                      </span>
                      <h2 className="m-0 min-w-0 flex-1 truncate text-[0.94rem] font-semibold text-ink">
                        {card.title}
                      </h2>
                      <span
                        className={`inline-flex flex-none items-center gap-1.5 text-[0.8rem] font-semibold ${
                          card.attention ? "text-warn" : "text-ok"
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${card.attention ? "bg-[#e8a13a]" : "bg-ok"}`}
                          aria-hidden="true"
                        />
                        {card.attention ? "Atenção" : "Normal"}
                      </span>
                    </div>
                    <div className="px-5 pt-2 pb-4">
                      <div className="text-[2rem] leading-none font-bold tabular-nums text-ink">
                        {card.value}
                      </div>
                      <div className="mt-1.5 text-[0.88rem] text-muted">{card.caption}</div>
                    </div>
                    {card.footer && (
                      <div className="mt-auto flex items-center gap-2 border-t border-line px-5 py-2.5 text-[0.86rem] font-medium text-ink">
                        <span className="h-2 w-2 flex-none rounded-full bg-[#e8a13a]" aria-hidden="true" />
                        {card.footer}
                      </div>
                    )}
                  </article>
                ))}
              </section>

              <div className="grid items-start gap-4 min-[1100px]:grid-cols-3">
                <section className="card mb-0 min-[1100px]:col-span-2" aria-label="Unidades em atenção">
                  <div className="mb-1 flex items-center gap-3">
                    <h2 className="m-0 min-w-0 flex-1 text-[1.05rem] font-bold text-ink">
                      Em atenção{" "}
                      <span className="text-[0.88rem] font-medium text-muted">
                        {attentionCount} {attentionCount === 1 ? "unidade" : "unidades"}
                      </span>
                    </h2>
                    <button
                      type="button"
                      className="min-h-[44px] flex-none cursor-pointer border-0 bg-transparent px-1 text-[0.92rem] font-semibold text-alarm hover:underline"
                      onClick={() => goTo("pendencias")}
                    >
                      Abrir todas ↗
                    </button>
                  </div>
                  {attentionRows.length === 0 ? (
                    <p className="m-0 flex items-center gap-2 border-t border-line pt-4 pb-1 text-[0.95rem] text-muted">
                      <span className="text-ok">
                        <Icon d={ICONS.check} size={18} />
                      </span>
                      Nenhuma manutenção em atenção. Tudo em dia.
                    </p>
                  ) : (
                    <ul className="m-0 list-none p-0">
                      {attentionRows.map(({ unit, reasons }) => (
                        <li
                          key={unit.id}
                          className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line py-3"
                        >
                          <span className="text-warn" aria-hidden="true">
                            <Icon d={ICONS.alert} size={18} />
                          </span>
                          <span className="min-w-0 flex-[1_1_220px]">
                            <span className="block truncate font-semibold text-ink">{unit.name}</span>
                            <span className="block text-[0.86rem] text-muted [overflow-wrap:anywhere]">
                              {unit.routeGroup} · {reasons.join(" · ")}
                            </span>
                          </span>
                          <button
                            type="button"
                            className="btn btn-small"
                            onClick={() => setSelectedId(unit.id)}
                          >
                            Abrir
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="card mb-0" aria-label="Resumo do mês">
                  <h2 className="m-0 mb-3 text-[1.05rem] font-bold text-ink">
                    {MONTHS[today.getMonth()].charAt(0).toUpperCase() + MONTHS[today.getMonth()].slice(1)} de {year}
                  </h2>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-segmented-bg"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={units.length}
                    aria-valuenow={visitedCount}
                    aria-label="Progresso do mês"
                  >
                    <div
                      className="h-full rounded-full bg-alarm transition-[width] duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="m-0 mt-2 text-[0.9rem] text-muted">
                    {visitedCount} de {units.length} manutenções visitadas ({progress}%).
                  </p>
                  <p className="m-0 mt-3 border-t border-line pt-3 text-[0.9rem] leading-relaxed text-muted">
                    Gestão de manutenções · Rede A e Rede B · sede na Rua Exemplo,
                    100. A execução é registrada no Produttivo; aqui é
                    planejamento e controle.
                  </p>
                  <div className="mt-4 grid gap-2">
                    <button type="button" className="btn btn-primary w-full" onClick={() => goTo("agenda")}>
                      <Icon d={ICONS.calendar} size={17} /> Agenda mensal
                    </button>
                    <button
                      type="button"
                      className="btn w-full"
                      onClick={handlePrintBoard}
                      disabled={preparingPrint}
                    >
                      {preparingPrint ? "Preparando mapa…" : "Imprimir mapa/quadro"}
                    </button>
                  </div>
                </section>
              </div>
            </>
          )}

          {view === "agenda" && (
            <>
              <div className="mb-5">
                <h1 className="m-0 text-[clamp(1.4rem,4vw,1.7rem)] leading-tight font-bold tracking-tight text-ink">
                  Agenda mensal
                </h1>
                <p className="m-0 mt-1 text-[0.95rem] text-muted">
                  Entre a primeira e a segunda semana do mês, cerca de 4
                  unidades por dia, em horário comercial. Edição manual livre.
                </p>
              </div>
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
            </>
          )}

          {view === "unidades" && (
            <>
              <div className="mb-4 flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h1 className="m-0 text-[clamp(1.4rem,4vw,1.7rem)] leading-tight font-bold tracking-tight text-ink">
                    Unidades e rotas
                  </h1>
                  <p className="m-0 mt-1 text-[0.95rem] text-muted">
                    {units.length} manutenções · {visitedCount} visitadas em{" "}
                    {MONTHS[today.getMonth()]} de {year}
                    {search.trim() && (
                      <>
                        {" "}· busca por “{search.trim()}”{" "}
                        <button
                          type="button"
                          className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-alarm hover:underline"
                          onClick={() => setSearch("")}
                        >
                          limpar
                        </button>
                      </>
                    )}
                  </p>
                </div>
                <button className="btn" type="button" onClick={() => setAdding(true)}>
                  <Icon d={ICONS.plus} size={17} /> Nova unidade
                </button>
              </div>

              <div className="mb-5 flex flex-wrap items-end gap-x-4 gap-y-3">
                <div className="tabs" role="tablist" aria-label="Filtrar por cliente">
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
                <span className="flex-1" />
                <a
                  className="btn btn-whatsapp max-[640px]:flex-[1_1_calc(50%-6px)]"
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
                <button
                  className="btn max-[640px]:flex-[1_1_calc(50%-6px)]"
                  type="button"
                  onClick={handlePrintBoard}
                  disabled={preparingPrint}
                >
                  {preparingPrint ? "Preparando mapa…" : "Imprimir mapa/quadro"}
                </button>
                {user.isAdmin && (
                  <>
                    <a className="btn max-[640px]:flex-[1_1_calc(50%-6px)] lg:hidden" href="/api/export" download>
                      Exportar dados (JSON)
                    </a>
                    <a className="btn max-[640px]:flex-[1_1_calc(50%-6px)] lg:hidden" href="/api/export?format=csv" download>
                      Exportar unidades (CSV)
                    </a>
                    <button
                      className="btn max-[640px]:flex-[1_1_calc(50%-6px)] lg:hidden"
                      type="button"
                      onClick={() => setShowUsers(true)}
                    >
                      Usuários
                    </button>
                  </>
                )}
              </div>

              <UnitsMap
                units={visibleUnits}
                groupIndex={groupOrder(units)}
                sede={SEDE_COORDS}
                sedeLabel={`Sede · ${SEDE}`}
                today={today}
                onOpen={setSelectedId}
              />

              {groups.length === 0 ? (
                <div className="card text-center text-muted">
                  Nenhuma unidade encontrada com esse filtro/busca.
                </div>
              ) : (
                <div className="grid grid-cols-1 items-start gap-x-4 min-[1100px]:grid-cols-2">
                  {groups.map(({ group, units: groupUnits }) => {
                    const routeUrl = groupRouteUrl(group, groupUnits);
                    const note = groupUnits[0]?.routeNote;
                    return (
                      <section className="card" key={group} aria-label={`Rota ${group}`}>
                        <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-2">
                          <h2 className="m-0 min-w-0 text-[1.05rem] font-bold text-ink [overflow-wrap:anywhere]">
                            {group}
                          </h2>
                          <span className="badge badge-neutral">
                            {groupUnits[0].client === "rede-a" ? "Rede A" : "Rede B"}
                          </span>
                          {note && <span className="text-[0.88rem] text-muted">{note}</span>}
                        </div>
                        <div className="mt-3 mb-4 flex flex-wrap gap-2">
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
                        <ul className="m-0 grid list-none gap-2.5 p-0">
                          {groupUnits.map((unit) => {
                            const last = lastVisitDate(unit);
                            const due = nextDueDate(unit);
                            const open = openPendencies(unit).length;
                            const visited = visitedInMonth(unit, year, month);
                            const overdue = due !== null && due < todayIso;
                            return (
                              <li
                                className="flex flex-wrap items-center gap-x-3.5 gap-y-2 rounded-lg border border-line bg-unit-bg px-3.5 py-3 max-[640px]:p-3"
                                key={unit.id}
                              >
                                <div className="min-w-0 flex-[1_1_260px] max-[640px]:flex-[1_1_100%]">
                                  <div className="text-[1rem] font-semibold text-ink [overflow-wrap:anywhere]">{unit.name}</div>
                                  <div className="text-[0.9rem] text-muted [overflow-wrap:anywhere]">{fullAddress(unit)}</div>
                                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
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
                                      <span className="badge badge-warn">muitos dispositivos</span>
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

          {view === "ncs" && (
            <Nonconformities
              units={units}
              ncs={allNcs}
              reports={state.reports ?? []}
              proposals={state.proposals ?? []}
              todayIso={todayIso}
              authorDefault={user.name}
              focusUnitId={ncFocusUnitId}
              clientLabel={(unit) =>
                unit.client === "rede-a" ? "Rede A" : "Rede B"
              }
              clientKindLabel={(client) =>
                client === "rede-a" ? "Rede A" : "Rede B"
              }
              notify={notify}
              refresh={refresh}
              onOpenUnit={(unitId) => setSelectedId(unitId)}
            />
          )}


          {view === "pendencias" && (
            <>
              <div className="mb-5">
                <h1 className="m-0 text-[clamp(1.4rem,4vw,1.7rem)] leading-tight font-bold tracking-tight text-ink">
                  Pendências
                </h1>
                <p className="m-0 mt-1 text-[0.95rem] text-muted">
                  {openPendencyList.length} pendência{openPendencyList.length === 1 ? "" : "s"} aberta
                  {openPendencyList.length === 1 ? "" : "s"}, {rtPending.length} relatório
                  {rtPending.length === 1 ? "" : "s"} do RT pendente{rtPending.length === 1 ? "" : "s"}
                  {rtUrgentCount > 0 &&
                    ` (${rtUrgentCount} vencendo em até 7 dias ou vencido${rtUrgentCount > 1 ? "s" : ""})`}
                  {oldRestrictiveNcs.length > 0 &&
                    ` e ${oldRestrictiveNcs.length} NC${oldRestrictiveNcs.length > 1 ? "s" : ""} restritiva${oldRestrictiveNcs.length > 1 ? "s" : ""} aberta${oldRestrictiveNcs.length > 1 ? "s" : ""} há mais de 30 dias`}
                  .
                </p>
              </div>

              <section className="card" aria-label="Pendências abertas">
                <h2 className="m-0 mb-1 text-[1.05rem] font-bold text-ink">
                  Pendências abertas{" "}
                  <span className="text-[0.88rem] font-medium text-muted">{openPendencyList.length}</span>
                </h2>
                {openPendencyList.length === 0 ? (
                  <p className="m-0 flex items-center gap-2 border-t border-line pt-4 pb-1 text-[0.95rem] text-muted">
                    <span className="text-ok">
                      <Icon d={ICONS.check} size={18} />
                    </span>
                    Nenhuma pendência aberta.
                  </p>
                ) : (
                  <ul className="m-0 list-none p-0">
                    {openPendencyList.map(({ unit, pendency }) => (
                      <li
                        key={pendency.id}
                        className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line py-3"
                      >
                        <span className="badge badge-danger">⚠ aberta</span>
                        <span className="min-w-0 flex-[1_1_240px]">
                          <span className="block font-semibold text-ink [overflow-wrap:anywhere]">
                            {pendency.description}
                          </span>
                          <span className="block text-[0.86rem] text-muted [overflow-wrap:anywhere]">
                            {unit.name} · {unit.routeGroup} · aberta em{" "}
                            {formatDate(pendency.createdAt.slice(0, 10))}
                          </span>
                        </span>
                        <button type="button" className="btn btn-small" onClick={() => setSelectedId(unit.id)}>
                          Abrir unidade
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="card" aria-label="Relatórios do RT pendentes">
                <h2 className="m-0 mb-1 text-[1.05rem] font-bold text-ink">
                  Relatórios do RT pendentes{" "}
                  <span className="text-[0.88rem] font-medium text-muted">{rtPending.length}</span>
                </h2>
                {rtPending.length === 0 ? (
                  <p className="m-0 flex items-center gap-2 border-t border-line pt-4 pb-1 text-[0.95rem] text-muted">
                    <span className="text-ok">
                      <Icon d={ICONS.check} size={18} />
                    </span>
                    Nenhum relatório do RT pendente.
                  </p>
                ) : (
                  <ul className="m-0 list-none p-0">
                    {[...rtPending]
                      .sort((a, b) =>
                        (a.visit.rtReportDue ?? "9999").localeCompare(
                          b.visit.rtReportDue ?? "9999",
                        ),
                      )
                      .map(({ unit, visit }) => {
                      const overdue = visit.rtReportDue !== null && visit.rtReportDue < todayIso;
                      const daysLeft = visit.rtReportDue
                        ? daysBetween(todayIso, visit.rtReportDue)
                        : null;
                      const dueSoon = daysLeft !== null && daysLeft <= 7;
                      return (
                        <li
                          key={visit.id}
                          className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line py-3"
                        >
                          <span className={`badge ${overdue ? "badge-danger" : dueSoon ? "badge-warn" : "badge-neutral"}`}>
                            {overdue
                              ? `▲ vencido há ${Math.abs(daysLeft ?? 0)} dia${Math.abs(daysLeft ?? 0) === 1 ? "" : "s"}`
                              : dueSoon
                                ? `⚠ vence em ${daysLeft} dia${daysLeft === 1 ? "" : "s"}`
                                : "○ pendente"}
                          </span>
                          <span className="min-w-0 flex-[1_1_240px]">
                            <span className="block font-semibold text-ink [overflow-wrap:anywhere]">
                              {unit.name}
                            </span>
                            <span className="block text-[0.86rem] text-muted [overflow-wrap:anywhere]">
                              visita em {formatDate(visit.visitDate)}
                              {visit.rtReportDue
                                ? ` · prazo do RT: ${formatDate(visit.rtReportDue)}`
                                : ""}
                            </span>
                          </span>
                          <button type="button" className="btn btn-small" onClick={() => setSelectedId(unit.id)}>
                            Abrir unidade
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="card" aria-label="NCs restritivas antigas">
                <div className="mb-1 flex items-center gap-3">
                  <h2 className="m-0 min-w-0 flex-1 text-[1.05rem] font-bold text-ink">
                    NCs restritivas abertas{" "}
                    <span className="text-[0.88rem] font-medium text-muted">
                      {restrictiveOpenNcs.length}
                    </span>
                  </h2>
                  <button
                    type="button"
                    className="min-h-[44px] flex-none cursor-pointer border-0 bg-transparent px-1 text-[0.92rem] font-semibold text-alarm hover:underline"
                    onClick={() => goTo("ncs")}
                  >
                    Abrir rastreio ↗
                  </button>
                </div>
                {restrictiveOpenNcs.length === 0 ? (
                  <p className="m-0 flex items-center gap-2 border-t border-line pt-4 pb-1 text-[0.95rem] text-muted">
                    <span className="text-ok">
                      <Icon d={ICONS.check} size={18} />
                    </span>
                    Nenhuma NC restritiva aberta.
                  </p>
                ) : (
                  <ul className="m-0 list-none p-0">
                    {[...restrictiveOpenNcs]
                      .sort(
                        (a, b) =>
                          ncAgeDays(b, todayIso) - ncAgeDays(a, todayIso),
                      )
                      .map((nc) => {
                        const unit = units.find((u) => u.id === nc.unitId);
                        const age = ncAgeDays(nc, todayIso);
                        return (
                          <li
                            key={nc.id}
                            className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line py-3"
                          >
                            <span
                              className={`badge ${age > 60 ? "badge-danger" : age > 30 ? "badge-warn" : "badge-neutral"}`}
                            >
                              {age > 30 ? "▲" : "○"} {age} dias
                            </span>
                            <span className="min-w-0 flex-[1_1_240px]">
                              <span className="block font-semibold text-ink [overflow-wrap:anywhere]">
                                {nc.code} — {nc.title}
                              </span>
                              <span className="block text-[0.86rem] text-muted [overflow-wrap:anywhere]">
                                {unit?.name} · identificada em{" "}
                                {formatDate(nc.identifiedDate)}
                                {nc.recurring
                                  ? " · mantida da vistoria anterior"
                                  : ""}
                              </span>
                            </span>
                            <button
                              type="button"
                              className="btn btn-small"
                              onClick={() => {
                                setNcFocusUnitId(nc.unitId);
                                goTo("ncs");
                              }}
                            >
                              Abrir NC
                            </button>
                          </li>
                        );
                      })}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>

        {/* Barra inferior (celular/tablet): navegação com uma mão */}
        <nav
          className="app-chrome fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/97 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
          aria-label="Navegação principal"
        >
          <ul className="m-0 grid list-none grid-cols-6 p-0">
            {navItems.map((item) => (
              <li key={item.view}>
                <button
                  type="button"
                  className={`relative flex min-h-[60px] w-full cursor-pointer flex-col items-center justify-center gap-1 border-0 bg-transparent px-1 py-2 text-[0.72rem] font-semibold ${
                    view === item.view ? "text-alarm" : "text-muted"
                  }`}
                  aria-current={view === item.view ? "page" : undefined}
                  onClick={() => goTo(item.view)}
                >
                  {view === item.view && (
                    <span className="absolute top-0 h-[3px] w-10 rounded-full bg-alarm" aria-hidden="true" />
                  )}
                  <span className="relative">
                    <Icon d={item.icon} size={21} />
                    {item.badge !== undefined && (
                      <span className="absolute -top-1.5 -right-3 rounded-full bg-alarm px-1.5 py-px text-[0.65rem] font-bold text-white tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </span>
                  {item.view === "painel"
                    ? "Início"
                    : item.view === "agenda"
                      ? "Agenda"
                      : item.view === "unidades"
                        ? "Unidades"
                        : item.view === "ncs"
                          ? "NCs"
                          : "Pendências"}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {selected && (
        <UnitDetail
          unit={selected}
          groups={allGroupNames}
          ncs={allNcs.filter((nc) => nc.unitId === selected.id)}
          onClose={() => setSelectedId(null)}
          onChanged={refresh}
          onOpenNcs={() => {
            setNcFocusUnitId(selected.id);
            setSelectedId(null);
            goTo("ncs");
          }}
        />
      )}

      {adding && (
        <div className="fixed inset-0 z-40 grid items-end justify-items-center bg-[rgba(16,21,27,0.58)] min-[720px]:place-items-center min-[720px]:p-6" role="dialog" aria-modal="true" aria-label="Nova unidade">
          <div className="max-h-[92dvh] w-full max-w-[680px] overflow-y-auto rounded-t-[14px] bg-surface p-5 max-[640px]:px-3.5 max-[640px]:pt-4 max-[640px]:pb-[calc(16px+env(safe-area-inset-bottom))] min-[720px]:rounded-[14px]">
            <div className="mb-1.5 flex items-start gap-3">
              <h2 className="m-0 min-w-0 flex-1 text-[1.2rem] font-bold text-ink [overflow-wrap:anywhere]">Nova unidade/cliente</h2>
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
        mapImageUrl={printMapUrl}
      />

      {toast && (
        <div className="app-chrome fixed bottom-[84px] left-1/2 z-[60] max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-lg bg-sidebar px-5 py-[11px] text-center font-semibold text-white shadow-card lg:bottom-[22px]" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </main>
  );
}
