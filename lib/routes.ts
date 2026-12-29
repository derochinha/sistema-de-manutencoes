import type { Unit } from "./types";

/** Nomes dos meses (minúsculos), compartilhados pelas telas e impressões. */
export const MONTH_NAMES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export const SEDE = "Rua Exemplo, 100, Centro, Belo Horizonte, MG";

/** Coordenadas fictícias da sede de exemplo, para o mapa impresso. */
export const SEDE_COORDS = { lat: -19.914, lng: -43.966 };

/** Grupo cuja rota termina na última parada (última parada). */
const TERMINA_NA_ULTIMA_PARADA = "Norte";

export function fullAddress(unit: Unit): string {
  return `${unit.address}, ${unit.city.replace("/MG", ", MG")}`;
}

function mapsDirectionsUrl(origin: string, destination: string, waypoints: string[]): string {
  const params = new URLSearchParams({
    api: "1",
    origin,
    destination,
    travelmode: "driving",
  });
  if (waypoints.length) params.set("waypoints", waypoints.join("|"));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * Rota completa de um agrupamento: sai da sede, passa pelas paradas na
 * ordem cadastrada e volta à sede — exceto Norte, que termina
 * no última parada da rota.
 */
export function groupRouteUrl(group: string, units: Unit[]): string {
  const stops = units.map(fullAddress);
  if (group === TERMINA_NA_ULTIMA_PARADA && stops.length > 1) {
    return mapsDirectionsUrl(SEDE, stops[stops.length - 1], stops.slice(0, -1));
  }
  return mapsDirectionsUrl(SEDE, SEDE, stops);
}

/** Rota individual: da sede até a unidade. */
export function unitRouteUrl(unit: Unit): string {
  return mapsDirectionsUrl(SEDE, fullAddress(unit), []);
}

export function whatsappShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/* ------------------------------------------------------------------ */
/* Situação da unidade (última visita, vencimento, pendências)         */
/* ------------------------------------------------------------------ */

export function lastVisitDate(unit: Unit): string | null {
  if (!unit.visits.length) return null;
  return unit.visits
    .map((v) => v.visitDate)
    .sort()
    .at(-1) as string;
}

export function addMonths(isoDate: string, months: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + months, day));
  // Corrige estouro de mês (ex.: 31/01 + 1 mês viraria 03/03).
  if (date.getUTCDate() !== day) date.setUTCDate(0);
  return date.toISOString().slice(0, 10);
}

export function nextDueDate(unit: Unit): string | null {
  const last = lastVisitDate(unit);
  return last ? addMonths(last, unit.frequencyMonths) : null;
}

export function visitedInMonth(unit: Unit, year: number, month: number): boolean {
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  return unit.visits.some((v) => v.visitDate.startsWith(prefix));
}

export function openPendencies(unit: Unit) {
  return unit.pendencies.filter((p) => p.status === "open");
}

/** Vencida ou vencendo até o fim do mês corrente (e sem visita neste mês). */
export function isDue(unit: Unit, today: Date): boolean {
  if (visitedInMonth(unit, today.getFullYear(), today.getMonth() + 1)) return false;
  const due = nextDueDate(unit);
  if (!due) return true; // nunca visitada
  const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  return due <= endOfMonth.toISOString().slice(0, 10);
}

export function formatDate(isoDate: string | null): string {
  if (!isoDate) return "—";
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

export function unitStatusText(unit: Unit, today: Date): string {
  const last = lastVisitDate(unit);
  const due = nextDueDate(unit);
  if (!last) return "sem visita registrada";
  const visited = visitedInMonth(unit, today.getFullYear(), today.getMonth() + 1);
  const base = `última visita em ${formatDate(last)}`;
  if (visited) return `${base} · visitada neste mês`;
  return due ? `${base} · vence em ${formatDate(due)}` : base;
}

/* ------------------------------------------------------------------ */
/* Mensagens prontas para o WhatsApp                                   */
/* ------------------------------------------------------------------ */

export function groupWhatsappMessage(
  group: string,
  units: Unit[],
  today: Date,
): string {
  const lines: string[] = [`*Rota ${group}*`];
  const note = units[0]?.routeNote;
  if (note) lines.push(note);
  lines.push("");
  units.forEach((unit, index) => {
    lines.push(`${index + 1}. *${unit.name}* — ${fullAddress(unit)}`);
    lines.push(`   ${unitStatusText(unit, today)}`);
    for (const pendency of openPendencies(unit)) {
      lines.push(`   Pendência: ${pendency.description}`);
    }
  });
  lines.push("", `Rota no Google Maps: ${groupRouteUrl(group, units)}`);
  return lines.join("\n");
}

export function allRoutesWhatsappMessage(
  groups: { group: string; units: Unit[] }[],
  today: Date,
): string {
  return groups
    .map(({ group, units }) => groupWhatsappMessage(group, units, today))
    .join("\n\n——————————\n\n");
}

export function unitWhatsappMessage(unit: Unit, today: Date): string {
  const lines = [
    `*${unit.name}* (${unit.routeGroup})`,
    fullAddress(unit),
    unitStatusText(unit, today),
  ];
  for (const pendency of openPendencies(unit)) {
    lines.push(`Pendência: ${pendency.description}`);
  }
  lines.push("", `Rota no Google Maps: ${unitRouteUrl(unit)}`);
  return lines.join("\n");
}
