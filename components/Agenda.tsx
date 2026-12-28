"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./api";
import { formatDate } from "@/lib/routes";
import type { AgendaItem, AgendaPeriod, Collaborator, Unit } from "@/lib/types";

const MONTHS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];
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

function weekdayLabel(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][dow];
}

const STATUS_LABEL: Record<AgendaItem["status"], string> = {
  planejada: "planejada",
  concluida: "concluída",
  atrasada: "atrasada",
};
const STATUS_CLASS: Record<AgendaItem["status"], string> = {
  planejada: "neutral",
  concluida: "ok",
  atrasada: "danger",
};

interface AgendaProps {
  units: Unit[];
  today: Date;
  notify: (message: string) => void;
  clientLabel: (unit: { client: Unit["client"] }) => string;
  isAdmin: boolean;
}

type Sheet =
  | { kind: "edit"; item: AgendaItem }
  | { kind: "add" }
  | { kind: "move-group"; routeGroup: string; date: string; period: AgendaPeriod }
  | null;

export function Agenda({ units, today, notify, clientLabel, isAdmin }: AgendaProps) {
  // No fim do mês, já abre no mês seguinte (planejamento).
  const initial = useMemo<[number, number]>(() => {
    const y = today.getFullYear();
    const m = today.getMonth() + 1;
    return today.getDate() >= 25 ? shiftMonth(y, m, 1) : [y, m];
  }, [today]);
  const [[year, month], setYearMonth] = useState(initial);
  const [items, setItems] = useState<AgendaItem[] | null>(null);
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [available, setAvailable] = useState(2);
  const [newCollaborator, setNewCollaborator] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [busy, setBusy] = useState(false);

  // Formulário do sheet
  const [formUnitId, setFormUnitId] = useState<number>(units[0]?.id ?? 0);
  const [formDate, setFormDate] = useState("");
  const [formPeriod, setFormPeriod] = useState<AgendaPeriod>("manha");
  const [formNotes, setFormNotes] = useState("");
  const [formCollaboratorId, setFormCollaboratorId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{
        items: AgendaItem[];
        collaborators: Collaborator[];
        availableCollaborators: number;
      }>(`/api/agenda?month=${monthKey(year, month)}`);
      setItems(data.items);
      setCollaborators(data.collaborators);
      setAvailable(data.availableCollaborators);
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

  const byDay = useMemo(() => {
    const map = new Map<string, AgendaItem[]>();
    for (const item of items ?? []) {
      const list = map.get(item.plannedDate) ?? [];
      list.push(item);
      map.set(item.plannedDate, list);
    }
    return map;
  }, [items]);

  const counts = useMemo(() => {
    const list = items ?? [];
    return {
      total: list.length,
      done: list.filter((i) => i.status === "concluida").length,
      late: list.filter((i) => i.status === "atrasada").length,
    };
  }, [items]);

  const capacity = useMemo(() => {
    const list = items ?? [];
    const routeDays = new Set(list.map((i) => i.plannedDate)).size;
    const unitById = new Map(units.map((u) => [u.id, u]));
    const perCollaborator = new Map<string, { units: number; minutes: number }>();
    const seenGroupDay = new Set<string>();
    for (const item of list) {
      const name = item.collaboratorName ?? "Sem responsável";
      const entry = perCollaborator.get(name) ?? { units: 0, minutes: 0 };
      entry.units += 1;
      const unit = unitById.get(item.unitId);
      entry.minutes += unit?.serviceMinutes ?? 40;
      const groupKey = `${item.plannedDate}:${item.routeGroup}:${name}`;
      if (!seenGroupDay.has(groupKey)) {
        seenGroupDay.add(groupKey);
        const note = unit?.routeNote ?? "";
        const h = note.match(/(\d+)\s*h\s*(\d+)?/);
        const m = note.match(/(\d+)\s*min/);
        entry.minutes += h
          ? Number(h[1]) * 60 + Number(h[2] ?? 0)
          : m
            ? Number(m[1])
            : 45;
      }
      perCollaborator.set(name, entry);
    }
    return { routeDays, perCollaborator: [...perCollaborator.entries()] };
  }, [items, units]);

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

  async function run(action: () => Promise<void>, message: string) {
    setBusy(true);
    try {
      await action();
      setSheet(null);
      await load();
      notify(message);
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
    setFormCollaboratorId(item.collaboratorId);
    setSheet({ kind: "edit", item });
  }

  function openAdd() {
    setFormUnitId(units[0]?.id ?? 0);
    setFormDate(selectedDay ?? `${year}-${pad(month)}-01`);
    setFormPeriod("manha");
    setFormNotes("");
    setFormCollaboratorId(collaborators.find((c) => c.active)?.id ?? null);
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

  async function generate() {
    const ok = window.confirm(
      `Gerar o planejamento automático de ${MONTHS[month - 1]}/${year}?\n\n` +
        "Os itens automáticos do mês são refeitos. Itens que você editou " +
        "ou adicionou à mão são preservados.",
    );
    if (!ok) return;
    await run(async () => {
      const result = await api<{ created: number; preservedManual: number }>(
        "/api/agenda/generate",
        { method: "POST", body: { month: monthKey(year, month) } },
      );
      notify(
        `Planejamento gerado: ${result.created} itens` +
          (result.preservedManual
            ? `, ${result.preservedManual} manuais preservados.`
            : "."),
      );
    }, "Planejamento atualizado.");
  }

  return (
    <section aria-label="Agenda mensal">
      <div className="card agenda-head">
        <div className="agenda-nav">
          <button
            className="btn small"
            type="button"
            aria-label="Mês anterior"
            onClick={() => setYearMonth(shiftMonth(year, month, -1))}
          >
            ‹
          </button>
          <h2>
            {MONTHS[month - 1]} de {year}
          </h2>
          <button
            className="btn small"
            type="button"
            aria-label="Próximo mês"
            onClick={() => setYearMonth(shiftMonth(year, month, 1))}
          >
            ›
          </button>
          <span className="spacer" />
          <span className="note">
            {counts.total} planejadas · {counts.done} concluídas
            {counts.late > 0 ? ` · ${counts.late} atrasadas` : ""}
          </span>
        </div>
        <div className="group-actions">
          <button className="btn primary small" type="button" onClick={generate} disabled={busy}>
            Gerar planejamento do mês
          </button>
          <button className="btn small" type="button" onClick={openAdd} disabled={busy}>
            Adicionar unidade
          </button>
          {selectedDay && (
            <button className="btn small" type="button" onClick={() => setSelectedDay(null)}>
              Ver o mês todo
            </button>
          )}
        </div>
        <div className="agenda-team">
          <label className="field agenda-available">
            <span>Colaboradores disponíveis</span>
            <span className="stepper">
              <button
                className="btn small"
                type="button"
                aria-label="Diminuir colaboradores"
                disabled={busy || available <= 1}
                onClick={() => void changeAvailable(available - 1)}
              >
                −
              </button>
              <strong>{available}</strong>
              <button
                className="btn small"
                type="button"
                aria-label="Aumentar colaboradores"
                disabled={busy || available >= 20}
                onClick={() => void changeAvailable(available + 1)}
              >
                +
              </button>
            </span>
          </label>
          <div className="agenda-team-list">
            {collaborators.map((collaborator, index) => (
              <span
                key={collaborator.id}
                className={`badge ${collaborator.active && index < available ? "ok" : "neutral"}`}
              >
                {collaborator.name}
                {!collaborator.active ? " (inativo)" : index >= available ? " (fora do mês)" : ""}
              </span>
            ))}
          </div>
          {isAdmin && (
            <form
              className="agenda-add-collab"
              onSubmit={(event) => {
                event.preventDefault();
                if (!newCollaborator.trim()) return;
                void run(async () => {
                  await api("/api/collaborators", {
                    method: "POST",
                    body: { name: newCollaborator.trim() },
                  });
                  setNewCollaborator("");
                }, "Colaborador adicionado à equipe.");
              }}
            >
              <input
                value={newCollaborator}
                onChange={(e) => setNewCollaborator(e.target.value)}
                placeholder="Nome do novo colaborador"
                aria-label="Nome do novo colaborador"
              />
              <button className="btn small" type="submit" disabled={busy}>
                Adicionar à equipe
              </button>
            </form>
          )}
          <p className="note agenda-capacity">
            Capacidade do mês: {available} colaborador{available > 1 ? "es" : ""} ·{" "}
            {capacity.routeDays} dia{capacity.routeDays === 1 ? "" : "s"} de rota
            {capacity.perCollaborator.length > 0 &&
              " · " +
                capacity.perCollaborator
                  .map(
                    ([name, load]) =>
                      `${name}: ${load.units} unidades, ≈${Math.round(load.minutes / 60)}h estimadas`,
                  )
                  .join(" · ")}
            . Ao mudar o nº de colaboradores, gere o planejamento de novo para o
            plano se adaptar (itens manuais são preservados).
          </p>
        </div>
        <details className="agenda-rules">
          <summary>Como o planejamento automático funciona</summary>
          <ul>
            <li>Só dias úteis (seg–sex), fora dos feriados nacionais.</li>
            <li>Um agrupamento de rota por responsável, todas as paradas na mesma data e período. Com mais colaboradores, rotas em paralelo no mesmo dia e mês mais compacto; com 1, os dias se espalham mais. A carga é equilibrada entre a equipe.</li>
            <li>Período conforme o “melhor horário” do cadastro; sem preenchimento, alterna manhã/tarde, com os grupos mais pesados de manhã.</li>
            <li>Carga estimada: deslocamento ida/volta à sede + atendimento por unidade (tempo do cadastro ou 40 min estimados quando em branco).</li>
            <li>Trimestrais só entram se vencidas ou sem visita registrada. Unidade já visitada no mês não é reagendada.</li>
            <li>Tudo é editável: toque num item para mudar data/período/observação ou excluir. Item editado vira manual e não é sobrescrito ao regenerar.</li>
          </ul>
        </details>

        <div className="calendar" role="grid" aria-label={`Calendário de ${MONTHS[month - 1]}`}>
          {WEEKDAYS.map((day) => (
            <div className="cal-weekday" key={day}>{day}</div>
          ))}
          {calendarCells.map((iso, index) => {
            if (!iso) return <div className="cal-cell empty" key={`e-${index}`} />;
            const dayItems = byDay.get(iso) ?? [];
            const hasLate = dayItems.some((i) => i.status === "atrasada");
            const allDone =
              dayItems.length > 0 && dayItems.every((i) => i.status === "concluida");
            return (
              <button
                key={iso}
                type="button"
                className={[
                  "cal-cell",
                  iso === todayIso ? "today" : "",
                  iso === selectedDay ? "selected" : "",
                  hasLate ? "late" : "",
                  allDone ? "done" : "",
                ].join(" ")}
                onClick={() => setSelectedDay(selectedDay === iso ? null : iso)}
                aria-label={`${formatDate(iso)}: ${dayItems.length} itens`}
              >
                <span className="cal-day">{Number(iso.slice(8, 10))}</span>
                {dayItems.length > 0 && (
                  <span className="cal-count">{dayItems.length}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="card">
          <div className="alert error" role="alert">{error}</div>
          <button className="btn primary small" type="button" onClick={() => void load()}>
            Tentar de novo
          </button>
        </div>
      )}

      {items === null && !error && <div className="card empty">Carregando a agenda…</div>}

      {items !== null && visibleDays.length === 0 && (
        <div className="card empty">
          {selectedDay
            ? "Nada planejado neste dia."
            : "Nada planejado neste mês ainda. Toque em “Gerar planejamento do mês”."}
        </div>
      )}

      {visibleDays.map(([day, dayItems]) => {
        const groupsInDay = [...new Set(dayItems.map((i) => i.routeGroup))];
        return (
          <section className="card" key={day} aria-label={`Agenda de ${formatDate(day)}`}>
            <div className="group-head">
              <h2>
                {formatDate(day)} · {weekdayLabel(day)}
              </h2>
              {day === todayIso && <span className="badge ok">hoje</span>}
            </div>
            {groupsInDay.map((routeGroup) => {
              const groupItems = dayItems.filter((i) => i.routeGroup === routeGroup);
              return (
                <div className="agenda-group" key={routeGroup}>
                  <div className="agenda-group-head">
                    <strong>{routeGroup}</strong>
                    <span className="badge neutral">
                      {clientLabel(groupItems[0])}
                    </span>
                    <span className="note">
                      {groupItems[0].period === "manha" ? "manhã" : "tarde"}
                    </span>
                    <span className="spacer" />
                    <button
                      className="btn small"
                      type="button"
                      onClick={() =>
                        openMoveGroup(routeGroup, day, groupItems[0].period)
                      }
                    >
                      Mover rota
                    </button>
                  </div>
                  <ul className="unit-list">
                    {groupItems.map((item) => (
                      <li className="unit-item" key={item.id}>
                        <div className="main">
                          <div className="name">{item.unitName}</div>
                          <div className="meta">
                            <span className={`badge ${STATUS_CLASS[item.status]}`}>
                              {STATUS_LABEL[item.status]}
                            </span>
                            <span className="badge neutral">
                              {item.period === "manha" ? "manhã" : "tarde"}
                            </span>
                            {item.collaboratorName && (
                              <span className="badge neutral">
                                {item.collaboratorName}
                              </span>
                            )}
                            {item.source === "manual" && (
                              <span className="badge neutral">manual</span>
                            )}
                            {item.notes && <span className="due">{item.notes}</span>}
                          </div>
                        </div>
                        <button
                          className="btn small"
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

      {sheet && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="sheet">
            <div className="sheet-head">
              <h2>
                {sheet.kind === "edit" && `Editar · ${sheet.item.unitName}`}
                {sheet.kind === "add" && "Adicionar unidade à agenda"}
                {sheet.kind === "move-group" && `Mover rota · ${sheet.routeGroup}`}
              </h2>
              <button className="btn small" type="button" onClick={() => setSheet(null)}>
                Fechar
              </button>
            </div>
            <div>
              {sheet.kind === "add" && (
                <label className="field">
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
              <label className="field">
                <span>Data planejada</span>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                />
              </label>
              <label className="field">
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
                <label className="field">
                  <span>Responsável</span>
                  <select
                    value={formCollaboratorId ?? ""}
                    onChange={(e) =>
                      setFormCollaboratorId(
                        e.target.value ? Number(e.target.value) : null,
                      )
                    }
                  >
                    <option value="">Sem responsável</option>
                    {collaborators
                      .filter((c) => c.active)
                      .map((collaborator) => (
                        <option key={collaborator.id} value={collaborator.id}>
                          {collaborator.name}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {sheet.kind !== "move-group" && (
                <label className="field">
                  <span>Observação (opcional)</span>
                  <textarea
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    rows={2}
                    placeholder="Ex.: levar escada, falar com o responsável…"
                  />
                </label>
              )}
              <div className="group-actions">
                <button
                  className="btn primary"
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
                              collaboratorId: formCollaboratorId,
                            },
                          }),
                        "Item atualizado (manual, não será sobrescrito).",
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
                              collaboratorId: formCollaboratorId,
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
                    className="btn danger-ghost"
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
                <button className="btn" type="button" onClick={() => setSheet(null)}>
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
