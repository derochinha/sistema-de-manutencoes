"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "./api";
import { PrintPlan } from "./PrintPlan";
import { PrintAnnual } from "./PrintAnnual";
import { ANNUAL_KIND_LABEL, buildAnnualPlan } from "@/lib/annual";
import type { PrintSede } from "./PrintRouteMap";
import { triggerPrint } from "./print";
import { formatDate, MONTH_NAMES } from "@/lib/routes";
import {
  dayTeamSchedules,
  formatClock,
  scheduleLabel,
  WORK_HOURS,
  type PeriodSchedule,
  type TeamTask,
} from "@/lib/schedule";
import {
  estimatedServiceMinutes,
  groupTasks,
  minimumTechnicians,
  workdaysOfFirstTwoWeeks,
} from "@/lib/agenda";
import { buildCalendarEvents, googleCalendarUrl } from "@/lib/calendar";
import type { AgendaItem, AgendaPeriod, Unit } from "@/lib/types";

const MONTHS = MONTH_NAMES;
const WEEKDAYS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function monthKey(year: number, month: number): string {
  return `${year}-${pad(month)}`;
}

function shiftMonth(year: number, month: number, delta: number): [number, number] {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return [date.getUTCFullYear(), date.getUTCMonth() + 1];
}

function todayIsoOf(today: Date): string {
  return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
}

function weekdayLabel(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][dow];
}

const STATUS_LABEL: Record<AgendaItem["status"], string> = {
  planejada: "○ planejada",
  concluida: "✓ concluída",
  atrasada: "▲ atrasada",
};
const STATUS_CLASS: Record<AgendaItem["status"], string> = {
  planejada: "badge-neutral",
  concluida: "badge-ok",
  atrasada: "badge-danger",
};
const STATUS_SYMBOL: Record<AgendaItem["status"], string> = {
  planejada: "○",
  concluida: "✓",
  atrasada: "▲",
};
const STATUS_WORD: Record<AgendaItem["status"], string> = {
  planejada: "planejada",
  concluida: "concluída",
  atrasada: "atrasada",
};

/** Nome curto para a prévia no calendário: remove prefixos comuns,
 * mantém números. */
function shortUnitName(name: string): string {
  const cleaned = name.replace(/^Unidade\s+/i, "").trim();
  return cleaned || name;
}

/** Quantos nomes a prévia mostra por largura de tela (o restante vira
 * "+N"): 2 no celular estreito, 3 a partir de 480px, 4 a partir de
 * 640px e 5 no desktop. As classes escondem os chips excedentes e
 * cada faixa tem seu próprio "+N" com a conta certa. */
/* Prévia do calendário: no celular os nomes não cabem sem espremer,
   então a célula mostra só dia, contagem e pontos de status; os nomes
   aparecem a partir de 640px (2), 768px (3) e 1024px (5), com "+N"
   para o restante em cada faixa. */
const CHIP_VISIBILITY = [
  "hidden min-[640px]:flex",
  "hidden min-[640px]:flex",
  "hidden min-[768px]:flex",
  "hidden min-[1024px]:flex",
  "hidden min-[1024px]:flex",
];
const PREVIEW_EXTRA_TIERS: { shown: number; className: string }[] = [
  { shown: 2, className: "hidden min-[640px]:inline-flex min-[768px]:hidden" },
  { shown: 3, className: "hidden min-[768px]:inline-flex min-[1024px]:hidden" },
  { shown: 5, className: "hidden min-[1024px]:inline-flex" },
];
const CELL_BASE =
  "min-w-0 w-full rounded-xl min-h-[58px] p-1.5 flex flex-col items-stretch justify-start gap-1 text-left " +
  "min-[640px]:min-h-[118px] min-[640px]:p-1.5 " +
  "min-[768px]:min-h-[140px] min-[1024px]:min-h-[160px] min-[1024px]:p-2";

interface AgendaProps {
  units: Unit[];
  today: Date;
  notify: (message: string) => void;
  clientLabel: (unit: {
    client: Unit["client"];
    name?: string;
    linkedGroup?: string | null;
    linkedName?: string | null;
  }) => string;
  printTitle: string;
  printResponsible?: string;
  sedeAddress: string;
  /** Sede com coordenadas + mapa de rotas da impressão da agenda. */
  sede: PrintSede;
  printMapUrl: string | null;
  groupOrder: Map<string, number>;
  /** Gera (ou reaproveita) a imagem do mapa das unidades do mês. */
  onPreparePrintMap: (plannedUnits: Unit[]) => Promise<void>;
}

type Sheet =
  | { kind: "edit"; item: AgendaItem }
  | { kind: "add" }
  | { kind: "move-group"; routeGroup: string; date: string; period: AgendaPeriod }
  | null;

export function Agenda({ units, today, notify, clientLabel, printTitle, printResponsible, sedeAddress, sede, printMapUrl, groupOrder, onPreparePrintMap }: AgendaProps) {
  // No fim do mês, já abre no mês seguinte (planejamento).
  const initial = useMemo<[number, number]>(() => {
    const y = today.getFullYear();
    const m = today.getMonth() + 1;
    return today.getDate() >= 25 ? shiftMonth(y, m, 1) : [y, m];
  }, [today]);
  const [[year, month], setYearMonth] = useState(initial);
  const [items, setItems] = useState<AgendaItem[] | null>(null);
  const [available, setAvailable] = useState(2);
  // Técnicos disponíveis por dia (editável dia a dia; sem registro
  // no dia, vale o padrão do mês em `available`).
  const [dayTechs, setDayTechs] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [busy, setBusy] = useState(false);
  // Confirmação ao regenerar com ajustes manuais no mês: manter ou
  // descartar (o servidor também exige a escolha — 409 sem modo).
  const [confirmGenerate, setConfirmGenerate] = useState(false);
  // No celular a lista por dia é a vista padrão (calendário de 7
  // colunas fica apertado); o calendário continua a um toque.
  const [mobileView, setMobileView] = useState<"lista" | "calendario">("lista");
  // Vista mensal × anual (2026-12-30: chefia pediu o planejamento
  // anual do cliente de portas corta-fogo).
  const [viewMode, setViewMode] = useState<"mensal" | "anual">("mensal");
  // Filtro em tempo real (cliente + unidade + busca), combinável:
  // calendário, lista, contagens, horários e impressão refletem só
  // o filtro, sem recarregar nem regenerar o planejamento.
  const [filterClient, setFilterClient] = useState("");
  const [filterUnitId, setFilterUnitId] = useState(0);
  const [filterSearch, setFilterSearch] = useState("");
  const [annualItems, setAnnualItems] = useState<AgendaItem[] | null>(null);
  const [annualError, setAnnualError] = useState<string | null>(null);

  // Formulário do sheet
  const [formUnitId, setFormUnitId] = useState<number>(units[0]?.id ?? 0);
  const [formDate, setFormDate] = useState("");
  const [formPeriod, setFormPeriod] = useState<AgendaPeriod>("manha");
  const [formNotes, setFormNotes] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<{
        items: AgendaItem[];
        availableCollaborators: number;
        dayCapacities?: Record<string, number>;
      }>(`/api/agenda?month=${monthKey(year, month)}`);
      setItems(data.items);
      setAvailable(data.availableCollaborators);
      setDayTechs(data.dayCapacities ?? {});
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado.");
    }
  }, [year, month]);

  useEffect(() => {
    setItems(null);
    setSelectedDay(null);
    void load();
  }, [load]);

  const clientOptions = useMemo(() => {
    const labels = [...new Set(units.map((unit) => clientLabel(unit)))];
    return labels.sort((a, b) =>
      a === "Rede A" ? -1 : b === "Rede A" ? 1 : a.localeCompare(b),
    );
  }, [units, clientLabel]);
  const filterActive = Boolean(filterClient || filterUnitId || filterSearch.trim());
  const filteredUnits = useMemo(() => {
    const term = filterSearch.trim().toLowerCase();
    return units.filter(
      (unit) =>
        (!filterClient || clientLabel(unit) === filterClient) &&
        (!filterUnitId || unit.id === filterUnitId) &&
        (!term ||
          `${unit.name} ${unit.routeGroup} ${unit.address} ${unit.city} ${unit.serviceType ?? ""}`
            .toLowerCase()
            .includes(term)),
    );
  }, [units, filterClient, filterUnitId, filterSearch, clientLabel]);
  const filteredItems = useMemo(() => {
    if (!filterActive) return items ?? [];
    const ids = new Set(filteredUnits.map((unit) => unit.id));
    return (items ?? []).filter((item) => ids.has(item.unitId));
  }, [items, filteredUnits, filterActive]);
  const filterLabel = filterUnitId
    ? (units.find((u) => u.id === filterUnitId)?.name ?? filterClient)
    : filterClient || (filterSearch.trim() ? `busca “${filterSearch.trim()}”` : null);

  // Itens do ano inteiro para a visão anual (carrega ao abrir a
  // vista ou ao imprimir o anual; projeção é calculada na tela).
  const loadAnnual = useCallback(async () => {
    try {
      const data = await api<{ items: AgendaItem[] }>(`/api/agenda?year=${year}`);
      setAnnualItems(data.items);
      setAnnualError(null);
      return data.items;
    } catch (err) {
      setAnnualError(err instanceof Error ? err.message : "Algo deu errado.");
      return null;
    }
  }, [year]);
  useEffect(() => {
    setAnnualItems(null);
    if (viewMode === "anual") void loadAnnual();
  }, [viewMode, loadAnnual]);
  const annualPlans = useMemo(
    () =>
      buildAnnualPlan(
        filteredUnits,
        annualItems ?? [],
        year,
        todayIsoOf(today),
      ),
    [filteredUnits, annualItems, year, today],
  );

  const byDay = useMemo(() => {
    const map = new Map<string, AgendaItem[]>();
    for (const item of filteredItems) {
      const list = map.get(item.plannedDate) ?? [];
      list.push(item);
      map.set(item.plannedDate, list);
    }
    return map;
  }, [filteredItems]);

  const counts = useMemo(() => {
    const list = filteredItems;
    return {
      total: list.length,
      done: list.filter((i) => i.status === "concluida").length,
      late: list.filter((i) => i.status === "atrasada").length,
    };
  }, [filteredItems]);

  const capacity = useMemo(() => {
    const list = filteredItems;
    const unitById = new Map(units.map((u) => [u.id, u]));
    const perDay = new Map<string, { units: number; minutes: number }>();
    const perPeriod = new Map<string, { routes: number; minutes: number }>();
    const tasksPerPeriod = new Map<string, TeamTask[]>();
    const groupUnits = new Map<string, typeof units>();
    const seenGroupSlot = new Set<string>();
    const seenLinkedSlot = new Set<string>();
    let totalMinutes = 0;
    for (const item of list) {
      const unit = unitById.get(item.unitId);
      // Visita única de entidade vinculada conta uma vez só
      // (tempo conjunto), não a soma dos tempos individuais.
      const linkedSlotKey = unit?.linkedGroup
        ? `${item.plannedDate}:${item.period}:vinculado:${unit.linkedGroup}`
        : null;
      const isJointRepeat =
        linkedSlotKey !== null && seenLinkedSlot.has(linkedSlotKey);
      if (linkedSlotKey) seenLinkedSlot.add(linkedSlotKey);
      const service = isJointRepeat
        ? 0
        : unit?.linkedGroup && unit.linkedJointMinutes != null
          ? unit.linkedJointMinutes
          : estimatedServiceMinutes({
              serviceMinutes: unit?.serviceMinutes ?? null,
              serviceType: unit?.serviceType ?? null,
              heavy: unit?.heavy,
            });
      const day = perDay.get(item.plannedDate) ?? { units: 0, minutes: 0 };
      day.units += 1;
      day.minutes += service;
      totalMinutes += service;
      const periodKey = `${item.plannedDate}:${item.period}`;
      const period = perPeriod.get(periodKey) ?? { routes: 0, minutes: 0 };
      period.minutes += service;
      const groupKey = `${periodKey}:${item.routeGroup}`;
      if (!seenGroupSlot.has(groupKey)) {
        seenGroupSlot.add(groupKey);
        period.routes += 1;
        const note = unit?.routeNote ?? "";
        const h = note.match(/(\d+)\s*h\s*(\d+)?/);
        const m = note.match(/(\d+)\s*min/);
        const travel = h
          ? Number(h[1]) * 60 + Number(h[2] ?? 0)
          : m
            ? Number(m[1])
            : 45;
        day.minutes += travel;
        period.minutes += travel;
        totalMinutes += travel;
      }
      perDay.set(item.plannedDate, day);
      perPeriod.set(periodKey, period);
      if (unit) {
        const list = groupUnits.get(groupKey) ?? [];
        list.push(unit);
        groupUnits.set(groupKey, list);
      }
    }
    for (const [groupKey, list] of groupUnits) {
      const periodKey = groupKey.split(":").slice(0, 2).join(":");
      tasksPerPeriod.set(periodKey, [
        ...(tasksPerPeriod.get(periodKey) ?? []),
        ...groupTasks(list),
      ]);
    }
    // Horário comercial estimado por período (lib/schedule.ts):
    // manhã a partir das 08:00, tarde a partir das 13:00 ou do fim
    // da manhã, almoço 12:00–13:00 pulado, carga dividida entre os
    // colaboradores. Estouro = término estimado depois das 16:24
    // (pode vir de item manual — alerta, sem bloquear a edição).
    const schedules = new Map<string, PeriodSchedule>();
    const overflowPeriods: { date: string; schedule: PeriodSchedule }[] = [];
    for (const day of perDay.keys()) {
      const daySch = dayTeamSchedules(
        tasksPerPeriod.get(`${day}:manha`) ?? [],
        tasksPerPeriod.get(`${day}:tarde`) ?? [],
        dayTechs[day] ?? available,
      );
      for (const schedule of [daySch.manha, daySch.tarde]) {
        if (!schedule) continue;
        schedules.set(`${day}:${schedule.period}`, schedule);
        if (schedule.overflows) overflowPeriods.push({ date: day, schedule });
      }
    }
    const overloadedPeriods = [...perPeriod.entries()].filter(
      ([key, period]) =>
        period.routes > Math.max(1, dayTechs[key.slice(0, 10)] ?? available),
    ).length;
    // Violações de equipe mínima (ex.: bombas+alarme em dia com 1
    // técnico) — alerta claro, sem bloquear a edição manual.
    const teamViolations = list.filter((item) => {
      const unit = unitById.get(item.unitId);
      return (
        unit !== undefined &&
        minimumTechnicians(unit) > (dayTechs[item.plannedDate] ?? available)
      );
    });
    // Par vinculado separado (edição manual): unidades do mesmo
    // linkedGroup precisam estar todas no mesmo dia; alerta claro
    // quando estão em dias diferentes ou só uma está planejada.
    const linkedViolations: string[] = [];
    const linkedUnits = new Map<string, typeof units>();
    for (const unit of filteredUnits) {
      if (!unit.linkedGroup) continue;
      const list = linkedUnits.get(unit.linkedGroup) ?? [];
      list.push(unit);
      linkedUnits.set(unit.linkedGroup, list);
    }
    for (const group of linkedUnits.values()) {
      if (group.length < 2) continue;
      const planned = group.map((unit) => ({
        unit,
        dates: list
          .filter((item) => item.unitId === unit.id)
          .map((item) => item.plannedDate),
      }));
      const anyPlanned = planned.some((entry) => entry.dates.length > 0);
      if (!anyPlanned) continue;
      const allDates = new Set(planned.flatMap((entry) => entry.dates));
      const missing = planned.some((entry) => entry.dates.length === 0);
      if (allDates.size > 1 || missing) {
        linkedViolations.push(
          planned
            .map(
              (entry) =>
                `${entry.unit.name} (${entry.dates.length ? entry.dates.map(formatDate).join(", ") : "sem data no mês"})`,
            )
            .join(" × "),
        );
      }
    }
    return {
      linkedViolations,
      routeDays: perDay.size,
      totalMinutes,
      perDay: [...perDay.entries()].sort(([a], [b]) => a.localeCompare(b)),
      overloadedPeriods,
      schedules,
      overflowPeriods,
      teamViolations,
    };
  }, [filteredItems, units, filteredUnits, available, dayTechs]);

  // Links "Adicionar ao Google Agenda" por rota/período do dia.
  const googleLinks = useMemo(() => {
    const map = new Map<string, string>();
    for (const event of buildCalendarEvents(filteredItems, units, available, dayTechs)) {
      map.set(
        `${event.date}:${event.period}:${event.routeGroup}`,
        googleCalendarUrl(event),
      );
    }
    return map;
  }, [filteredItems, units, available, dayTechs]);

  const outsideWindow = useMemo(() => {
    const window = new Set(workdaysOfFirstTwoWeeks(year, month));
    return filteredItems.filter((i) => !window.has(i.plannedDate)).length;
  }, [filteredItems, year, month]);

  const calendarCells = useMemo(() => {
    const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const offset = (firstDow + 6) % 7; // semana começa na segunda
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const cells: (string | null)[] = Array(offset).fill(null);
    for (let day = 1; day <= lastDay; day++) {
      cells.push(`${year}-${pad(month)}-${pad(day)}`);
    }
    return cells;
  }, [year, month]);

  const todayIso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  const visibleDays = [...byDay.entries()].filter(
    ([day]) => !selectedDay || day === selectedDay,
  );

  async function run(action: () => Promise<void>, message?: string) {
    setBusy(true);
    try {
      await action();
      setSheet(null);
      await load();
      if (message) notify(message);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  function openEdit(item: AgendaItem) {
    setFormDate(item.plannedDate);
    setFormPeriod(item.period);
    setFormNotes(item.notes ?? "");
    setSheet({ kind: "edit", item });
  }

  function openAdd() {
    setFormUnitId(units[0]?.id ?? 0);
    setFormDate(selectedDay ?? `${year}-${pad(month)}-01`);
    setFormPeriod("manha");
    setFormNotes("");
    setSheet({ kind: "add" });
  }

  function openMoveGroup(routeGroup: string, date: string, period: AgendaPeriod) {
    setFormDate(date);
    setFormPeriod(period);
    setSheet({ kind: "move-group", routeGroup, date, period });
  }

  async function changeAvailable(count: number) {
    setAvailable(count);
    try {
      await api("/api/agenda/settings", {
        method: "PATCH",
        body: { availableCollaborators: count },
      });
      notify(
        `${count} colaborador${count > 1 ? "es" : ""} disponíveis. Gere o planejamento para adaptar o mês.`,
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Algo deu errado.");
      void load();
    }
  }

  async function changeDayTechs(date: string, technicians: number) {
    // Recalcula a viabilidade do dia na hora (estado local) e
    // persiste; regenerar o planejamento adapta os itens automáticos.
    setDayTechs((prev) => ({ ...prev, [date]: technicians }));
    try {
      await api("/api/agenda/settings", {
        method: "PATCH",
        body: { date, technicians },
      });
      notify(
        `${formatDate(date)}: ${technicians} técnico${technicians === 1 ? "" : "s"} disponíveis. A viabilidade do dia já foi recalculada; gere o planejamento para adaptar os itens automáticos.`,
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Algo deu errado.");
      void load();
    }
  }

  const [preparingPrint, setPreparingPrint] = useState(false);
  // A impressão segue o filtro em tempo real (cliente/unidade/busca):
  // filtrado, sai só o que está na tela — mapa do filtro na primeira
  // página + planejamento a partir da segunda.
  const printItems = filteredItems;
  const printPerDayLoad = useMemo(
    () => new Map(capacity.perDay),
    [capacity.perDay],
  );

  async function printPlan() {
    if (!items || printItems.length === 0) {
      notify(
        filterLabel
          ? `Sem planejamento de ${filterLabel} em ${MONTHS[month - 1]} de ${year} para imprimir.`
          : `Sem planejamento em ${MONTHS[month - 1]} de ${year} para imprimir. Gere o planejamento do mês primeiro.`,
      );
      return;
    }
    if (preparingPrint) return;
    // Primeira página da impressão é o mapa de rotas: gera a imagem
    // com ruas das unidades planejadas antes de abrir a prévia (sem
    // internet, a folha cai no mapa esquemático).
    setPreparingPrint(true);
    try {
      const plannedIds = new Set(printItems.map((item) => item.unitId));
      await onPreparePrintMap(units.filter((unit) => plannedIds.has(unit.id)));
    } finally {
      setPreparingPrint(false);
    }
    triggerPrint("plan");
  }

  async function printAnnual() {
    if (preparingPrint) return;
    if (filteredUnits.length === 0) {
      notify(`Nenhuma unidade neste filtro para o planejamento anual de ${year}.`);
      return;
    }
    setPreparingPrint(true);
    try {
      if (annualItems === null) await loadAnnual();
      await onPreparePrintMap(filteredUnits);
    } finally {
      setPreparingPrint(false);
    }
    triggerPrint("annual");
  }

  const manualItems = useMemo(
    () => (items ?? []).filter((i) => i.source === "manual"),
    [items],
  );

  async function doGenerate(manualMode?: "keep" | "discard") {
    setConfirmGenerate(false);
    await run(async () => {
      const result = await api<{
        created: number;
        preservedManual: number;
        discardedManual: number;
        warning: string | null;
      }>("/api/agenda/generate", {
        method: "POST",
        body: {
          month: monthKey(year, month),
          ...(manualMode ? { manualMode } : {}),
        },
      });
      notify(
        `Planejamento gerado: ${result.created} itens` +
          (result.discardedManual
            ? `, ${result.discardedManual} ajustes manuais descartados.`
            : result.preservedManual
              ? `, ${result.preservedManual} manuais mantidos.`
              : ".") +
          (result.warning ? ` Atenção: ${result.warning}` : ""),
      );
    });
  }

  function generate() {
    // Com ajustes manuais no mês, pergunta antes (manter/descartar/
    // cancelar). Sem manuais, regenera direto, sem fricção.
    if (manualItems.length > 0) {
      setConfirmGenerate(true);
      return;
    }
    void doGenerate();
  }

  return (
    <section aria-label={viewMode === "anual" ? "Planejamento anual" : "Agenda mensal"} className="min-w-0">
      <div className="card shadow-sm max-[480px]:px-2.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <button
            className="btn btn-small min-w-[44px] min-h-[44px] max-[640px]:flex-[1_1_0]"
            type="button"
            aria-label="Mês anterior"
            onClick={() => setYearMonth(shiftMonth(year, month, -1))}
          >
            ‹
          </button>
          <h2 className="sr-only">
            {MONTHS[month - 1]} de {year}
          </h2>
          <span className="flex min-w-0 items-center gap-2 max-[640px]:order-[-1] max-[640px]:flex-[1_1_100%] max-[640px]:justify-center">
            <select
              className="min-h-[44px] cursor-pointer rounded-lg border border-line bg-unit-bg px-3 py-2 text-base font-semibold capitalize text-ink focus:border-alarm focus:outline-2 focus:outline-offset-1 focus:outline-alarm/40"
              value={month}
              onChange={(e) => setYearMonth([year, Number(e.target.value)])}
              aria-label="Mês da agenda"
            >
              {MONTHS.map((name, index) => (
                <option key={name} value={index + 1} className="capitalize">
                  {name.charAt(0).toUpperCase() + name.slice(1)}
                </option>
              ))}
            </select>
            <select
              className="min-h-[44px] cursor-pointer rounded-lg border border-line bg-unit-bg px-3 py-2 text-base font-semibold text-ink focus:border-alarm focus:outline-2 focus:outline-offset-1 focus:outline-alarm/40"
              value={year}
              onChange={(e) => setYearMonth([Number(e.target.value), month])}
              aria-label="Ano da agenda"
            >
              {[year - 1, year, year + 1, year + 2].filter((y, i, arr) => arr.indexOf(y) === i).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </span>
          <button
            className="btn btn-small min-w-[44px] min-h-[44px] max-[640px]:flex-[1_1_0]"
            type="button"
            aria-label="Próximo mês"
            onClick={() => setYearMonth(shiftMonth(year, month, 1))}
          >
            ›
          </button>
          <span className="flex-1 max-[640px]:hidden" />
          <span className="min-w-0 text-muted text-[0.88rem] [overflow-wrap:anywhere] max-[640px]:flex-[1_1_100%] max-[640px]:text-center">
            {viewMode === "anual"
              ? `${filteredUnits.length} unidade${filteredUnits.length === 1 ? "" : "s"} · ${annualPlans.reduce((sum, plan) => sum + plan.total, 0)} visitas em ${year}`
              : `${counts.total} planejadas · ${counts.done} concluídas${counts.late > 0 ? ` · ${counts.late} atrasadas` : ""}`}
            {filterLabel ? ` · filtro: ${filterLabel}` : ""}
          </span>
        </div>
        <div className="segmented mt-3.5 w-full min-[641px]:w-auto" role="group" aria-label="Vista da agenda">
          <button type="button" className={`flex-1 min-[641px]:flex-none ${viewMode === "mensal" ? "active" : ""}`} aria-pressed={viewMode === "mensal"} onClick={() => setViewMode("mensal")}>
            Mensal
          </button>
          <button type="button" className={`flex-1 min-[641px]:flex-none ${viewMode === "anual" ? "active" : ""}`} aria-pressed={viewMode === "anual"} onClick={() => setViewMode("anual")}>
            Anual
          </button>
        </div>
        <div className="mt-3 grid gap-2" aria-label="Filtrar agenda">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por cliente">
            <button type="button" className={`btn btn-small min-h-[44px] ${!filterClient ? "btn-primary" : ""}`} aria-pressed={!filterClient} onClick={() => { setFilterClient(""); setFilterUnitId(0); }}>
              Todos os clientes
            </button>
            {clientOptions.map((label) => (
              <button key={label} type="button" className={`btn btn-small min-h-[44px] ${filterClient === label ? "btn-primary" : ""}`} aria-pressed={filterClient === label} onClick={() => { setFilterClient(filterClient === label ? "" : label); setFilterUnitId(0); }}>
                {label}
              </button>
            ))}
          </div>
          <div className="grid gap-2 min-[641px]:grid-cols-[1fr_1fr_auto]">
            <select
              className="min-h-[48px] min-w-0 rounded-[10px] border border-line bg-surface px-2 text-ink"
              value={filterUnitId}
              onChange={(e) => setFilterUnitId(Number(e.target.value))}
              aria-label="Filtrar por unidade"
            >
              <option value={0}>Todas as unidades</option>
              {units
                .filter((unit) => !filterClient || clientLabel(unit) === filterClient)
                .map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.name} — {unit.routeGroup}
                  </option>
                ))}
            </select>
            <input
              className="min-h-[48px] min-w-0 rounded-[10px] border border-line bg-surface px-3 text-ink"
              type="search"
              value={filterSearch}
              onChange={(e) => setFilterSearch(e.target.value)}
              placeholder="Buscar unidade, rota, endereço…"
              aria-label="Buscar na agenda"
            />
            {filterActive && (
              <button type="button" className="btn btn-small min-h-[48px]" onClick={() => { setFilterClient(""); setFilterUnitId(0); setFilterSearch(""); }}>
                Limpar filtro
              </button>
            )}
          </div>
          {filterActive && (
            <p className="m-0 text-muted text-[0.88rem]" role="status">
              Mostrando só {filterLabel}: {filteredUnits.length} unidade{filteredUnits.length === 1 ? "" : "s"}
              {viewMode === "mensal" ? ` · ${counts.total} planejada${counts.total === 1 ? "" : "s"} em ${MONTHS[month - 1]}` : ""}. A impressão segue este filtro.
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3.5 mb-4 min-[641px]:flex min-[641px]:flex-wrap">
          {viewMode === "mensal" && (
            <>
              <button className="btn btn-primary btn-small min-h-[48px] min-w-0 whitespace-normal col-span-2 min-[641px]:col-auto" type="button" onClick={generate} disabled={busy}>
                Gerar planejamento do mês
              </button>
              <button className="btn btn-small min-h-[48px] min-w-0 whitespace-normal" type="button" onClick={openAdd} disabled={busy}>
                Adicionar unidade
              </button>
            </>
          )}
          {viewMode === "mensal" ? (
            <button className="btn btn-small min-h-[48px] min-w-0 whitespace-normal" type="button" onClick={printPlan} disabled={busy || items === null || preparingPrint}>
              {preparingPrint
                ? "Preparando mapa…"
                : filterLabel
                  ? `🖨 Imprimir planejamento · ${filterLabel}`
                  : "🖨 Imprimir planejamento"}
            </button>
          ) : (
            <button className="btn btn-primary btn-small min-h-[48px] min-w-0 whitespace-normal col-span-2 min-[641px]:col-auto" type="button" onClick={printAnnual} disabled={busy || preparingPrint}>
              {preparingPrint
                ? "Preparando mapa…"
                : filterLabel
                  ? `🖨 Imprimir planejamento anual · ${filterLabel}`
                  : `🖨 Imprimir planejamento anual de ${year}`}
            </button>
          )}
          {viewMode === "mensal" && (
          <a
            className="btn btn-small min-h-[48px] min-w-0 whitespace-normal"
            href={`/api/agenda/export?month=${monthKey(year, month)}`}
            download
            onClick={(e) => {
              if (!items || items.length === 0) {
                e.preventDefault();
                notify(
                  `Sem planejamento em ${MONTHS[month - 1]} de ${year} para exportar. Gere o planejamento do mês primeiro.`,
                );
              }
            }}
            title="Baixa um arquivo .ics do mês para importar no Google Agenda (Configurações → Importar)"
          >
            📅 Exportar para Google Agenda (.ics)
          </a>
          )}
          {selectedDay && (
            <button className="btn btn-small min-h-[48px] min-w-0 whitespace-normal" type="button" onClick={() => setSelectedDay(null)}>
              Ver o mês todo
            </button>
          )}
        </div>
        {viewMode === "mensal" && (
        <>
        <div className="border-t border-line pt-4 mb-2 grid gap-3">
          <label className="field mb-0 min-w-0">
            <span>Técnicos disponíveis — padrão do mês (cada dia pode ter o seu, abaixo)</span>
            <span className="inline-flex flex-wrap items-center gap-3 max-w-full">
              <button
                className="btn btn-small min-w-[48px] min-h-[48px]"
                type="button"
                aria-label="Diminuir colaboradores"
                disabled={busy || available <= 1}
                onClick={() => void changeAvailable(available - 1)}
              >
                −
              </button>
              <strong className="text-[1.15rem] min-w-[24px] text-center">{available}</strong>
              <button
                className="btn btn-small min-w-[48px] min-h-[48px]"
                type="button"
                aria-label="Aumentar colaboradores"
                disabled={busy || available >= 20}
                onClick={() => void changeAvailable(available + 1)}
              >
                +
              </button>
            </span>
          </label>
          <p className="m-0 min-w-0 text-muted text-[0.9rem] leading-relaxed [overflow-wrap:anywhere]">
            {capacity.routeDays} dia{capacity.routeDays === 1 ? "" : "s"} de
            rota · ≈{Math.round(capacity.totalMinutes / 60)}h estimadas no
            mês
            {outsideWindow > 0 &&
              ` · ${outsideWindow} fora da janela das duas primeiras semanas`}
            . Dia sem ajuste próprio usa este padrão. Ao mudar, gere o planejamento de novo para adaptar os itens automáticos.
          </p>
          <details className="text-muted text-[0.88rem]">
            <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-brand-2">
              Carga por dia e horário comercial
            </summary>
            <p className="m-0 mt-1 leading-relaxed [overflow-wrap:anywhere]">
              Padrão do mês: {available} técnico{available > 1 ? "s" : ""}{" "}
              (parâmetro, sem nomes; dias editados têm número próprio)
              {capacity.perDay.length > 0 &&
                " · " +
                  capacity.perDay
                    .map(
                      ([day, load]) =>
                        `${day.slice(8, 10)}/${day.slice(5, 7)}: ${load.units} unidades, ≈${Math.round(load.minutes / 60)}h`,
                    )
                    .join(" · ")}
              . Visitas em horário comercial: expediente{" "}
              {formatClock(WORK_HOURS.workdayStart)}–
              {formatClock(WORK_HOURS.workdayEnd)}, atendimentos a partir
              das {formatClock(WORK_HOURS.visitStart)}, almoço{" "}
              {formatClock(WORK_HOURS.lunchStart)}–
              {formatClock(WORK_HOURS.lunchEnd)}; os horários por período
              são estimativas a partir da carga.
            </p>
          </details>
          {capacity.overloadedPeriods > 0 && (
            <p className="alert alert-error" role="alert">
              Atenção: {capacity.overloadedPeriods} período
              {capacity.overloadedPeriods > 1 ? "s estão" : " está"} com mais
              rotas em paralelo do que os {available} colaborador
              {available > 1 ? "es" : ""} disponíveis. Aumente o nº de
              colaboradores ou mova itens manualmente se ficar pesado.
            </p>
          )}
          {capacity.teamViolations.length > 0 && (
            <p className="alert alert-error" role="alert">
              ⚠ Equipe mínima:{" "}
              {capacity.teamViolations
                .map(
                  (item) =>
                    `${item.unitName} (${formatDate(item.plannedDate)}) exige 2 técnicos, mas o dia tem ${dayTechs[item.plannedDate] ?? available}`,
                )
                .join("; ")}
              . Unidade com central de alarme exige no mínimo 2 técnicos
              (bombas+alarme e alarme apenas; no alarme, um aciona os
              dispositivos enquanto o outro monitora a central) —
              aumente os técnicos do dia ou mova a unidade.
              A edição manual continua livre.
            </p>
          )}
          {capacity.linkedViolations.length > 0 && (
            <p className="alert alert-error" role="alert">
              ⚠ Entidade vinculada separada neste mês: {capacity.linkedViolations.join("; ")}
              . Essas unidades são a mesma entidade: o ideal é a visita
              única no mesmo dia, contabilizando para todos. Separar é
              o fallback quando a visita única não é possível — se foi
              intencional, pode manter; a edição manual continua livre.
            </p>
          )}
          {capacity.overflowPeriods.length > 0 && (
            <p className="alert alert-error" role="alert">
              ⚠ Risco de revisita — fora do horário comercial:{" "}
              {capacity.overflowPeriods
                .map(
                  ({ date, schedule }) =>
                    `${formatDate(date)} ${schedule.period === "manha" ? "manhã" : "tarde"} termina ≈${formatClock(schedule.end)}`,
                )
                .join(" · ")}
              , depois das {formatClock(WORK_HOURS.workdayEnd)} (fim do
              expediente): do jeito que está, alguma unidade não termina
              no dia e geraria revisita. O planejamento automático nunca
              agenda assim — isto vem de item manual ou de técnicos a
              menos no dia. Mova itens de dia/período ou aumente os
              técnicos do dia; a edição manual continua livre para
              exceções combinadas.
            </p>
          )}
        </div>
        <details className="mt-1 mb-4 text-muted text-[0.9rem]">
          <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-brand-2 [overflow-wrap:anywhere]">Técnicos por dia (primeira e segunda semana)</summary>
          <p className="m-0 mt-1 leading-relaxed">
            Ajuste os técnicos de cada dia (falta, férias, atestado). A
            viabilidade recalcula na hora; depois gere o planejamento
            para adaptar os itens automáticos. Dia com 1 técnico só
            recebe unidade de 1 técnico (bombas apenas); unidade com
            central de alarme exige 2.
          </p>
          <div className="grid gap-2 mt-2 min-[640px]:grid-cols-2">
            {workdaysOfFirstTwoWeeks(year, month).map((day) => (
              <div
                key={day}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 border border-line rounded-xl px-3 py-2"
              >
                <span className="min-w-0 flex-1 font-semibold text-ink">
                  {formatDate(day)} · {weekdayLabel(day)}
                  {dayTechs[day] === undefined && (
                    <span className="block text-muted text-[0.82rem] font-normal">
                      padrão do mês
                    </span>
                  )}
                </span>
                <span className="inline-flex items-center gap-2">
                  <button
                    className="btn btn-small min-w-[44px] min-h-[44px]"
                    type="button"
                    aria-label={`Diminuir técnicos de ${formatDate(day)}`}
                    disabled={busy || (dayTechs[day] ?? available) <= 0}
                    onClick={() =>
                      void changeDayTechs(day, (dayTechs[day] ?? available) - 1)
                    }
                  >
                    −
                  </button>
                  <strong className="min-w-[24px] text-center text-ink">
                    {dayTechs[day] ?? available}
                  </strong>
                  <button
                    className="btn btn-small min-w-[44px] min-h-[44px]"
                    type="button"
                    aria-label={`Aumentar técnicos de ${formatDate(day)}`}
                    disabled={busy || (dayTechs[day] ?? available) >= 20}
                    onClick={() =>
                      void changeDayTechs(day, (dayTechs[day] ?? available) + 1)
                    }
                  >
                    +
                  </button>
                </span>
              </div>
            ))}
          </div>
        </details>
        <details className="mt-1 mb-4 text-muted text-[0.9rem]">
          <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-brand-2 [overflow-wrap:anywhere]">Como o planejamento automático funciona</summary>
          <ul className="mt-1 pl-5 max-[640px]:pl-4 grid gap-1.5 leading-relaxed [overflow-wrap:anywhere]">
            <li>As manutenções acontecem <strong>entre a primeira e a segunda semana do mês (primeiros 10 dias úteis)</strong>, mirando <strong>cerca de 4 unidades por dia</strong> (meta de equilíbrio, não teto rígido — alguns dias terão 5) e preferindo os dias mais cedo, só em dias úteis (seg–sex) fora dos feriados nacionais. O transbordo permitido é até o fim da segunda semana, nunca depois do dia 15, e a tela avisa quantas unidades ficaram fora da janela e por quê. Edição manual continua livre para qualquer dia — exceções se resolvem editando.</li>
            <li>Um agrupamento de rota por vez, todas as paradas na mesma data e período, concentrado nos primeiros dias úteis do mês. Se o agrupamento inteiro não couber num dia com a equipe disponível, ele é repartido em partes que cabem — <strong>sem revisita</strong>: cada unidade é executada inteira numa única visita, nunca dividida entre dias ou períodos.</li>
            <li><strong>Equipe mínima</strong>: Casa de Bombas + Central de Alarme exige <strong>no mínimo 2 técnicos</strong> na visita; Apenas Central de Alarme também exige <strong>2 técnicos</strong> (um aciona os dispositivos enquanto o outro monitora a central); Apenas Casa de Bombas e Portas Corta-Fogo podem ser 1 técnico (padrão inicial editável por unidade). Unidade com alarme nunca cai em dia com menos de 2 técnicos no automático.</li>
            <li><strong>Entidade vinculada (visita única)</strong>: unidades que são basicamente a mesma entidade (mesmo endereço) são configuradas em “Exceções e vínculos”, com <strong>tempo conjunto editável</strong> (padrão: maior tempo individual — a visita única contabiliza para todos os cadastros, não é a soma) e <strong>equipe mínima editável</strong> (padrão 2). Quando a visita única não for possível (técnicos insuficientes ou tempo conjunto fora do horário comercial), o planejamento separa em dias diferentes e avisa que separou e por quê, sem gerar revisita. Tempo e equipe individuais de cada manutenção são editáveis no cadastro da unidade e prevalecem sobre as médias do tipo — casos excepcionais não precisam de código.</li>
            <li><strong>Técnicos disponíveis por dia</strong>: cada dia tem seu número, editável na lista do dia e no painel “Técnicos por dia” (falta, férias, atestado). Sem ajuste no dia, vale o padrão do mês. Alterar recalcula a viabilidade do dia na hora; gerar o planejamento de novo adapta os itens automáticos.</li>
            <li>Se a capacidade não couber, o plano compacta (mais de um agrupamento por dia, em períodos distintos) e avisa na tela em vez de estourar o horário comercial.</li>
            <li>Período conforme o “melhor horário” do cadastro; sem preenchimento, alterna manhã/tarde, com os grupos mais pesados de manhã.</li>
            <li>Carga estimada: deslocamento ida/volta à sede + atendimento por unidade, pelos tempos médios informados em 30/12/2026 — <strong>2h</strong> para Casa de Bombas + Central de Alarme, <strong>1h</strong> para Apenas Central de Alarme, <strong>40 min</strong> para Apenas Casa de Bombas e <strong>4h</strong> nos casos exclusivos (tempo cadastrado na unidade). Tempo preenchido no cadastro prevalece sobre a média do tipo; preencher o melhor horário também refina os próximos planejamentos.</li>
            <li><strong>Unidades pesadas</strong> têm muitos dispositivos: o automático evita empilhá-las com muitas unidades ou entre si no mesmo dia (dia de pesada mira ficar abaixo das ~4 unidades) e casos exclusivos de 4h não empilham no mesmo dia.</li>
            <li><strong>Horário comercial</strong>: expediente {formatClock(WORK_HOURS.workdayStart)}–{formatClock(WORK_HOURS.workdayEnd)}, mas as visitas só acontecem a partir das {formatClock(WORK_HOURS.visitStart)} e terminam até as {formatClock(WORK_HOURS.workdayEnd)}, com almoço {formatClock(WORK_HOURS.lunchStart)}–{formatClock(WORK_HOURS.lunchEnd)} sem atendimento. A manhã estimada começa às {formatClock(WORK_HOURS.visitStart)} e a tarde às {formatClock(WORK_HOURS.lunchEnd)} (ou quando a manhã terminar); se a carga atravessar o almoço, o término estimado pula o intervalo. O automático transborda para o dia útil seguinte antes de estourar o horário e avisa se algum agrupamento não couber. Horários são estimativas a partir das médias de atendimento, da equipe mínima de cada unidade e dos técnicos disponíveis no dia.</li>
            <li>Trimestrais só entram se vencidas ou sem visita registrada. Unidade já visitada no mês não é reagendada.</li>
            <li>Tudo é editável: toque num item para mudar data/período/observação ou excluir. Item editado ou adicionado à mão vira <strong>manual</strong>: ao regenerar o mês, o sistema pergunta se você quer <strong>manter os ajustes manuais</strong> (regenera só os automáticos ao redor) ou <strong>descartar e regenerar tudo</strong> do zero. Sem ajustes manuais no mês, regenera direto. Visitas confirmadas e outros meses nunca são afetados.</li>
            <li><strong>Google Agenda</strong>: o botão “Exportar para Google Agenda (.ics)” baixa os eventos do mês (um por rota/período, com horários estimados) para importar no Google Agenda em Configurações → Importar e exportar. É uma foto do mês: se o planejamento mudar, exporte e importe de novo. Para um dia específico, use o link “Google Agenda” ao lado de cada rota na lista abaixo.</li>
          </ul>
        </details>

        <div className="segmented mb-3 w-full min-[768px]:hidden" role="group" aria-label="Vista da agenda no celular">
          <button
            type="button"
            className={`flex-1 ${mobileView === "lista" ? "active" : ""}`}
            aria-pressed={mobileView === "lista"}
            onClick={() => setMobileView("lista")}
          >
            Lista por dia
          </button>
          <button
            type="button"
            className={`flex-1 ${mobileView === "calendario" ? "active" : ""}`}
            aria-pressed={mobileView === "calendario"}
            onClick={() => setMobileView("calendario")}
          >
            Calendário
          </button>
        </div>
        <div className={`grid grid-cols-7 gap-1.5 max-[640px]:gap-1 ${mobileView === "lista" ? "max-[767px]:hidden" : ""}`} role="grid" aria-label={`Calendário de ${MONTHS[month - 1]}`}>
          {WEEKDAYS.map((day) => (
            <div className="min-w-0 truncate text-center text-[0.78rem] font-bold text-muted uppercase py-0.5 max-[640px]:text-[0.68rem]" key={day}>{day}</div>
          ))}
          {calendarCells.map((iso, index) => {
            if (!iso) return <div className={`${CELL_BASE} border-0 bg-transparent cursor-default text-ink`} key={`e-${index}`} aria-hidden="true" />;
            const dayItems = byDay.get(iso) ?? [];
            const hasLate = dayItems.some((i) => i.status === "atrasada");
            const allDone =
              dayItems.length > 0 && dayItems.every((i) => i.status === "concluida");
            const isSelected = iso === selectedDay;
            const previewLabel = dayItems
              .map((i) => `${i.unitName} (${STATUS_WORD[i.status]})`)
              .join(", ");
            return (
              <button
                key={iso}
                type="button"
                className={[
                  CELL_BASE,
                  "border border-line shadow-sm cursor-pointer",
                  isSelected ? "bg-ink text-bg" : "bg-unit-bg text-ink",
                  iso === todayIso
                    ? "outline-2 -outline-offset-2 outline-alarm"
                    : "",
                ].join(" ")}
                onClick={() => setSelectedDay(selectedDay === iso ? null : iso)}
                aria-label={`${formatDate(iso)}: ${dayItems.length} itens${previewLabel ? `: ${previewLabel}` : ""}`}
                aria-pressed={isSelected}
                title={previewLabel || undefined}
              >
                <span className="flex w-full min-w-0 items-center gap-1">
                  <span className="font-bold text-[0.92rem] leading-none max-[640px]:text-[0.85rem]">{Number(iso.slice(8, 10))}</span>
                  {iso === todayIso && (
                    <span className="sr-only">hoje</span>
                  )}
                  {dayItems.length > 0 && (
                    <span
                      className={`ml-auto shrink-0 rounded-full min-w-[20px] text-center text-[0.74rem] leading-[1.35] font-bold px-1 text-white max-[480px]:min-w-[17px] max-[480px]:text-[0.68rem] ${
                        allDone
                          ? "bg-ok"
                          : hasLate
                            ? "bg-danger"
                            : isSelected
                              ? "bg-alarm"
                              : "bg-brand"
                      }`}
                    >
                      {dayItems.length}
                    </span>
                  )}
                </span>
                {dayItems.length > 0 && (
                  <span className="flex flex-wrap gap-1 min-[640px]:hidden" aria-hidden="true">
                    {dayItems.slice(0, 6).map((item) => (
                      <span
                        key={item.id}
                        className={`h-2 w-2 rounded-full ${
                          item.status === "concluida"
                            ? "bg-ok"
                            : item.status === "atrasada"
                              ? "bg-danger"
                              : isSelected
                                ? "bg-white"
                                : "bg-brand-2/50"
                        }`}
                      />
                    ))}
                  </span>
                )}
                {dayItems.length > 0 && (
                  <span className="hidden w-full min-w-0 flex-col gap-[3px] min-[640px]:flex" aria-hidden="true">
                    {dayItems.slice(0, CHIP_VISIBILITY.length).map((item, chipIndex) => (
                      <span
                        key={item.id}
                        className={[
                          CHIP_VISIBILITY[chipIndex],
                          "min-w-0 items-center gap-[3px] rounded-md px-[3px] py-[2px] min-[480px]:px-1 text-[0.62rem] leading-[1.2] font-semibold",
                          "min-[480px]:text-[0.68rem] min-[640px]:px-1.5 min-[640px]:text-[0.72rem] min-[1024px]:text-[0.78rem]",
                          isSelected
                            ? item.status === "concluida"
                              ? "bg-ok text-white"
                              : item.status === "atrasada"
                                ? "bg-danger text-white"
                                : "bg-white/20 text-white"
                            : item.status === "concluida"
                              ? "bg-ok-bg text-ok"
                              : item.status === "atrasada"
                                ? "bg-danger-bg text-danger"
                                : "bg-neutral-bg text-brand-2",
                        ].join(" ")}
                      >
                        <span className="shrink-0">{STATUS_SYMBOL[item.status]}</span>
                        <span className="min-w-0 truncate">{shortUnitName(item.unitName)}</span>
                      </span>
                    ))}
                    {PREVIEW_EXTRA_TIERS.filter(
                      (tier) => dayItems.length > tier.shown,
                    ).map((tier) => (
                      <span
                        key={tier.shown}
                        className={[
                          tier.className,
                          "items-center self-start rounded-md border border-dashed px-[3px] py-[2px] min-[480px]:px-1 text-[0.62rem] leading-[1.2] font-bold",
                          "min-[480px]:text-[0.68rem] min-[640px]:px-1.5 min-[640px]:text-[0.72rem] min-[1024px]:text-[0.78rem]",
                          isSelected
                            ? "border-white/45 text-white"
                            : "border-line text-muted",
                        ].join(" ")}
                      >
                        +{dayItems.length - tier.shown}
                      </span>
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        </>
        )}
      </div>

      {viewMode === "anual" && (
        <div className="grid gap-3">
          <div className="card shadow-sm">
            <h2 className="m-0 text-[1.08rem] font-bold text-ink">
              Planejamento anual de {year}
              {filterLabel ? ` · ${filterLabel}` : ""}
            </h2>
            <p className="m-0 mt-1 text-muted text-[0.9rem] leading-relaxed">
              ✓ realizada (visita confirmada) · ○ planejada (agenda do mês
              já gerada, data exata) · ◌ projetada (periodicidade, janela da
              primeira/segunda semana — a data exata sai no planejamento do
              mês) · — sem visita prevista. Use o filtro acima para ver e
              imprimir só um cliente ou unidade.
            </p>
            {annualError && (
              <div className="alert alert-error mt-3" role="alert">
                {annualError}{" "}
                <button type="button" className="font-semibold underline" onClick={() => void loadAnnual()}>
                  Tentar de novo
                </button>
              </div>
            )}
            {annualItems === null && !annualError && (
              <p className="m-0 mt-3 text-muted">Carregando o ano…</p>
            )}
            {annualItems !== null && annualPlans.length === 0 && (
              <p className="m-0 mt-3 text-muted">Nenhuma unidade neste filtro.</p>
            )}
          </div>
          {annualPlans.map((plan) => (
            <section className="card shadow-sm min-w-0" key={plan.unit.id} aria-label={`Planejamento anual de ${plan.unit.name}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mb-2">
                <h3 className="m-0 min-w-0 text-[1.02rem] font-bold text-ink [overflow-wrap:anywhere]">
                  {plan.unit.name}
                </h3>
                <span className="badge badge-neutral">{clientLabel(plan.unit)}</span>
                <span className="badge badge-neutral">{plan.unit.serviceType ?? "—"}</span>
                <span className="text-muted text-[0.88rem]">
                  {plan.unit.frequencyMonths <= 1 ? "mensal" : `a cada ${plan.unit.frequencyMonths} meses`} · {plan.total} visitas em {year}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 min-[640px]:grid-cols-4 min-[1024px]:grid-cols-6">
                {plan.entries.map((entry) => (
                  <div
                    key={entry.month}
                    className={`min-w-0 rounded-xl border border-line px-2 py-2 ${
                      entry.kind === "realizada"
                        ? "bg-ok-bg"
                        : entry.kind === "planejada"
                          ? "bg-neutral-bg"
                          : entry.kind === "projetada"
                            ? "bg-warn-bg"
                            : "bg-unit-bg opacity-60"
                    }`}
                  >
                    <div className="text-[0.78rem] font-bold uppercase text-muted">
                      {MONTHS[entry.month - 1].slice(0, 3)}
                    </div>
                    <div className="min-w-0 text-[0.86rem] font-semibold text-ink [overflow-wrap:anywhere]">
                      {entry.kind === "realizada" || entry.kind === "planejada"
                        ? entry.dates.map((d) => formatDate(d).slice(0, 5)).join(", ")
                        : entry.kind === "projetada" && entry.windowStart && entry.windowEnd
                          ? `${entry.windowStart.slice(8, 10)}–${entry.windowEnd.slice(8, 10)}/${String(entry.month).padStart(2, "0")}`
                          : "—"}
                    </div>
                    <div className="text-[0.76rem] text-muted">
                      {ANNUAL_KIND_LABEL[entry.kind]}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {viewMode === "mensal" && error && (
        <div className="card shadow-sm">
          <div className="alert alert-error [overflow-wrap:anywhere]" role="alert">{error}</div>
          <button className="btn btn-primary btn-small min-h-[44px] max-[640px]:w-full" type="button" onClick={() => void load()}>
            Tentar de novo
          </button>
        </div>
      )}

      {viewMode === "mensal" && items === null && !error && <div className="card shadow-sm text-muted text-center px-3 py-7 max-[640px]:py-3.5">Carregando a agenda…</div>}

      {viewMode === "mensal" && items !== null && visibleDays.length === 0 && (
        <div className="card shadow-sm text-muted text-center px-3 py-7 max-[640px]:py-3.5 [overflow-wrap:anywhere]">
          {selectedDay
            ? "Nada planejado neste dia."
            : filterLabel
              ? `Nada planejado para ${filterLabel} neste mês. Limpe o filtro ou gere o planejamento do mês.`
              : "Nada planejado neste mês ainda. Toque em “Gerar planejamento do mês”."}
        </div>
      )}

      {viewMode === "mensal" && visibleDays.map(([day, dayItems]) => {
        const groupsInDay = [...new Set(dayItems.map((i) => i.routeGroup))];
        return (
          <section className="card shadow-sm min-w-0" key={day} aria-label={`Agenda de ${formatDate(day)}`}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mb-2">
              <h2 className="m-0 min-w-0 text-[1.08rem] font-bold text-ink leading-[1.25] [overflow-wrap:anywhere]">
                {formatDate(day)} · {weekdayLabel(day)}
              </h2>
              {day === todayIso && <span className="badge badge-ok">hoje</span>}
              {(["manha", "tarde"] as const).map((period) => {
                const schedule = capacity.schedules.get(`${day}:${period}`);
                if (!schedule) return null;
                return (
                  <span
                    key={period}
                    className={`badge ${schedule.overflows ? "badge-danger" : "badge-neutral"}`}
                  >
                    {period === "manha" ? "manhã" : "tarde"}{" "}
                    {scheduleLabel(schedule)}
                    {schedule.overflows ? " ⚠ após 16:24" : ""}
                  </span>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mb-2">
              <span className="text-muted text-[0.9rem]">Técnicos neste dia:</span>
              <span className="inline-flex items-center gap-2">
                <button
                  className="btn btn-small min-w-[44px] min-h-[44px]"
                  type="button"
                  aria-label={`Diminuir técnicos de ${formatDate(day)}`}
                  disabled={busy || (dayTechs[day] ?? available) <= 0}
                  onClick={() =>
                    void changeDayTechs(day, (dayTechs[day] ?? available) - 1)
                  }
                >
                  −
                </button>
                <strong className="min-w-[24px] text-center">
                  {dayTechs[day] ?? available}
                </strong>
                <button
                  className="btn btn-small min-w-[44px] min-h-[44px]"
                  type="button"
                  aria-label={`Aumentar técnicos de ${formatDate(day)}`}
                  disabled={busy || (dayTechs[day] ?? available) >= 20}
                  onClick={() =>
                    void changeDayTechs(day, (dayTechs[day] ?? available) + 1)
                  }
                >
                  +
                </button>
              </span>
              {dayTechs[day] === undefined && (
                <span className="text-muted text-[0.85rem]">(padrão do mês)</span>
              )}
            </div>
            {capacity.teamViolations.some((i) => i.plannedDate === day) && (
              <p className="alert alert-error" role="alert">
                ⚠ Equipe mínima neste dia:{" "}
                {capacity.teamViolations
                  .filter((i) => i.plannedDate === day)
                  .map((i) => i.unitName)
                  .join(", ")}{" "}
                exige 2 técnicos (bombas+alarme) e o dia tem{" "}
                {dayTechs[day] ?? available}. Aumente os técnicos do dia
                ou mova a unidade — edição manual continua livre.
              </p>
            )}
            {(["manha", "tarde"] as const).some(
              (period) => capacity.schedules.get(`${day}:${period}`)?.overflows,
            ) && (
              <p className="alert alert-error" role="alert">
                ⚠ Risco de revisita: neste dia o término estimado passa das{" "}
                {formatClock(WORK_HOURS.workdayEnd)} (fim do expediente).
                Considere mover uma rota para outro dia/período — a edição
                manual continua livre se for exceção combinada.
              </p>
            )}
            {groupsInDay.map((routeGroup) => {
              const groupItems = dayItems.filter((i) => i.routeGroup === routeGroup);
              return (
                <div className="mt-4 min-w-0" key={routeGroup}>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 mb-2.5">
                    <strong className="min-w-0 [overflow-wrap:anywhere]">{routeGroup}</strong>
                    <span className="badge badge-neutral">
                      {clientLabel(units.find((u) => u.id === groupItems[0].unitId) ?? groupItems[0])}
                    </span>
                    <span className="text-muted text-[0.88rem]">
                      {groupItems[0].period === "manha" ? "manhã" : "tarde"}
                      {(() => {
                        const schedule = capacity.schedules.get(
                          `${day}:${groupItems[0].period}`,
                        );
                        return schedule
                          ? ` · ${scheduleLabel(schedule)} (estimado)`
                          : "";
                      })()}
                    </span>
                    <span className="flex-1 max-[640px]:hidden" />
                    {googleLinks.get(
                      `${day}:${groupItems[0].period}:${routeGroup}`,
                    ) && (
                      <a
                        className="btn btn-small min-h-[44px] max-[640px]:flex-[1_1_calc(50%-4px)]"
                        href={googleLinks.get(
                          `${day}:${groupItems[0].period}:${routeGroup}`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Adicionar esta rota ao Google Agenda"
                      >
                        📅 Google Agenda
                      </a>
                    )}
                    <button
                      className="btn btn-small min-h-[44px] max-[640px]:flex-[1_1_calc(50%-4px)]"
                      type="button"
                      onClick={() =>
                        openMoveGroup(routeGroup, day, groupItems[0].period)
                      }
                    >
                      Mover rota
                    </button>
                  </div>
                  <ul className="list-none m-0 p-0 grid gap-3">
                    {groupItems.map((item) => (
                      <li className="border border-line rounded-xl shadow-sm px-3.5 py-3 flex flex-wrap gap-x-3.5 gap-y-2.5 items-center bg-unit-bg max-[640px]:p-3 min-w-0" key={item.id}>
                        <div className="flex-[1_1_260px] min-w-0 max-[640px]:flex-[1_1_100%]">
                          <div className="text-[1.02rem] font-bold [overflow-wrap:anywhere] min-w-0">{item.unitName}</div>
                          <div className="flex flex-wrap gap-1.5 mt-1.5 items-center">
                            <span className={`badge ${STATUS_CLASS[item.status]}`}>
                              {STATUS_LABEL[item.status]}
                            </span>
                            <span className="badge badge-neutral">
                              {item.period === "manha" ? "manhã" : "tarde"}
                            </span>
                            {item.source === "manual" && (
                              <span className="badge badge-neutral">manual</span>
                            )}
                            {(() => {
                              const unit = units.find((u) => u.id === item.unitId);
                              return unit && minimumTechnicians(unit) > 1 ? (
                                <span className="badge badge-neutral">
                                  equipe mín. {minimumTechnicians(unit)} técnicos
                                </span>
                              ) : null;
                            })()}
                            {item.notes && <span className="min-w-0 text-[0.86rem] text-muted [overflow-wrap:anywhere]">{item.notes}</span>}
                          </div>
                        </div>
                        <button
                          className="btn btn-small min-h-[44px] max-[640px]:flex-[1_1_100%]"
                          type="button"
                          onClick={() => openEdit(item)}
                        >
                          Editar
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </section>
        );
      })}

      {typeof document !== "undefined" &&
        createPortal(
          <PrintPlan
            items={printItems}
            units={units}
            year={year}
            month={month}
            available={available}
            perDayLoad={printPerDayLoad}
            schedules={filterActive ? new Map() : capacity.schedules}
            totalMinutes={capacity.totalMinutes}
            today={today}
            title={filterLabel ? `${printTitle} · ${filterLabel}` : printTitle}
            responsible={printResponsible}
            sedeAddress={sedeAddress}
            clientLabel={clientLabel}
            sede={sede}
            mapImageUrl={printMapUrl}
            groupOrder={groupOrder}
          />,
          document.body,
        )}

      {typeof document !== "undefined" &&
        createPortal(
          <PrintAnnual
            plans={annualPlans}
            year={year}
            today={today}
            title={printTitle}
            filterLabel={filterLabel}
            detailed={filterActive}
            responsible={printResponsible}
            sedeAddress={sedeAddress}
            clientLabel={clientLabel}
            sede={sede}
            mapImageUrl={printMapUrl}
            groupOrder={groupOrder}
          />,
          document.body,
        )}

      {sheet && (
        <div className="fixed inset-0 bg-[rgba(24,26,30,0.58)] z-40 grid items-end justify-items-center min-[720px]:place-items-center min-[720px]:p-6" role="dialog" aria-modal="true">
          <div className="bg-surface w-full min-w-0 max-w-[680px] max-h-[92dvh] overflow-y-auto overflow-x-hidden rounded-t-[18px] shadow-sm min-[720px]:rounded-[18px] p-5 max-[640px]:px-3.5 max-[640px]:pt-4 max-[640px]:pb-[calc(16px+env(safe-area-inset-bottom))]">
            <div className="flex flex-wrap items-start gap-3 mb-3">
              <h2 className="m-0 min-w-0 flex-1 text-[1.2rem] font-bold text-ink [overflow-wrap:anywhere]">
                {sheet.kind === "edit" && `Editar · ${sheet.item.unitName}`}
                {sheet.kind === "add" && "Adicionar unidade à agenda"}
                {sheet.kind === "move-group" && `Mover rota · ${sheet.routeGroup}`}
              </h2>
              <button className="btn btn-small min-h-[44px] shrink-0" type="button" onClick={() => setSheet(null)}>
                Fechar
              </button>
            </div>
            <div className="min-w-0">
              {sheet.kind === "add" && (
                <label className="field min-w-0">
                  <span>Unidade</span>
                  <select
                    value={formUnitId}
                    onChange={(e) => setFormUnitId(Number(e.target.value))}
                  >
                    {units.map((unit) => (
                      <option key={unit.id} value={unit.id}>
                        {unit.name} — {unit.routeGroup}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="field min-w-0">
                <span>Data planejada</span>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                />
              </label>
              <label className="field min-w-0">
                <span>Período</span>
                <select
                  value={formPeriod}
                  onChange={(e) => setFormPeriod(e.target.value as AgendaPeriod)}
                >
                  <option value="manha">Manhã</option>
                  <option value="tarde">Tarde</option>
                </select>
              </label>
              {sheet.kind !== "move-group" && (
                <label className="field min-w-0">
                  <span>Observação (opcional)</span>
                  <textarea
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    rows={2}
                    placeholder="Ex.: levar escada, falar com o responsável…"
                  />
                </label>
              )}
              <div className="flex flex-wrap gap-2 mt-3 mb-1">
                <button
                  className="btn btn-primary min-h-[44px] min-w-0 whitespace-normal max-[640px]:flex-[1_1_calc(50%-4px)]"
                  type="button"
                  disabled={busy || !formDate}
                  onClick={() => {
                    if (sheet.kind === "edit") {
                      void run(
                        () =>
                          api(`/api/agenda/${sheet.item.id}`, {
                            method: "PATCH",
                            body: {
                              plannedDate: formDate,
                              period: formPeriod,
                              notes: formNotes,
                            },
                          }),
                        "Item atualizado (manual; ao regenerar, o sistema pergunta se mantém).",
                      );
                    } else if (sheet.kind === "add") {
                      void run(
                        () =>
                          api("/api/agenda", {
                            method: "POST",
                            body: {
                              unitId: formUnitId,
                              plannedDate: formDate,
                              period: formPeriod,
                              notes: formNotes,
                            },
                          }),
                        "Unidade adicionada à agenda.",
                      );
                    } else {
                      void run(
                        () =>
                          api("/api/agenda/move-group", {
                            method: "POST",
                            body: {
                              month: monthKey(year, month),
                              routeGroup: sheet.routeGroup,
                              plannedDate: formDate,
                              period: formPeriod,
                            },
                          }),
                        "Rota movida.",
                      );
                    }
                  }}
                >
                  Salvar
                </button>
                {sheet.kind === "edit" && (
                  <button
                    className="btn btn-danger-ghost min-h-[44px] min-w-0 whitespace-normal max-[640px]:flex-[1_1_calc(50%-4px)]"
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (!window.confirm(`Excluir ${sheet.item.unitName} da agenda deste mês?`)) return;
                      void run(
                        () => api(`/api/agenda/${sheet.item.id}`, { method: "DELETE" }),
                        "Item excluído da agenda.",
                      );
                    }}
                  >
                    Excluir
                  </button>
                )}
                <button className="btn min-h-[44px] min-w-0 whitespace-normal max-[640px]:flex-[1_1_100%]" type="button" onClick={() => setSheet(null)}>
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {confirmGenerate && (
        <div
          className="fixed inset-0 bg-[rgba(24,26,30,0.58)] z-40 grid items-end justify-items-center min-[720px]:place-items-center min-[720px]:p-6"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-generate-title"
        >
          <div className="bg-surface w-full min-w-0 max-w-[560px] max-h-[92dvh] overflow-y-auto overflow-x-hidden rounded-t-[18px] shadow-sm min-[720px]:rounded-[18px] p-5 max-[640px]:px-3.5 max-[640px]:pt-4 max-[640px]:pb-[calc(16px+env(safe-area-inset-bottom))]">
            <h2
              id="confirm-generate-title"
              className="m-0 mb-2 min-w-0 text-[1.2rem] font-bold text-ink [overflow-wrap:anywhere]"
            >
              Regenerar {MONTHS[month - 1]}/{year}?
            </h2>
            <p className="m-0 mb-3 min-w-0 text-muted text-[0.92rem] leading-relaxed [overflow-wrap:anywhere]">
              Este mês tem{" "}
              <strong className="text-ink">
                {manualItems.length} ajuste{manualItems.length > 1 ? "s" : ""}{" "}
                manual{manualItems.length > 1 ? "is" : ""}
              </strong>{" "}
              (itens criados ou editados à mão). O que fazer com eles ao
              gerar o planejamento automático de novo?
            </p>
            <ul className="m-0 mb-4 grid max-h-[32dvh] gap-1.5 overflow-y-auto rounded-xl border border-line bg-unit-bg p-3 pl-3 text-[0.9rem] leading-relaxed">
              {manualItems.slice(0, 10).map((item) => (
                <li key={item.id} className="min-w-0 [overflow-wrap:anywhere]">
                  <strong>{item.unitName}</strong> · {formatDate(item.plannedDate)}{" "}
                  · {item.period === "manha" ? "manhã" : "tarde"}
                </li>
              ))}
              {manualItems.length > 10 && (
                <li className="text-muted">
                  …e mais {manualItems.length - 10} ajuste
                  {manualItems.length - 10 > 1 ? "s" : ""} manual
                  {manualItems.length - 10 > 1 ? "is" : ""}.
                </li>
              )}
            </ul>
            <div className="grid gap-2">
              <button
                className="btn btn-primary min-h-[48px] min-w-0 whitespace-normal"
                type="button"
                disabled={busy}
                onClick={() => void doGenerate("keep")}
              >
                Manter ajustes manuais
              </button>
              <p className="m-0 -mt-1 text-center text-[0.84rem] text-muted">
                Regenera só os itens automáticos, ao redor dos manuais.
              </p>
              <button
                className="btn btn-danger-ghost min-h-[48px] min-w-0 whitespace-normal"
                type="button"
                disabled={busy}
                onClick={() => void doGenerate("discard")}
              >
                Descartar ajustes manuais e regenerar tudo
              </button>
              <p className="m-0 -mt-1 text-center text-[0.84rem] text-muted">
                Os ajustes manuais de {MONTHS[month - 1]}/{year} serão
                perdidos. Visitas confirmadas e outros meses não são
                afetados.
              </p>
              <button
                className="btn min-h-[48px] min-w-0 whitespace-normal"
                type="button"
                disabled={busy}
                onClick={() => setConfirmGenerate(false)}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
