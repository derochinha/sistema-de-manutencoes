import { workdaysOfFirstTwoWeeks } from "./agenda";
import { addMonths, lastVisitDate } from "./routes";
import type { AgendaItem, Unit } from "./types";

/**
 * Planejamento anual (2026-12-30): para cada unidade, os 12 meses do
 * ano com a visita prevista conforme a periodicidade.
 *
 * Fonte de cada mês, nesta ordem:
 * 1. "realizada" — visita confirmada registrada naquele mês;
 * 2. "planejada" — item real da agenda mensal já gerada/editada;
 * 3. "projetada" — projeção pela periodicidade a partir da última
 *    visita/planejamento conhecido, na janela da primeira/segunda
 *    semana (a data exata só existe quando o mês é planejado);
 * 4. "sem-visita" — mês passado sem visita nem planejamento, ou mês
 *    em que a periodicidade não prevê visita (ex.: trimestral).
 *
 * A projeção nunca inventa dia exato: mostra a janela prevista
 * (primeiro e último dia útil das duas primeiras semanas).
 */

export type AnnualEntryKind =
  | "realizada"
  | "planejada"
  | "projetada"
  | "sem-visita";

export interface AnnualEntry {
  /** Mês 1–12. */
  month: number;
  kind: AnnualEntryKind;
  /** Datas reais (visita/planejamento) AAAA-MM-DD, quando existem. */
  dates: string[];
  /** Janela prevista da projeção (primeira/segunda semana). */
  windowStart: string | null;
  windowEnd: string | null;
  /** Período do item planejado, quando único. */
  period: "manha" | "tarde" | null;
}

export interface AnnualUnitPlan {
  unit: Unit;
  entries: AnnualEntry[];
  /** Total de visitas previstas/realizadas no ano. */
  total: number;
}

function monthPrefix(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}-`;
}

function endOfMonthIso(year: number, month: number): string {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
}

export function buildAnnualPlan(
  units: Unit[],
  yearItems: AgendaItem[],
  year: number,
  todayIso: string,
): AnnualUnitPlan[] {
  const itemsByUnitMonth = new Map<string, AgendaItem[]>();
  for (const item of yearItems) {
    const key = `${item.unitId}:${item.plannedDate.slice(0, 7)}`;
    const list = itemsByUnitMonth.get(key) ?? [];
    list.push(item);
    itemsByUnitMonth.set(key, list);
  }

  return units.map((unit) => {
    const frequency = Math.max(1, unit.frequencyMonths || 1);
    // Âncora da projeção: última visita conhecida (qualquer ano) +
    // periodicidade. Sem visita, vence já no primeiro mês do ano
    // exibido (ou no mês corrente, se o ano exibido é o atual).
    const lastVisit = lastVisitDate(unit);
    let nextDue = lastVisit
      ? addMonths(lastVisit, frequency)
      : `${year}-01-01`;

    const entries: AnnualEntry[] = [];
    for (let month = 1; month <= 12; month++) {
      const prefix = monthPrefix(year, month);
      const visits = unit.visits
        .map((v) => v.visitDate)
        .filter((d) => d.startsWith(prefix))
        .sort();
      const planned = (
        itemsByUnitMonth.get(`${unit.id}:${prefix.slice(0, 7)}`) ?? []
      ).sort((a, b) => a.plannedDate.localeCompare(b.plannedDate));

      if (visits.length > 0) {
        entries.push({
          month,
          kind: "realizada",
          dates: visits,
          windowStart: null,
          windowEnd: null,
          period: null,
        });
        nextDue = addMonths(visits[visits.length - 1], frequency);
        continue;
      }
      if (planned.length > 0) {
        const periods = new Set(planned.map((i) => i.period));
        entries.push({
          month,
          kind: "planejada",
          dates: planned.map((i) => i.plannedDate),
          windowStart: null,
          windowEnd: null,
          period: periods.size === 1 ? planned[0].period : null,
        });
        nextDue = addMonths(planned[planned.length - 1].plannedDate, frequency);
        continue;
      }
      const monthEnd = endOfMonthIso(year, month);
      const isPastMonth = monthEnd < todayIso;
      if (nextDue <= monthEnd && !isPastMonth) {
        const window = workdaysOfFirstTwoWeeks(year, month);
        entries.push({
          month,
          kind: "projetada",
          dates: [],
          windowStart: window[0] ?? `${prefix}01`,
          windowEnd: window[window.length - 1] ?? monthEnd,
          period: null,
        });
        // Próxima projeção conta da janela deste mês.
        nextDue = addMonths(`${prefix}01`, frequency);
        continue;
      }
      entries.push({
        month,
        kind: "sem-visita",
        dates: [],
        windowStart: null,
        windowEnd: null,
        period: null,
      });
      // Mês passado sem registro não empurra a projeção: o
      // vencimento continua devido no mês corrente/futuro.
    }
    return {
      unit,
      entries,
      total: entries.filter((e) => e.kind !== "sem-visita").length,
    };
  });
}

export const ANNUAL_KIND_LABEL: Record<AnnualEntryKind, string> = {
  realizada: "✓ realizada",
  planejada: "○ planejada",
  projetada: "◌ projetada",
  "sem-visita": "—",
};
