"use client";

import { useState, type FormEvent } from "react";
import { api } from "./api";
import { UnitForm, unitToFormValues, type UnitFormValues } from "./UnitForm";
import {
  formatDate,
  fullAddress,
  lastVisitDate,
  nextDueDate,
  openPendencies,
  unitRouteUrl,
  unitWhatsappMessage,
  whatsappShareUrl,
} from "@/lib/routes";
import type { Unit } from "@/lib/types";

interface Props {
  unit: Unit;
  groups: string[];
  onClose: () => void;
  onChanged: (message: string) => Promise<void>;
}

function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function UnitDetail({ unit, groups, onClose, onChanged }: Props) {
  const [editing, setEditing] = useState(false);
  const [visitDate, setVisitDate] = useState(todayIso());
  const [visitNotes, setVisitNotes] = useState("");
  const [visitPendency, setVisitPendency] = useState("");
  const [newPendency, setNewPendency] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const last = lastVisitDate(unit);
  const due = nextDueDate(unit);
  const open = openPendencies(unit);

  async function run(action: () => Promise<void>, message: string) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await onChanged(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  async function registerVisit(event: FormEvent) {
    event.preventDefault();
    await run(async () => {
      await api("/api/visits", {
        method: "POST",
        body: {
          unitId: unit.id,
          visitDate,
          notes: visitNotes || null,
          pendency: visitPendency || null,
        },
      });
      setVisitNotes("");
      setVisitPendency("");
    }, `Visita registrada em ${unit.name}.`);
  }

  async function saveUnit(values: UnitFormValues) {
    await api(`/api/units/${unit.id}`, { method: "PATCH", body: values });
    setEditing(false);
    await onChanged("Dados da unidade atualizados.");
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={unit.name}>
      <div className="sheet">
        <div className="sheet-head">
          <h2>{unit.name}</h2>
          <button className="btn small" type="button" onClick={onClose}>
            Fechar
          </button>
        </div>

        <div className="detail-lines">
          <span>
            <strong>{unit.client === "rede-a" ? "Rede A" : "Rede B"}</strong> ·{" "}
            {unit.routeGroup}
            {unit.routeNote ? ` · ${unit.routeNote}` : ""}
          </span>
          <span>{fullAddress(unit)}</span>
          {unit.legalName && <span>{unit.legalName}</span>}
          {unit.cnpj && <span>CNPJ {unit.cnpj}</span>}
          {(unit.contactName || unit.contactPhone) && (
            <span>
              Contato: {[unit.contactName, unit.contactPhone].filter(Boolean).join(" · ")}
            </span>
          )}
          <span>
            Frequência:{" "}
            {unit.frequencyMonths === 1
              ? "mensal"
              : `a cada ${unit.frequencyMonths} meses`}
            {unit.serviceType ? ` · ${unit.serviceType}` : ""}
            {unit.serviceMinutes ? ` · ≈${unit.serviceMinutes} min` : ""}
            {unit.bestTime ? ` · melhor horário: ${unit.bestTime}` : ""}
          </span>
          <span>
            Última visita: <strong>{last ? formatDate(last) : "nenhuma"}</strong>
            {due ? (
              <>
                {" "}· próximo vencimento: <strong>{formatDate(due)}</strong>
              </>
            ) : null}
          </span>
          {unit.notes && <span>{unit.notes}</span>}
        </div>

        <div className="actions-row" style={{ marginTop: 0 }}>
          <a className="btn primary" href={unitRouteUrl(unit)} target="_blank" rel="noreferrer">
            Rota no Maps
          </a>
          <a
            className="btn whatsapp"
            href={whatsappShareUrl(unitWhatsappMessage(unit, new Date()))}
            target="_blank"
            rel="noreferrer"
          >
            Enviar no WhatsApp
          </a>
          <button className="btn" type="button" onClick={() => setEditing((v) => !v)}>
            {editing ? "Fechar edição" : "Editar dados"}
          </button>
        </div>

        {error && (
          <div className="alert error" role="alert" style={{ marginTop: 14 }}>
            {error}
          </div>
        )}

        {editing && (
          <>
            <h3>Editar unidade</h3>
            <UnitForm
              initial={unitToFormValues(unit)}
              groups={groups}
              submitLabel="Salvar alterações"
              onSubmit={saveUnit}
              onCancel={() => setEditing(false)}
            />
          </>
        )}

        <h3>Registrar visita</h3>
        <form onSubmit={registerVisit}>
          <div className="field-row">
            <label className="field">
              <span>Data da visita</span>
              <input
                type="date"
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Pendência para retorno (opcional)</span>
              <input
                value={visitPendency}
                onChange={(e) => setVisitPendency(e.target.value)}
                placeholder="Ex.: trocar sensor do 2º andar"
              />
            </label>
          </div>
          <label className="field">
            <span>Observação</span>
            <textarea
              rows={2}
              value={visitNotes}
              onChange={(e) => setVisitNotes(e.target.value)}
              placeholder="O que foi feito, quem acompanhou…"
            />
          </label>
          <button className="btn primary" type="submit" disabled={busy}>
            {busy ? "Salvando…" : "Registrar visita"}
          </button>
        </form>

        <h3>Pendências{open.length ? ` (${open.length} aberta${open.length > 1 ? "s" : ""})` : ""}</h3>
        {unit.pendencies.length === 0 ? (
          <p className="empty" style={{ padding: "8px 0" }}>
            Nenhuma pendência registrada.
          </p>
        ) : (
          <ul className="history">
            {unit.pendencies.map((pendency) => (
              <li key={pendency.id}>
                <div className="grow">
                  <div>{pendency.description}</div>
                  <div className="small">
                    {pendency.status === "open"
                      ? "Aberta"
                      : `Resolvida em ${formatDate(pendency.resolvedAt?.slice(0, 10) ?? null)}`}
                    {pendency.createdByName ? ` · por ${pendency.createdByName}` : ""}
                  </div>
                </div>
                <span className={`badge ${pendency.status === "open" ? "danger" : "ok"}`}>
                  {pendency.status === "open" ? "aberta" : "resolvida"}
                </span>
                <button
                  className="btn small"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () =>
                        api(`/api/pendencies/${pendency.id}`, {
                          method: "PATCH",
                          body: {
                            status: pendency.status === "open" ? "resolved" : "open",
                          },
                        }).then(() => undefined),
                      pendency.status === "open"
                        ? "Pendência resolvida."
                        : "Pendência reaberta.",
                    )
                  }
                >
                  {pendency.status === "open" ? "Resolver" : "Reabrir"}
                </button>
              </li>
            ))}
          </ul>
        )}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            run(async () => {
              await api("/api/pendencies", {
                method: "POST",
                body: { unitId: unit.id, description: newPendency },
              });
              setNewPendency("");
            }, "Pendência aberta.");
          }}
          style={{ marginTop: 12 }}
        >
          <label className="field">
            <span>Abrir nova pendência</span>
            <input
              value={newPendency}
              onChange={(e) => setNewPendency(e.target.value)}
              placeholder="Ex.: defeito, peça, retorno necessário"
              required
            />
          </label>
          <button className="btn" type="submit" disabled={busy}>
            Abrir pendência
          </button>
        </form>

        <h3>Histórico de visitas</h3>
        {unit.visits.length === 0 ? (
          <p className="empty" style={{ padding: "8px 0" }}>
            Nenhuma visita registrada ainda.
          </p>
        ) : (
          <ul className="history">
            {unit.visits.map((visit) => (
              <li key={visit.id}>
                <div className="grow">
                  <strong>{formatDate(visit.visitDate)}</strong>
                  {visit.notes ? <div>{visit.notes}</div> : null}
                  {visit.createdByName && (
                    <div className="small">registrada por {visit.createdByName}</div>
                  )}
                </div>
                <button
                  className="btn small danger-ghost"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Excluir a visita de ${formatDate(visit.visitDate)}? Use só se foi lançada por engano.`,
                      )
                    ) {
                      run(
                        () =>
                          api(`/api/visits/${visit.id}`, { method: "DELETE" }).then(
                            () => undefined,
                          ),
                        "Visita excluída.",
                      );
                    }
                  }}
                >
                  Excluir
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
