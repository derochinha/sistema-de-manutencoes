"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "./api";
import { NcForm, emptyNcForm, ncToFormValues, type NcFormValues } from "./NcForm";
import { ProposalGuide } from "./ProposalGuide";
import { PrintProposal } from "./PrintProposal";
import { PrintReport } from "./PrintReport";
import { ReportBuilder } from "./ReportBuilder";
import { triggerPrint } from "./print";
import {
  compareNcPriority,
  NC_CLASSIFICATION_LABEL,
  NC_STATUSES,
  NC_STATUS_LABEL,
  NC_SYSTEM_LABEL,
  ncAgeDays,
  ncIsOpen,
} from "@/lib/nc";
import { formatDate } from "@/lib/routes";
import type {
  ClientKind,
  CorrectiveProposal,
  NcClassification,
  NcStatus,
  NcSystem,
  Nonconformity,
  TechnicalReport,
  Unit,
} from "@/lib/types";

interface Props {
  units: Unit[];
  ncs: Nonconformity[];
  reports: TechnicalReport[];
  proposals: CorrectiveProposal[];
  todayIso: string;
  authorDefault: string;
  /** Unidade pré-filtrada ao chegar do detalhe da unidade. */
  focusUnitId: number | null;
  clientLabel: (unit: Unit) => string;
  clientKindLabel: (client: ClientKind) => string;
  notify: (message: string) => void;
  refresh: (message: string) => Promise<void>;
  onOpenUnit: (unitId: number) => void;
}

function ncStatusBadge(status: NcStatus): string {
  if (status === "fechada" || status === "corrigida") return "badge-ok";
  if (status === "aberta" || status === "reaberta") return "badge-danger";
  if (status === "aprovada") return "badge-ok";
  return "badge-warn";
}

/**
 * Área de não conformidades: rastreio com filtros, cadastro/edição,
 * confecção de relatório técnico e guia de proposta corretiva.
 */
export function Nonconformities({
  units,
  ncs,
  reports,
  proposals,
  todayIso,
  authorDefault,
  focusUnitId,
  clientLabel,
  clientKindLabel,
  notify,
  refresh,
  onOpenUnit,
}: Props) {
  const [unitFilter, setUnitFilter] = useState<string>(
    focusUnitId ? String(focusUnitId) : "todas",
  );
  const [clientFilter, setClientFilter] = useState<string>("todos");
  const [statusFilter, setStatusFilter] = useState<string>("abertas");
  const [classFilter, setClassFilter] = useState<string>("todas");
  const [systemFilter, setSystemFilter] = useState<string>("todos");
  const [editing, setEditing] = useState<Nonconformity | "nova" | null>(null);
  const [detail, setDetail] = useState<Nonconformity | null>(null);
  const [reportOpen, setReportOpen] = useState<{
    existing: TechnicalReport | null;
    unitId: number;
  } | null>(null);
  const [proposalOpen, setProposalOpen] = useState<{
    existing: CorrectiveProposal | null;
    unitId: number | null;
  } | null>(null);
  const [printReport, setPrintReport] = useState<TechnicalReport | null>(null);
  const [printProposal, setPrintProposal] = useState<CorrectiveProposal | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (focusUnitId) setUnitFilter(String(focusUnitId));
  }, [focusUnitId]);

  useEffect(() => {
    if (!printReport && !printProposal) return;
    const timer = setTimeout(() => {
      triggerPrint(printReport ? "report" : "proposal");
      setPrintReport(null);
      setPrintProposal(null);
    }, 80);
    return () => clearTimeout(timer);
  }, [printReport, printProposal]);

  const unitById = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const ncById = useMemo(() => new Map(ncs.map((nc) => [nc.id, nc])), [ncs]);
  const clientKinds = [...new Set(units.map((u) => u.client))];

  const filtered = useMemo(
    () =>
      ncs
        .filter((nc) => {
          const unit = unitById.get(nc.unitId);
          if (unitFilter !== "todas" && nc.unitId !== Number(unitFilter)) return false;
          if (clientFilter !== "todos" && unit?.client !== clientFilter) return false;
          if (statusFilter === "abertas" && !ncIsOpen(nc)) return false;
          if (
            statusFilter !== "abertas" &&
            statusFilter !== "todas" &&
            nc.status !== (statusFilter as NcStatus)
          )
            return false;
          if (classFilter !== "todas" && nc.classification !== (classFilter as NcClassification))
            return false;
          if (systemFilter !== "todos" && nc.system !== (systemFilter as NcSystem)) return false;
          return true;
        })
        .sort(compareNcPriority),
    [ncs, unitById, unitFilter, clientFilter, statusFilter, classFilter, systemFilter],
  );

  const open = ncs.filter(ncIsOpen);
  const restrictiveOpen = open.filter((nc) => nc.classification === "restritiva");
  const oldRestrictive = restrictiveOpen.filter((nc) => ncAgeDays(nc, todayIso) > 30);
  const firstUnitId = units[0]?.id ?? 0;
  const focusUnit =
    unitFilter !== "todas" ? Number(unitFilter) : (focusUnitId ?? firstUnitId);

  async function saveNc(values: NcFormValues) {
    const body = {
      ...values,
      visitId: values.visitId ? Number(values.visitId) : null,
      targetDate: values.targetDate || null,
      correctedDate: values.correctedDate || null,
    };
    if (editing === "nova") {
      const result = await api<{ code: string }>("/api/nonconformities", {
        method: "POST",
        body,
      });
      setEditing(null);
      await refresh(`Não conformidade ${result.code} cadastrada.`);
    } else if (editing) {
      await api(`/api/nonconformities/${editing.id}`, { method: "PATCH", body });
      setEditing(null);
      setDetail(null);
      await refresh("Não conformidade atualizada.");
    }
  }

  async function quickStatus(nc: Nonconformity, status: NcStatus) {
    setBusy(true);
    try {
      await api("/api/nonconformities/bulk-status", {
        method: "POST",
        body: { ids: [nc.id], status },
      });
      setDetail(null);
      await refresh(`${nc.code} agora está: ${NC_STATUS_LABEL[status]}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  const selectClass =
    "min-h-[46px] w-full max-w-full rounded-lg border border-line bg-surface px-3 py-[11px] text-base text-ink focus:border-alarm focus:outline-2 focus:outline-offset-1 focus:outline-alarm/40";

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="m-0 text-[clamp(1.4rem,4vw,1.7rem)] leading-tight font-bold tracking-tight text-ink">
            Não conformidades
          </h1>
          <p className="m-0 mt-1 text-[0.95rem] text-muted">
            {open.length} aberta{open.length === 1 ? "" : "s"} ·{" "}
            {restrictiveOpen.length} restritiva{restrictiveOpen.length === 1 ? "" : "s"}
            {oldRestrictive.length > 0 &&
              ` · ⚠ ${oldRestrictive.length} restritiva${oldRestrictive.length > 1 ? "s" : ""} há mais de 30 dias`}
            . Rastreio, relatório do RT e guia de proposta corretiva — a
            execução fica no Produttivo.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn" type="button" onClick={() => setEditing("nova")}>
            + Nova NC
          </button>
          <button
            className="btn"
            type="button"
            onClick={() => setReportOpen({ existing: null, unitId: focusUnit })}
          >
            Novo relatório
          </button>
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => setProposalOpen({ existing: null, unitId: focusUnit })}
          >
            Guia de proposta
          </button>
        </div>
      </div>

      <section className="card" aria-label="Filtros de não conformidades">
        <div className="grid grid-cols-5 gap-3 max-[1100px]:grid-cols-3 max-[640px]:grid-cols-2">
          <label className="field mb-0">
            <span>Unidade</span>
            <select
              className={selectClass}
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
            >
              <option value="todas">Todas</option>
              {units.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field mb-0">
            <span>Cliente</span>
            <select
              className={selectClass}
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
            >
              <option value="todos">Todos</option>
              {clientKinds.map((kind) => (
                <option key={kind} value={kind}>
                  {clientKindLabel(kind)}
                </option>
              ))}
            </select>
          </label>
          <label className="field mb-0">
            <span>Status</span>
            <select
              className={selectClass}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="abertas">Abertas (em aberto)</option>
              <option value="todas">Todas</option>
              {NC_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {NC_STATUS_LABEL[status]}
                </option>
              ))}
            </select>
          </label>
          <label className="field mb-0">
            <span>Classificação</span>
            <select
              className={selectClass}
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
            >
              <option value="todas">Todas</option>
              <option value="restritiva">RESTRITIVA</option>
              <option value="nao-restritiva">NÃO RESTRITIVA</option>
            </select>
          </label>
          <label className="field mb-0">
            <span>Sistema</span>
            <select
              className={selectClass}
              value={systemFilter}
              onChange={(e) => setSystemFilter(e.target.value)}
            >
              <option value="todos">Todos</option>
              <option value="bombas">Casa de Bombas</option>
              <option value="alarme">Central de Alarme</option>
              <option value="portas">Portas Corta-Fogo</option>
            </select>
          </label>
        </div>
      </section>

      <section className="card" aria-label="Lista de não conformidades">
        <h2 className="m-0 mb-1 text-[1.05rem] font-bold text-ink">
          Não conformidades{" "}
          <span className="text-[0.88rem] font-medium text-muted">{filtered.length}</span>
        </h2>
        {filtered.length === 0 ? (
          <p className="m-0 border-t border-line pt-4 pb-1 text-[0.95rem] text-muted">
            Nenhuma não conformidade neste filtro.
          </p>
        ) : (
          <ul className="m-0 list-none p-0">
            {filtered.map((nc) => {
              const unit = unitById.get(nc.unitId);
              const age = ncAgeDays(nc, todayIso);
              const old = ncIsOpen(nc) && nc.classification === "restritiva" && age > 30;
              return (
                <li
                  key={nc.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line py-3"
                >
                  <span
                    className={`badge ${nc.classification === "restritiva" ? "badge-danger" : "badge-warn"}`}
                  >
                    {nc.code} · {NC_CLASSIFICATION_LABEL[nc.classification]}
                  </span>
                  <span className="min-w-0 flex-[1_1_260px]">
                    <span className="block font-semibold text-ink [overflow-wrap:anywhere]">
                      {nc.title}
                    </span>
                    <span className="block text-[0.86rem] text-muted [overflow-wrap:anywhere]">
                      {unit?.name} · {NC_SYSTEM_LABEL[nc.system]} · identificada em{" "}
                      {formatDate(nc.identifiedDate)} ({age} dia{age === 1 ? "" : "s"})
                      {nc.recurring ? " · mantida da vistoria anterior" : ""}
                      {nc.targetDate ? ` · prazo alvo ${formatDate(nc.targetDate)}` : ""}
                      {old ? " · ⚠ restritiva antiga" : ""}
                    </span>
                  </span>
                  <span className={`badge ${ncStatusBadge(nc.status)}`}>
                    {NC_STATUS_LABEL[nc.status]}
                  </span>
                  <button type="button" className="btn btn-small" onClick={() => setDetail(nc)}>
                    Abrir
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="grid items-start gap-4 min-[1100px]:grid-cols-2">
        <section className="card mb-0" aria-label="Relatórios técnicos">
          <div className="mb-1 flex items-center gap-3">
            <h2 className="m-0 min-w-0 flex-1 text-[1.05rem] font-bold text-ink">
              Relatórios técnicos{" "}
              <span className="text-[0.88rem] font-medium text-muted">{reports.length}</span>
            </h2>
            <button
              type="button"
              className="btn btn-small"
              onClick={() => setReportOpen({ existing: null, unitId: focusUnit })}
            >
              Novo
            </button>
          </div>
          {reports.length === 0 ? (
            <p className="m-0 border-t border-line pt-4 pb-1 text-[0.95rem] text-muted">
              Nenhum relatório confeccionado ainda.
            </p>
          ) : (
            <ul className="m-0 list-none p-0">
              {reports.map((report) => {
                const unit = unitById.get(report.unitId);
                return (
                  <li
                    key={report.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line py-3"
                  >
                    <span className="min-w-0 flex-[1_1_220px]">
                      <span className="block font-semibold text-ink [overflow-wrap:anywhere]">
                        {unit?.name} · {NC_SYSTEM_LABEL[report.system]}
                      </span>
                      <span className="block text-[0.86rem] text-muted">
                        {formatDate(report.reportDate)} · {report.ncIds.length} NC
                        {report.ncIds.length === 1 ? "" : "s"}
                        {report.classification ? ` · ${report.classification}` : ""}
                      </span>
                    </span>
                    <span className={`badge ${report.status === "enviado" ? "badge-ok" : "badge-warn"}`}>
                      {report.status}
                    </span>
                    <button
                      type="button"
                      className="btn btn-small"
                      onClick={() => setReportOpen({ existing: report, unitId: report.unitId })}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="btn btn-small"
                      onClick={() => setPrintReport(report)}
                    >
                      Imprimir
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card mb-0" aria-label="Propostas corretivas">
          <div className="mb-1 flex items-center gap-3">
            <h2 className="m-0 min-w-0 flex-1 text-[1.05rem] font-bold text-ink">
              Propostas corretivas{" "}
              <span className="text-[0.88rem] font-medium text-muted">{proposals.length}</span>
            </h2>
            <button
              type="button"
              className="btn btn-small"
              onClick={() => setProposalOpen({ existing: null, unitId: focusUnit })}
            >
              Nova
            </button>
          </div>
          {proposals.length === 0 ? (
            <p className="m-0 border-t border-line pt-4 pb-1 text-[0.95rem] text-muted">
              Nenhum guia de proposta gerado ainda.
            </p>
          ) : (
            <ul className="m-0 list-none p-0">
              {proposals.map((proposal) => {
                const unit = proposal.unitId ? unitById.get(proposal.unitId) : null;
                return (
                  <li
                    key={proposal.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line py-3"
                  >
                    <span className="min-w-0 flex-[1_1_220px]">
                      <span className="block font-semibold text-ink [overflow-wrap:anywhere]">
                        {proposal.title}
                      </span>
                      <span className="block text-[0.86rem] text-muted">
                        {unit?.name ??
                          (proposal.client ? clientKindLabel(proposal.client) : "")}{" "}
                        · {proposal.items.length} ite{proposal.items.length === 1 ? "m" : "ns"} ·{" "}
                        {formatDate(proposal.createdAt.slice(0, 10))}
                      </span>
                    </span>
                    <span
                      className={`badge ${proposal.status === "aprovada" ? "badge-ok" : proposal.status === "recusada" ? "badge-danger" : "badge-warn"}`}
                    >
                      {proposal.status}
                    </span>
                    <button
                      type="button"
                      className="btn btn-small"
                      onClick={() =>
                        setProposalOpen({ existing: proposal, unitId: proposal.unitId })
                      }
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="btn btn-small"
                      onClick={() => setPrintProposal(proposal)}
                    >
                      Imprimir
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {detail && (
        <div
          className="fixed inset-0 z-40 grid items-end justify-items-center bg-[rgba(16,21,27,0.58)] min-[720px]:place-items-center min-[720px]:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`${detail.code} ${detail.title}`}
        >
          <div className="max-h-[92dvh] w-full max-w-[680px] overflow-y-auto rounded-t-[18px] bg-surface p-5 max-[640px]:px-3.5 min-[720px]:rounded-[18px]">
            <div className="mb-1.5 flex items-start gap-3">
              <h2 className="m-0 min-w-0 flex-1 text-[1.15rem] font-bold text-ink [overflow-wrap:anywhere]">
                {detail.code}: {detail.title}
              </h2>
              <button className="btn btn-small" type="button" onClick={() => setDetail(null)}>
                Fechar
              </button>
            </div>
            <div className="mb-3 flex flex-wrap gap-1.5">
              <span
                className={`badge ${detail.classification === "restritiva" ? "badge-danger" : "badge-warn"}`}
              >
                {NC_CLASSIFICATION_LABEL[detail.classification]}
              </span>
              <span className="badge badge-neutral">{NC_SYSTEM_LABEL[detail.system]}</span>
              <span className={`badge ${ncStatusBadge(detail.status)}`}>
                {NC_STATUS_LABEL[detail.status]}
              </span>
              {detail.recurring && (
                <span className="badge badge-warn">mantida da vistoria anterior</span>
              )}
              {detail.shutdownRequired && <span className="badge badge-neutral">exige desligamento</span>}
              {detail.retestRequired && <span className="badge badge-neutral">exige reteste</span>}
            </div>
            <div className="grid gap-2 text-[0.95rem] leading-relaxed [overflow-wrap:anywhere]">
              <p className="m-0 text-muted">
                {unitById.get(detail.unitId)?.name} · identificada em{" "}
                {formatDate(detail.identifiedDate)} ({ncAgeDays(detail, todayIso)} dias)
                {detail.targetDate ? ` · prazo alvo ${formatDate(detail.targetDate)}` : ""}
                {detail.correctedDate ? ` · corrigida em ${formatDate(detail.correctedDate)}` : ""}
                {detail.source ? ` · fonte: ${detail.source}` : ""}
              </p>
              <p className="m-0">
                <strong>Descrição:</strong> {detail.description}
              </p>
              {detail.impact && (
                <p className="m-0">
                  <strong>Impacto:</strong> {detail.impact}
                </p>
              )}
              {detail.norms && (
                <p className="m-0">
                  <strong>Normas:</strong> {detail.norms}
                </p>
              )}
              {detail.recommendation && (
                <p className="m-0">
                  <strong>Recomendação:</strong> {detail.recommendation}
                </p>
              )}
              {detail.materials && (
                <p className="m-0">
                  <strong>Materiais/compra:</strong> {detail.materials}
                </p>
              )}
              {(detail.location || detail.owner) && (
                <p className="m-0 text-muted">
                  {detail.location ? `Onde: ${detail.location}` : ""}
                  {detail.location && detail.owner ? " · " : ""}
                  {detail.owner ? `Quem: ${detail.owner}` : ""}
                </p>
              )}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setEditing(detail);
                }}
              >
                Editar NC
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setDetail(null);
                  onOpenUnit(detail.unitId);
                }}
              >
                Abrir unidade
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setDetail(null);
                  setProposalOpen({ existing: null, unitId: detail.unitId });
                }}
              >
                Guia de proposta
              </button>
            </div>
            <h3 className="mt-5 mb-2 border-t border-line pt-4 text-[0.95rem] font-bold text-ink">
              Mudar status do ciclo
            </h3>
            <div className="flex flex-wrap gap-2">
              {NC_STATUSES.filter((status) => status !== detail.status).map((status) => (
                <button
                  key={status}
                  type="button"
                  className="btn btn-small"
                  disabled={busy}
                  onClick={() => quickStatus(detail, status)}
                >
                  {NC_STATUS_LABEL[status]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {editing && (
        <div
          className="fixed inset-0 z-50 grid items-end justify-items-center bg-[rgba(16,21,27,0.58)] min-[720px]:place-items-center min-[720px]:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={editing === "nova" ? "Nova não conformidade" : "Editar não conformidade"}
        >
          <div className="max-h-[94dvh] w-full max-w-[760px] overflow-y-auto rounded-t-[18px] bg-surface p-5 max-[640px]:px-3.5 min-[720px]:rounded-[18px]">
            <h2 className="m-0 mb-4 text-[1.15rem] font-bold text-ink">
              {editing === "nova"
                ? "Nova não conformidade"
                : `Editar ${editing.code} — ${editing.title}`}
            </h2>
            <NcForm
              initial={
                editing === "nova" ? emptyNcForm(focusUnit) : ncToFormValues(editing)
              }
              units={units}
              lockUnit={editing !== "nova"}
              submitLabel={editing === "nova" ? "Cadastrar NC" : "Salvar alterações"}
              onSubmit={saveNc}
              onCancel={() => setEditing(null)}
            />
          </div>
        </div>
      )}

      {reportOpen && (
        <ReportBuilder
          units={units}
          ncs={ncs}
          existing={reportOpen.existing}
          initialUnitId={reportOpen.unitId}
          authorDefault={authorDefault}
          onClose={() => setReportOpen(null)}
          onSaved={refresh}
        />
      )}
      {proposalOpen && (
        <ProposalGuide
          units={units}
          ncs={ncs}
          existing={proposalOpen.existing}
          initialUnitId={proposalOpen.unitId}
          clientLabel={clientLabel}
          clientKindLabel={clientKindLabel}
          onClose={() => setProposalOpen(null)}
          onSaved={refresh}
        />
      )}

      {printReport &&
        unitById.get(printReport.unitId) &&
        createPortal(
          <PrintReport
            unit={unitById.get(printReport.unitId) as Unit}
            report={printReport}
            ncs={printReport.ncIds
              .map((id) => ncById.get(id))
              .filter((nc): nc is Nonconformity => Boolean(nc))}
          />,
          document.body,
        )}
      {printProposal &&
        createPortal(
          <PrintProposal
            proposal={printProposal}
            unit={
              printProposal.unitId ? (unitById.get(printProposal.unitId) ?? null) : null
            }
            clientLabel={
              printProposal.client ? clientKindLabel(printProposal.client) : ""
            }
            ncById={ncById}
            unitById={unitById}
            generatedDate={todayIso}
          />,
          document.body,
        )}
    </>
  );
}
