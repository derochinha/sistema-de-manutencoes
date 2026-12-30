/**
 * Exportação da agenda para calendários externos (Google Agenda,
 * Outlook, Apple) sem OAuth — pedido de Misael em 2026-12-29.
 *
 * Duas formas práticas:
 * 1. Arquivo .ics do mês (GET /api/agenda/export?month=AAAA-MM, com
 *    login): importar no Google Agenda em Configurações → Importar.
 *    É uma "foto" do mês: se o planejamento mudar, exportar e
 *    importar de novo (UIDs estáveis por data/período/rota ajudam
 *    clientes que atualizam em vez de duplicar).
 * 2. Link "Adicionar ao Google Agenda" por rota/período (URL
 *    template do Google Calendar), para adicionar um dia específico
 *    sem importar o mês todo.
 *
 * Evolução possível (não implementada): assinatura automática via
 * feed .ics com token secreto (o Google Agenda assina a URL e
 * atualiza sozinho) ou sincronização OAuth de mão dupla. A foto
 * .ics + link por dia cobre o uso atual sem guardar credenciais.
 *
 * Um evento por rota/período, com os horários estimados de
 * lib/schedule.ts (manhã a partir das 08:00, tarde a partir das
 * 13:00 ou do fim da manhã, almoço pulado, equipe mínima por
 * unidade e técnicos de cada dia). Fuso America/Sao_Paulo.
 */

import { groupTasks } from "./agenda";
import { dayTeamSchedules, formatClock, type TeamTask } from "./schedule";
import type { AgendaItem, AgendaPeriod, Unit } from "./types";

export interface CalendarEvent {
  /** UID estável: mesma rota/data/período gera o mesmo UID. */
  uid: string;
  date: string; // AAAA-MM-DD
  period: AgendaPeriod;
  routeGroup: string;
  title: string;
  /** Início/fim estimados em minutos desde a meia-noite (fuso SP). */
  startMinutes: number;
  endMinutes: number;
  location: string;
  description: string;
  unitNames: string[];
}

function slug(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Monta os eventos do mês a partir dos itens da agenda e dos
 * cadastros. Rotas em paralelo no mesmo período viram eventos
 * separados com a mesma janela estimada do período.
 */
export function buildCalendarEvents(
  items: AgendaItem[],
  units: Unit[],
  collaborators: number,
  dayTechnicians: Record<string, number> = {},
): CalendarEvent[] {
  const unitById = new Map(units.map((u) => [u.id, u]));

  // Tarefas por data/período (unidades inteiras com equipe mínima
  // + deslocamento por agrupamento) para o horário estimado, mesma
  // conta da tela da agenda e dos técnicos de cada dia.
  const groupUnits = new Map<string, Unit[]>();
  for (const item of items) {
    const unit = unitById.get(item.unitId);
    if (!unit) continue;
    const key = `${item.plannedDate}:${item.period}:${item.routeGroup}`;
    const list = groupUnits.get(key) ?? [];
    list.push(unit);
    groupUnits.set(key, list);
  }
  const tasksPerPeriod = new Map<string, TeamTask[]>();
  for (const [key, list] of groupUnits) {
    const periodKey = key.split(":").slice(0, 2).join(":");
    tasksPerPeriod.set(periodKey, [
      ...(tasksPerPeriod.get(periodKey) ?? []),
      ...groupTasks(list),
    ]);
  }
  const schedules = new Map<string, { start: number; end: number }>();
  const dates = [...new Set(items.map((i) => i.plannedDate))];
  for (const date of dates) {
    const day = dayTeamSchedules(
      tasksPerPeriod.get(`${date}:manha`) ?? [],
      tasksPerPeriod.get(`${date}:tarde`) ?? [],
      dayTechnicians[date] ?? collaborators,
    );
    for (const schedule of [day.manha, day.tarde]) {
      if (schedule) {
        schedules.set(`${date}:${schedule.period}`, {
          start: schedule.start,
          end: schedule.end,
        });
      }
    }
  }

  // Agrupa por data/período/rota, mantendo a ordem dos itens
  // (que já vem por data, período e sort_order do cadastro).
  const groups = new Map<string, AgendaItem[]>();
  for (const item of items) {
    const key = `${item.plannedDate}:${item.period}:${item.routeGroup}`;
    const list = groups.get(key) ?? [];
    list.push(item);
    groups.set(key, list);
  }

  const events: CalendarEvent[] = [];
  for (const [key, groupItems] of groups) {
    const [date, period, ...rest] = key.split(":");
    const routeGroup = rest.join(":");
    const schedule = schedules.get(`${date}:${period}`) ?? {
      start: period === "manha" ? 8 * 60 : 13 * 60,
      end: period === "manha" ? 12 * 60 : 16 * 60 + 24,
    };
    const firstUnit = unitById.get(groupItems[0].unitId);
    const location = firstUnit
      ? `${firstUnit.name} — ${firstUnit.address}, ${firstUnit.city}`
      : "Belo Horizonte e região";
    const lines = groupItems.map((item, index) => {
      const unit = unitById.get(item.unitId);
      const parts = [`${index + 1}. ${item.unitName}`];
      if (unit?.address) parts.push(`${unit.address}, ${unit.city}`);
      if (unit?.serviceType) parts.push(unit.serviceType);
      if (unit?.heavy) parts.push("unidade pesada (muitos dispositivos)");
      if (item.notes) parts.push(`obs.: ${item.notes}`);
      return parts.join(" — ");
    });
    const description = [
      `Rota ${routeGroup} (${period === "manha" ? "manhã" : "tarde"}), ` +
        `horário estimado ${formatClock(schedule.start)}–${formatClock(schedule.end)} ` +
        "(estimativa a partir da carga; visitas em horário comercial, " +
        "almoço 12:00–13:00).",
      "",
      "Unidades na ordem:",
      ...lines,
      "",
      "Execução e relatório de campo no Produttivo; este evento é o " +
        "planejamento de gestão do Sistema de Manutenções.",
    ].join("\n");
    events.push({
      uid: `manutencoes-jumper-${date}-${period}-${slug(routeGroup)}@sistema-manutencoes`,
      date,
      period: period as AgendaPeriod,
      routeGroup,
      title:
        `Manutenções Jumper — ${routeGroup} ` +
        `(${groupItems.length} unidade${groupItems.length > 1 ? "s" : ""})`,
      startMinutes: schedule.start,
      endMinutes: schedule.end,
      location,
      description,
      unitNames: groupItems.map((i) => i.unitName),
    });
  }
  events.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.startMinutes - b.startMinutes ||
      a.routeGroup.localeCompare(b.routeGroup),
  );
  return events;
}

/* ------------------------------------------------------------------ */
/* .ics (RFC 5545)                                                     */
/* ------------------------------------------------------------------ */

function icsEscape(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Dobra linhas em até 75 octetos (continuação com espaço inicial). */
function foldLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let currentBytes = 0;
  for (const char of line) {
    const charBytes = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74;
    if (currentBytes + charBytes > limit) {
      parts.push(current);
      current = char;
      currentBytes = charBytes;
    } else {
      current += char;
      currentBytes += charBytes;
    }
  }
  if (current) parts.push(current);
  return parts.join("\r\n ");
}

function localStamp(date: string, minutes: number): string {
  const [y, m, d] = date.split("-");
  const total = Math.round(minutes);
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `${y}${m}${d}T${hh}${mm}00`;
}

function utcStamp(now: Date): string {
  return now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

// America/Sao_Paulo é UTC-03:00 o ano todo desde 2019 (sem horário
// de verão), então um VTIMEZONE fixo basta.
const VTIMEZONE = [
  "BEGIN:VTIMEZONE",
  "TZID:America/Sao_Paulo",
  "BEGIN:STANDARD",
  "DTSTART:19700101T000000",
  "TZOFFSETFROM:-0300",
  "TZOFFSETTO:-0300",
  "TZNAME:-03",
  "END:STANDARD",
  "END:VTIMEZONE",
];

export function buildIcs(events: CalendarEvent[], now = new Date()): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sistema de Manutencoes Jumper//Agenda//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Manutenções Jumper",
    "X-WR-TIMEZONE:America/Sao_Paulo",
    ...VTIMEZONE,
  ];
  for (const event of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.uid}`,
      `DTSTAMP:${utcStamp(now)}`,
      `DTSTART;TZID=America/Sao_Paulo:${localStamp(event.date, event.startMinutes)}`,
      `DTEND;TZID=America/Sao_Paulo:${localStamp(event.date, event.endMinutes)}`,
      `SUMMARY:${icsEscape(event.title)}`,
      `LOCATION:${icsEscape(event.location)}`,
      `DESCRIPTION:${icsEscape(event.description)}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

/* ------------------------------------------------------------------ */
/* Link "Adicionar ao Google Agenda" (URL template)                    */
/* ------------------------------------------------------------------ */

/** Converte data + minutos (fuso SP, UTC-3) para carimbo UTC do Google. */
function googleStamp(date: string, minutes: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const utc = new Date(
    Date.UTC(y, m - 1, d) + (Math.round(minutes) + 3 * 60) * 60000,
  );
  return utc.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export function googleCalendarUrl(event: CalendarEvent): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${googleStamp(event.date, event.startMinutes)}/${googleStamp(event.date, event.endMinutes)}`,
    details: event.description,
    location: event.location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
