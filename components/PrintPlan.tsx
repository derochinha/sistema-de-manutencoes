"use client";

import { BrandMark } from "./BrandMark";
import {
  RouteMapFigure,
  routeMapGroups,
  type PrintSede,
} from "./PrintRouteMap";
import { formatDate, MONTH_NAMES } from "@/lib/routes";
import type { AgendaItem, AgendaPeriod, Unit } from "@/lib/types";
import {
  formatClock,
  scheduleLabel,
  WORK_HOURS,
  type PeriodSchedule,
} from "@/lib/schedule";

const MONTHS = MONTH_NAMES;

const STATUS_LABEL: Record<AgendaItem["status"], string> = {
  planejada: "○ planejada",
  concluida: "✓ concluída",
  atrasada: "▲ atrasada",
};

function weekdayLabel(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"][dow];
}

/** Tipo de serviço abreviado, mas legível na folha impressa. */
function shortServiceType(serviceType: string | null): string {
  const type = (serviceType ?? "").toLowerCase();
  if (type.includes("alarme") && type.includes("bomba")) return "Bombas + Alarme";
  if (type.includes("alarme")) return "Só alarme";
  if (type.includes("bomba")) return "Só bombas";
  if (type.includes("corta-fogo") || type.includes("porta")) return "Portas corta-fogo";
  return serviceType ?? "—";
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `≈${m}min`;
  return m ? `≈${h}h${String(m).padStart(2, "0")}` : `≈${h}h`;
}

interface Slot {
  period: AgendaPeriod;
  routeGroup: string;
  items: AgendaItem[];
}

interface DayPlan {
  date: string;
  slots: Slot[];
  units: number;
  minutes: number;
}

/**
 * Folha imprimível do planejamento mensal (aba Agenda): mapa de
 * rotas sozinho na primeira página e, a partir da segunda, a
 * agenda no modelo antigo de controle mensal (cabeçalho, dias de
 * rota com período, agrupamento, paradas na ordem, status e carga
 * estimada) — formato confirmado por Misael em 2026-12-30. Oculta na tela; só aparece na
 * impressão no modo "plan" (ver components/print.ts e o CSS
 * @media print em globals.css). Renderizada em portal direto no
 * body (components/Agenda.tsx): aninhada na tela, os ancestrais na
 * página padrão geravam uma primeira página em branco antes da
 * folha A4 nomeada.
 */
export function PrintPlan({
  items,
  units,
  year,
  month,
  available,
  perDayLoad,
  schedules,
  totalMinutes,
  today,
  title,
  responsible,
  sedeAddress,
  clientLabel,
  sede,
  mapImageUrl,
  groupOrder,
}: {
  items: AgendaItem[];
  units: Unit[];
  year: number;
  month: number;
  available: number;
  perDayLoad: Map<string, { units: number; minutes: number }>;
  /** Horário comercial estimado por "data:periodo" (lib/schedule.ts). */
  schedules: Map<string, PeriodSchedule>;
  totalMinutes: number;
  today: Date;
  title: string;
  responsible?: string;
  sedeAddress: string;
  clientLabel: (unit: {
    client: Unit["client"];
    name?: string;
    linkedGroup?: string | null;
    linkedName?: string | null;
  }) => string;
  /** Sede com coordenadas, para o mapa de rotas da primeira página. */
  sede: PrintSede;
  /** PNG do mapa com ruas já gerado, ou null p/ esquemático. */
  mapImageUrl?: string | null;
  /** Numeração estável dos agrupamentos (todas as unidades). */
  groupOrder?: Map<string, number>;
}) {
  const unitById = new Map(units.map((u) => [u.id, u]));
  const sorted = [...items].sort((a, b) => {
    if (a.plannedDate !== b.plannedDate) return a.plannedDate.localeCompare(b.plannedDate);
    if (a.period !== b.period) return a.period === "manha" ? -1 : 1;
    if (a.routeGroup !== b.routeGroup) return a.routeGroup.localeCompare(b.routeGroup);
    const orderA = unitById.get(a.unitId)?.sortOrder ?? 0;
    const orderB = unitById.get(b.unitId)?.sortOrder ?? 0;
    return orderA - orderB;
  });

  const days: DayPlan[] = [];
  for (const item of sorted) {
    let day = days[days.length - 1];
    if (!day || day.date !== item.plannedDate) {
      const load = perDayLoad.get(item.plannedDate);
      day = {
        date: item.plannedDate,
        slots: [],
        units: load?.units ?? 0,
        minutes: load?.minutes ?? 0,
      };
      days.push(day);
    }
    let slot = day.slots[day.slots.length - 1];
    if (!slot || slot.period !== item.period || slot.routeGroup !== item.routeGroup) {
      slot = { period: item.period, routeGroup: item.routeGroup, items: [] };
      day.slots.push(slot);
    }
    slot.items.push(item);
  }

  const monthLabel = `${MONTHS[month - 1]} de ${year}`;
  const plannedUnitIds = new Set(items.map((item) => item.unitId));
  const mapGroups = routeMapGroups(
    units.filter((unit) => plannedUnitIds.has(unit.id)),
    groupOrder,
  );
  const plannedDateByUnit = new Map(
    items.map((item) => [item.unitId, item.plannedDate]),
  );
  const generatedAt = formatDate(
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`,
  );

  return (
    <section className="print-plan" aria-hidden="true">

      {days.length > 0 && (
        <section className="pp-map-page">
          <h2>Mapa de rotas — Planejamento de manutenções de {monthLabel}</h2>
          <div className="pp-map-layout">
            <div className="pp-map-figure">
              <RouteMapFigure
                groups={mapGroups}
                sede={sede}
                mapImageUrl={mapImageUrl}
              />
            </div>
            <div className="pp-map-legend">
              {mapGroups.map((g) => (
                <div className="pp-legend-group" key={g.group}>
                  <p
                    className="pp-legend-head"
                    style={{ background: g.color }}
                  >
                    {g.index + 1}. {g.group} · {clientLabel(g.units[0])}
                  </p>
                  <ul>
                    {g.units.map((unit) => (
                      <li key={unit.id}>
                        <strong>{unit.name}</strong>
                        <span>
                          {plannedDateByUnit.get(unit.id)
                            ? formatDate(plannedDateByUnit.get(unit.id)!)
                            : ""}
                          {unit.lat === null || unit.lng === null
                            ? " · sem coordenadas no mapa"
                            : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <p className="pp-legend-sede">
                ★ {sede.label}: {sede.address}
              </p>
            </div>
          </div>
        </section>
      )}

      <header className="pp-head">
        <h1>
          <BrandMark size={26} /> {title} — Planejamento de manutenções de {monthLabel}
        </h1>
        <p>
          {responsible ? `${responsible} · ` : ""}
          Sede: {sedeAddress} · Capacidade: {available} colaborador
          {available > 1 ? "es" : ""} · Visitas {formatClock(WORK_HOURS.visitStart)}–
          {formatClock(WORK_HOURS.workdayEnd)} (almoço{" "}
          {formatClock(WORK_HOURS.lunchStart)}–{formatClock(WORK_HOURS.lunchEnd)},
          horários estimados) · Gerado em {generatedAt}
        </p>
      </header>

      {days.length === 0 ? (
        <p className="pp-empty">
          Sem planejamento para {monthLabel}. Gere o planejamento do mês na
          agenda antes de imprimir.
        </p>
      ) : (
        days.map((day) => (
          <section className="pp-day" key={day.date}>
            <div className="pp-day-head">
              <span>
                {formatDate(day.date)} · {weekdayLabel(day.date)}
              </span>
              <span className="pp-day-load">
                {day.units} unidade{day.units === 1 ? "" : "s"} · carga estimada{" "}
                {formatMinutes(day.minutes)}
                {(["manha", "tarde"] as const).map((period) => {
                  const schedule = schedules.get(`${day.date}:${period}`);
                  if (!schedule) return null;
                  return (
                    <span key={period}>
                      {" · "}
                      {period === "manha" ? "manhã" : "tarde"}{" "}
                      {scheduleLabel(schedule)}
                      {schedule.overflows
                        ? ` ⚠ após ${formatClock(WORK_HOURS.workdayEnd)}`
                        : ""}
                    </span>
                  );
                })}
              </span>
            </div>
            {day.slots.map((slot) => (
              <div className="pp-slot" key={`${slot.period}-${slot.routeGroup}`}>
                <div className="pp-slot-head">
                  <span className="pp-period">
                    {slot.period === "manha" ? "Manhã" : "Tarde"}
                    {(() => {
                      const schedule = schedules.get(
                        `${day.date}:${slot.period}`,
                      );
                      return schedule ? ` ${scheduleLabel(schedule)}` : "";
                    })()}
                  </span>
                  <strong>{slot.routeGroup}</strong>
                  <span className="pp-client">{clientLabel(slot.items[0])}</span>
                </div>
                <table className="pp-table">
                  <tbody>
                    {slot.items.map((item, index) => {
                      const unit = unitById.get(item.unitId);
                      return (
                        <tr key={item.id}>
                          <td className="pp-check">
                            <span className="pp-box">
                              {item.status === "concluida" ? "✓" : ""}
                            </span>
                          </td>
                          <td className="pp-stop">{index + 1}</td>
                          <td className="pp-unit">
                            <strong>{item.unitName}</strong>
                            {unit && (
                              <small>
                                {unit.address} · {unit.city}
                              </small>
                            )}
                            {item.notes && <small>Obs.: {item.notes}</small>}
                          </td>
                          <td className="pp-service">
                            {shortServiceType(unit?.serviceType ?? null)}
                          </td>
                          <td className={`pp-status pp-status-${item.status}`}>
                            {STATUS_LABEL[item.status]}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ))}
            <p className="pp-annotation">
              Anotações: ________________________________________________________________________
            </p>
          </section>
        ))
      )}

      <footer className="pp-foot">
        <p>
          Totais do mês: {days.length} dia{days.length === 1 ? "" : "s"} de rota ·{" "}
          {items.length} unidade{items.length === 1 ? "" : "s"} · carga estimada{" "}
          {formatMinutes(totalMinutes)} (deslocamento ida/volta à sede + atendimento
          pelos tempos médios por tipo de serviço informados em 30/12/2026:
          bombas+alarme 2h, só alarme 1h, só bombas 40 min, casos
          exclusivos 4h).
          Horários estimados dentro do horário comercial (visitas a partir
          das {formatClock(WORK_HOURS.visitStart)}, término até{" "}
          {formatClock(WORK_HOURS.workdayEnd)}, almoço{" "}
          {formatClock(WORK_HOURS.lunchStart)}–{formatClock(WORK_HOURS.lunchEnd)}).
        </p>
        <p>
          A execução das manutenções (checklist, fotos, assinaturas e relatório de
          campo) é registrada no Produttivo; esta folha é o planejamento e o
          controle de gestão.
        </p>
      </footer>
    </section>
  );
}
