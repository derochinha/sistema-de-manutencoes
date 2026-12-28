import { cleanText } from "./http";
import type { AgendaPeriod } from "./types";

/** Valida "AAAA-MM" e devolve [ano, mês] ou null. */
export function parseMonth(value: unknown): [number, number] | null {
  if (typeof value !== "string") return null;
  const match = value.match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (year < 2020 || year > 2100 || month < 1 || month > 12) return null;
  return [year, month];
}

export function parseDate(value: unknown): string | null {
  const text = cleanText(value, 10);
  if (!text || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const date = new Date(`${text}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10) === text ? text : null;
}

export function parsePeriod(value: unknown): AgendaPeriod | null {
  return value === "manha" || value === "tarde" ? value : null;
}
