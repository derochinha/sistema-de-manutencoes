/**
 * Horário comercial das visitas (regra pedida por Misael em 2026-12-29).
 *
 * Premissas (parâmetros ajustáveis aqui, num lugar só):
 * - Expediente da Jumper: 07:00–16:24.
 * - Janela de visitas: 08:00–16:24 — as visitas geralmente ocorrem a
 *   partir das 8h, então o planejamento nunca começa atendimento
 *   antes disso nem termina depois das 16:24.
 * - Intervalo de almoço padrão 12:00–13:00 (1h, CLT): nenhum
 *   atendimento é agendado dentro dele; se a carga de um período
 *   atravessar o almoço, a estimativa de término pula o intervalo
 *   (a visita pausa e retoma às 13:00).
 * - Períodos da agenda: manhã começa às 08:00; tarde começa às 13:00
 *   (após o almoço) ou quando a manhã estimada terminar, o que for
 *   mais tarde — mesma equipe, sem sobreposição.
 * - A carga estimada do período (deslocamento + atendimento) é
 *   dividida entre os colaboradores disponíveis (parâmetro de
 *   capacidade, sem nomes), em paralelo. São estimativas até os
 *   tempos médios de atendimento (2026-12-30) e do cadastro.
 */

export type SchedulePeriod = "manha" | "tarde";

/** Parâmetros de horário, em minutos desde a meia-noite. */
export const WORK_HOURS = {
  /** Início do expediente da Jumper (07:00). */
  workdayStart: 7 * 60,
  /** Visitas só a partir das 08:00. */
  visitStart: 8 * 60,
  /** Fim do expediente / última visita termina até 16:24. */
  workdayEnd: 16 * 60 + 24,
  /** Almoço padrão 12:00–13:00 (1h, CLT) — ajustável. */
  lunchStart: 12 * 60,
  lunchEnd: 13 * 60,
} as const;

/** Minutos úteis de visita no dia (08:00–16:24 menos o almoço). */
export const VISIT_DAY_MINUTES =
  WORK_HOURS.workdayEnd -
  WORK_HOURS.visitStart -
  (WORK_HOURS.lunchEnd - WORK_HOURS.lunchStart); // 444

/** Janela nominal de cada período, sem atravessar o almoço. */
export const PERIOD_WINDOW_MINUTES: Record<SchedulePeriod, number> = {
  manha: WORK_HOURS.lunchStart - WORK_HOURS.visitStart, // 240 (08:00–12:00)
  tarde: WORK_HOURS.workdayEnd - WORK_HOURS.lunchEnd, // 204 (13:00–16:24)
};

/** "08:00", "16:24" a partir de minutos desde a meia-noite. */
export function formatClock(minutes: number): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Soma minutos de trabalho a um horário de início, pulando o almoço:
 * se o intervalo atravessar 12:00–13:00, o término cai depois das
 * 13:00 pelo tempo que faltava. Início dentro do almoço é empurrado
 * para as 13:00.
 */
export function addWorkingMinutes(start: number, minutes: number): number {
  let cursor = start;
  let remaining = Math.max(0, minutes);
  if (cursor >= WORK_HOURS.lunchStart && cursor < WORK_HOURS.lunchEnd) {
    cursor = WORK_HOURS.lunchEnd;
  }
  if (cursor < WORK_HOURS.lunchStart) {
    const untilLunch = WORK_HOURS.lunchStart - cursor;
    if (remaining <= untilLunch) return cursor + remaining;
    remaining -= untilLunch;
    cursor = WORK_HOURS.lunchEnd;
  }
  return cursor + remaining;
}

export interface PeriodSchedule {
  period: SchedulePeriod;
  /** Início estimado (minutos desde a meia-noite). */
  start: number;
  /** Término estimado, já pulando o almoço se atravessar. */
  end: number;
  /** Carga total do período (deslocamento + atendimento), em minutos. */
  loadMinutes: number;
  /** Tempo decorrido estimado: carga dividida entre os colaboradores. */
  elapsedMinutes: number;
  /** Termina depois das 16:24 (fora do horário comercial). */
  overflows: boolean;
  /** Começa antes das 8h (não deve ocorrer no automático). */
  startsEarly: boolean;
}

/**
 * Horário estimado de um período a partir da carga total e do nº de
 * colaboradores (capacidade em paralelo). `morningEnd` é o término
 * estimado da manhã do mesmo dia: a tarde não começa antes dele nem
 * antes das 13:00.
 */
export function periodSchedule(
  period: SchedulePeriod,
  loadMinutes: number,
  collaborators: number,
  morningEnd?: number,
): PeriodSchedule {
  const capacity = Math.max(1, Math.floor(collaborators) || 1);
  const elapsedMinutes = Math.ceil(Math.max(0, loadMinutes) / capacity);
  const start =
    period === "manha"
      ? WORK_HOURS.visitStart
      : Math.max(WORK_HOURS.lunchEnd, morningEnd ?? WORK_HOURS.lunchEnd);
  const end = addWorkingMinutes(start, elapsedMinutes);
  return {
    period,
    start,
    end,
    loadMinutes,
    elapsedMinutes,
    overflows: end > WORK_HOURS.workdayEnd,
    startsEarly: start < WORK_HOURS.visitStart,
  };
}

/**
 * Horários estimados dos dois períodos de um dia. A tarde é calculada
 * depois da manhã porque pode ser empurrada pelo término dela.
 * Período sem carga retorna null.
 */
export function daySchedules(
  morningLoadMinutes: number,
  afternoonLoadMinutes: number,
  collaborators: number,
): { manha: PeriodSchedule | null; tarde: PeriodSchedule | null } {
  const manha =
    morningLoadMinutes > 0
      ? periodSchedule("manha", morningLoadMinutes, collaborators)
      : null;
  const tarde =
    afternoonLoadMinutes > 0
      ? periodSchedule(
          "tarde",
          afternoonLoadMinutes,
          collaborators,
          manha?.end,
        )
      : null;
  return { manha, tarde };
}

/** Rótulo "≈08:00–11:05" para exibição. */
export function scheduleLabel(schedule: PeriodSchedule): string {
  return `≈${formatClock(schedule.start)}–${formatClock(schedule.end)}`;
}

/** Tarefa com equipe mínima: ocupa `technicians` técnicos por `minutes`. */
export interface TeamTask {
  minutes: number;
  technicians: number;
}

/**
 * Tempo decorrido (minutos úteis) para executar as tarefas com
 * `technicians` técnicos disponíveis, respeitando a equipe mínima de
 * cada tarefa (2026-12-30): bombas+alarme e alarme apenas ocupam
 * 2 técnicos pelo tempo médio inteiro (no alarme, um aciona os
 * dispositivos enquanto o outro monitora a central); bombas apenas
 * ocupa 1. Simulação gulosa: tarefas de maior equipe primeiro, cada
 * uma começa quando há técnicos livres suficientes. Retorna Infinity
 * se alguma tarefa exige mais técnicos do que há disponíveis.
 */
export function simulateTeamTasks(
  tasks: TeamTask[],
  technicians: number,
): number {
  const available = Math.max(0, Math.floor(technicians) || 0);
  if (tasks.length === 0) return 0;
  if (available === 0) return Number.POSITIVE_INFINITY;
  const freeAt = new Array<number>(available).fill(0);
  const sorted = [...tasks].sort(
    (a, b) => b.technicians - a.technicians || b.minutes - a.minutes,
  );
  let finish = 0;
  for (const task of sorted) {
    const need = Math.max(1, Math.floor(task.technicians) || 1);
    if (need > available) return Number.POSITIVE_INFINITY;
    const order = freeAt
      .map((time, index) => ({ time, index }))
      .sort((a, b) => a.time - b.time);
    const chosen = order.slice(0, need);
    const start = Math.max(...chosen.map((c) => c.time));
    const end = start + Math.max(0, task.minutes);
    for (const c of chosen) freeAt[c.index] = end;
    finish = Math.max(finish, end);
  }
  return finish;
}

/**
 * Horários estimados do dia a partir das tarefas de cada período e
 * dos técnicos disponíveis NAQUELE dia. Sem revisita: o dia só é
 * viável se tudo terminar até as 16:24 (444 min úteis).
 */
export function dayTeamSchedules(
  morningTasks: TeamTask[],
  afternoonTasks: TeamTask[],
  technicians: number,
): { manha: PeriodSchedule | null; tarde: PeriodSchedule | null } {
  const make = (
    period: SchedulePeriod,
    tasks: TeamTask[],
    startOffset: number,
  ): PeriodSchedule | null => {
    if (tasks.length === 0) return null;
    const elapsed = simulateTeamTasks(tasks, technicians);
    const load = tasks.reduce((sum, t) => sum + t.minutes, 0);
    const start =
      period === "manha"
        ? WORK_HOURS.visitStart
        : addWorkingMinutes(WORK_HOURS.visitStart, startOffset);
    const end = Number.isFinite(elapsed)
      ? addWorkingMinutes(start, elapsed)
      : WORK_HOURS.workdayEnd + 1;
    return {
      period,
      start,
      end,
      loadMinutes: load,
      elapsedMinutes: Number.isFinite(elapsed) ? elapsed : load,
      overflows: !Number.isFinite(elapsed) || end > WORK_HOURS.workdayEnd,
      startsEarly: false,
    };
  };
  const manha = make("manha", morningTasks, 0);
  const morningElapsed = simulateTeamTasks(morningTasks, technicians);
  // Tarde começa às 13:00 (offset 240 min úteis) ou quando a manhã
  // terminar, o que for mais tarde.
  const afternoonOffset = Math.max(
    PERIOD_WINDOW_MINUTES.manha,
    Number.isFinite(morningElapsed) ? morningElapsed : PERIOD_WINDOW_MINUTES.manha,
  );
  const tarde = make("tarde", afternoonTasks, afternoonOffset);
  return { manha, tarde };
}
