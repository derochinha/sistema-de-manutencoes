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
import {
  compareNcPriority,
  NC_CLASSIFICATION_LABEL,
  NC_STATUS_LABEL,
  NC_SYSTEM_LABEL,
  ncIsOpen,
} from "@/lib/nc";
import type { LinkedEntity, Nonconformity, Unit } from "@/lib/types";

interface Props {
  unit: Unit;
  groups: string[];
  linkedEntities?: LinkedEntity[];
  allUnits?: Unit[];
  /** NCs desta unidade (rastreio). */
  ncs: Nonconformity[];
  onClose: () => void;
  onChanged: (message: string) => Promise<void>;
  onOpenNcs: () => void;
}

function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Sugestão de prazo do relatório do RT: visita + 30 dias (ajustável). */
function rtDueSuggestion(visitDateIso: string): string {
  const base = new Date(`${visitDateIso}T12:00:00`);
  if (Number.isNaN(base.getTime())) return "";
  base.setDate(base.getDate() + 30);
  const month = String(base.getMonth() + 1).padStart(2, "0");
  const day = String(base.getDate()).padStart(2, "0");
  return `${base.getFullYear()}-${month}-${day}`;
}

export function UnitDetail({ unit, groups, linkedEntities = [], allUnits = [], ncs, onClose, onChanged, onOpenNcs }: Props) {
  const [editing, setEditing] = useState(false);
  const [visitDate, setVisitDate] = useState(todayIso());
  const [visitNotes, setVisitNotes] = useState("");
  const [produttivoRef, setProduttivoRef] = useState("");
  const [rtReportDue, setRtReportDue] = useState(() => rtDueSuggestion(todayIso()));
  const [visitPendency, setVisitPendency] = useState("");
  const [refDrafts, setRefDrafts] = useState<Record<number, string>>({});
  const [newPendency, setNewPendency] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const last = lastVisitDate(unit);
  const due = nextDueDate(unit);
  const open = openPendencies(unit);
  const sortedNcs = [...ncs].sort(compareNcPriority);
  const openNcs = sortedNcs.filter(ncIsOpen);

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

  async function confirmVisit(event: FormEvent) {
    event.preventDefault();
    await run(async () => {
      await api("/api/visits", {
        method: "POST",
        body: {
          unitId: unit.id,
          visitDate,
          notes: visitNotes || null,
          produttivoRef: produttivoRef || null,
          rtReportDue: rtReportDue || null,
          pendency: visitPendency || null,
        },
      });
      setVisitNotes("");
      setProduttivoRef("");
      setVisitPendency("");
    }, unit.linkedGroup ? `Visita única confirmada para a entidade vinculada de ${unit.name} (contabiliza para todos os cadastros).` : `Visita confirmada em ${unit.name}.`);
  }

  async function saveUnit(values: UnitFormValues) {
    await api(`/api/units/${unit.id}`, { method: "PATCH", body: values });
    setEditing(false);
    await onChanged("Dados da unidade atualizados.");
  }

  return (
    <div className="fixed inset-0 z-40 grid items-end justify-items-center bg-[rgba(24,26,30,0.58)] min-[720px]:place-items-center min-[720px]:p-6" role="dialog" aria-modal="true" aria-label={unit.name}>
      <div className="w-full max-w-[680px] max-h-[92dvh] overflow-y-auto rounded-t-[18px] bg-surface p-5 max-[640px]:px-3.5 max-[640px]:pt-4 max-[640px]:pb-[calc(16px+env(safe-area-inset-bottom))] min-[720px]:rounded-[18px]">
        <div className="mb-1.5 flex items-start gap-3">
          <h2 className="m-0 min-w-0 flex-1 text-[1.25rem] font-bold text-brand [overflow-wrap:anywhere]">{unit.name}</h2>
          <button className="btn btn-small" type="button" onClick={onClose}>
            Fechar
          </button>
        </div>

        <div className="mb-3 grid gap-0.5 text-[0.94rem] text-muted [overflow-wrap:anywhere]">
          <span>
            <strong className="text-ink">{unit.client === "rede-a" ? "Rede A" : "Rede B"}</strong> ·{" "}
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
            {unit.serviceMinutes ? ` · tempo individual ≈${unit.serviceMinutes} min` : ""}
            {unit.minTechnicians ? ` · equipe mínima própria: ${unit.minTechnicians}` : ""}
            {unit.bestTime ? ` · melhor horário: ${unit.bestTime}` : ""}
          </span>
          {unit.linkedGroup && (
            <span>
              Entidade vinculada:{" "}
              <strong className="text-ink">{unit.linkedName ?? unit.linkedGroup}</strong>
              {allUnits.filter((u) => u.linkedGroup === unit.linkedGroup && u.id !== unit.id).length
                ? ` — visita única com ${allUnits.filter((u) => u.linkedGroup === unit.linkedGroup && u.id !== unit.id).map((u) => u.name).join(", ")}`
                : ""}
              {unit.linkedJointMinutes ? ` · tempo conjunto ≈${unit.linkedJointMinutes} min` : " · tempo conjunto = maior tempo individual"}
              {` · equipe mínima da visita: ${unit.linkedMinTechnicians ?? 2}`}
            </span>
          )}
          <span>
            Última visita: <strong className="text-ink">{last ? formatDate(last) : "nenhuma"}</strong>
            {due ? (
              <>
                {" "}· próximo vencimento: <strong className="text-ink">{formatDate(due)}</strong>
              </>
            ) : null}
          </span>
          {unit.notes && <span>{unit.notes}</span>}
        </div>

        <div className="flex flex-wrap gap-2 max-[640px]:[&>*]:flex-[1_1_calc(50%-4px)]">
          <a className="btn btn-primary" href={unitRouteUrl(unit)} target="_blank" rel="noreferrer">
            Rota no Maps
          </a>
          <a
            className="btn btn-whatsapp"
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
          <div className="alert alert-error mt-3.5" role="alert">
            {error}
          </div>
        )}

        {editing && (
          <>
            <h3 className="mt-[22px] mb-2.5 border-t border-line pt-4 text-base font-bold text-brand">Editar unidade</h3>
            <UnitForm
              initial={unitToFormValues(unit)}
              groups={groups}
              linkedEntities={linkedEntities}
              submitLabel="Salvar alterações"
              onSubmit={saveUnit}
              onCancel={() => setEditing(false)}
            />
          </>
        )}

        <h3 className="mt-[22px] mb-2.5 border-t border-line pt-4 text-base font-bold text-brand">Confirmar visita (espelho do Produttivo)</h3>
        <p className="-mt-1.5 mb-[1em] text-[0.86rem] text-muted">
          A execução — checklist, fotos, assinaturas e relatório de campo — é
          registrada no <strong>Produttivo</strong>. Aqui fica só a confirmação
          de gestão: data, referência do relatório e controle de prazo, sem
          redigitar o que foi executado.
          {unit.linkedGroup
            ? " Esta unidade é de uma entidade vinculada: confirmar aqui contabiliza a visita para todos os cadastros vinculados (relatórios de alarme e bombas continuam separados)."
            : ""}
        </p>
        <form onSubmit={confirmVisit}>
          <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
            <label className="field">
              <span>Data da visita</span>
              <input
                type="date"
                value={visitDate}
                onChange={(e) => {
                  setVisitDate(e.target.value);
                  setRtReportDue(rtDueSuggestion(e.target.value));
                }}
                required
              />
            </label>
            <label className="field">
              <span>Referência/link do relatório no Produttivo</span>
              <input
                value={produttivoRef}
                onChange={(e) => setProduttivoRef(e.target.value)}
                placeholder="Ex.: OS 12345 ou link do relatório"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
            <label className="field">
              <span>Prazo do relatório do RT (ajustável)</span>
              <input
                type="date"
                value={rtReportDue}
                onChange={(e) => setRtReportDue(e.target.value)}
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
            <span>Nota de gestão (curta, opcional)</span>
            <textarea
              rows={2}
              maxLength={500}
              value={visitNotes}
              onChange={(e) => setVisitNotes(e.target.value)}
              placeholder="Só contexto de gestão — o que foi executado fica no Produttivo"
            />
          </label>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            {busy ? "Salvando…" : "Confirmar visita"}
          </button>
        </form>

        <h3 className="mt-[22px] mb-2.5 border-t border-line pt-4 text-base font-bold text-brand">
          Não conformidades{openNcs.length ? ` (${openNcs.length} em aberto)` : ""}
        </h3>
        {sortedNcs.length === 0 ? (
          <p className="my-4 px-0 py-2 text-center text-muted">
            Nenhuma não conformidade registrada nesta unidade.
          </p>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0">
            {sortedNcs.map((nc) => (
              <li key={nc.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[10px] border border-line px-3 py-2.5 [&>*]:min-w-0">
                <div className="min-w-0 flex-[1_1_220px] [overflow-wrap:anywhere]">
                  <div>
                    <strong>{nc.code}</strong> — {nc.title}
                  </div>
                  <div className="text-[0.86rem] text-muted">
                    {NC_SYSTEM_LABEL[nc.system]} · identificada em {formatDate(nc.identifiedDate)}
                    {nc.recurring ? " · mantida da vistoria anterior" : ""}
                  </div>
                </div>
                <span className={`badge ${nc.classification === "restritiva" ? "badge-danger" : "badge-warn"}`}>
                  {NC_CLASSIFICATION_LABEL[nc.classification]}
                </span>
                <span className={`badge ${ncIsOpen(nc) ? "badge-warn" : "badge-ok"}`}>
                  {NC_STATUS_LABEL[nc.status]}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3">
          <button className="btn" type="button" onClick={onOpenNcs}>
            Abrir rastreio de NCs, relatório e proposta
          </button>
        </div>

        <h3 className="mt-[22px] mb-2.5 border-t border-line pt-4 text-base font-bold text-brand">Pendências{open.length ? ` (${open.length} aberta${open.length > 1 ? "s" : ""})` : ""}</h3>
        {unit.pendencies.length === 0 ? (
          <p className="my-4 px-0 py-2 text-center text-muted">
            Nenhuma pendência registrada.
          </p>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0">
            {unit.pendencies.map((pendency) => (
              <li key={pendency.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[10px] border border-line px-3 py-2.5 [&>*]:min-w-0">
                <div className="min-w-0 flex-[1_1_220px] [overflow-wrap:anywhere]">
                  <div>{pendency.description}</div>
                  <div className="text-[0.86rem] text-muted">
                    {pendency.status === "open"
                      ? "Aberta"
                      : `Resolvida em ${formatDate(pendency.resolvedAt?.slice(0, 10) ?? null)}`}
                    {pendency.createdByName ? ` · por ${pendency.createdByName}` : ""}
                  </div>
                </div>
                <span className={`badge ${pendency.status === "open" ? "badge-danger" : "badge-ok"}`}>
                  {pendency.status === "open" ? "aberta" : "resolvida"}
                </span>
                <button
                  className="btn btn-small"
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
          className="mt-3"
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

        <h3 className="mt-[22px] mb-2.5 border-t border-line pt-4 text-base font-bold text-brand">Histórico de visitas confirmadas</h3>
        {unit.visits.length === 0 ? (
          <p className="my-4 px-0 py-2 text-center text-muted">
            Nenhuma visita confirmada ainda.
          </p>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0">
            {unit.visits.map((visit) => (
              <li key={visit.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[10px] border border-line px-3 py-2.5 [&>*]:min-w-0">
                <div className="min-w-0 flex-[1_1_220px] [overflow-wrap:anywhere]">
                  <strong>{formatDate(visit.visitDate)}</strong>
                  {visit.produttivoRef ? (
                    <div className="text-[0.86rem] text-muted">
                      Produttivo:{" "}
                      {/^https?:\/\//.test(visit.produttivoRef) ? (
                        <a href={visit.produttivoRef} target="_blank" rel="noreferrer">
                          abrir relatório de campo
                        </a>
                      ) : (
                        visit.produttivoRef
                      )}
                    </div>
                  ) : (
                    <div className="text-[0.86rem] text-muted">sem referência do Produttivo</div>
                  )}
                  <div className="text-[0.86rem] text-muted">
                    Relatório do RT:{" "}
                    <strong>
                      {visit.rtReportStatus === "enviado" ? "enviado" : "pendente"}
                    </strong>
                    {visit.rtReportDue
                      ? ` · prazo ${formatDate(visit.rtReportDue)}`
                      : ""}
                  </div>
                  {visit.notes ? <div>{visit.notes}</div> : null}
                  {visit.createdByName && (
                    <div className="text-[0.86rem] text-muted">confirmada por {visit.createdByName}</div>
                  )}
                  {!visit.produttivoRef && (
                    <div className="mt-1.5 grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
                      <input
                        className="min-h-[46px] w-full max-w-full rounded-[10px] border border-line bg-surface px-3 py-[11px] text-base text-ink focus:border-brand-2 focus:outline-2 focus:outline-offset-1 focus:outline-brand-2"
                        value={refDrafts[visit.id] ?? ""}
                        onChange={(e) =>
                          setRefDrafts((drafts) => ({
                            ...drafts,
                            [visit.id]: e.target.value,
                          }))
                        }
                        placeholder="Referência/link do Produttivo"
                        aria-label="Referência do Produttivo"
                      />
                      <button
                        className="btn btn-small"
                        type="button"
                        disabled={busy || !(refDrafts[visit.id] ?? "").trim()}
                        onClick={() =>
                          run(
                            () =>
                              api(`/api/visits/${visit.id}`, {
                                method: "PATCH",
                                body: { produttivoRef: refDrafts[visit.id] },
                              }).then(() => undefined),
                            "Referência do Produttivo salva.",
                          )
                        }
                      >
                        Salvar referência
                      </button>
                    </div>
                  )}
                </div>
                <span
                  className={`badge ${visit.rtReportStatus === "enviado" ? "badge-ok" : "badge-warn"}`}
                >
                  RT {visit.rtReportStatus}
                </span>
                <button
                  className="btn btn-small"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () =>
                        api(`/api/visits/${visit.id}`, {
                          method: "PATCH",
                          body: {
                            rtReportStatus:
                              visit.rtReportStatus === "enviado"
                                ? "pendente"
                                : "enviado",
                          },
                        }).then(() => undefined),
                      visit.rtReportStatus === "enviado"
                        ? "Relatório do RT marcado como pendente."
                        : "Relatório do RT marcado como enviado.",
                    )
                  }
                >
                  {visit.rtReportStatus === "enviado"
                    ? "Reabrir RT"
                    : "RT enviado"}
                </button>
                <button
                  className="btn btn-small btn-danger-ghost"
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
