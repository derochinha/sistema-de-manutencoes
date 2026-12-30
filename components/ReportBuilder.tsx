"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "./api";
import { triggerPrint } from "./print";
import { PrintReport, type ReportDraft } from "./PrintReport";
import { NormasField } from "./NormasField";
import { COMPANY } from "@/lib/company";
import {
  compareNcPriority,
  NC_CLASSIFICATION_LABEL,
  NC_SYSTEM_LABEL,
  ncIsOpen,
  reportDefaults,
  suggestClassification,
} from "@/lib/nc";
import { formatDate } from "@/lib/routes";
import type {
  NcSystem,
  Nonconformity,
  TechnicalReport,
  Unit,
} from "@/lib/types";

function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function defaultSystem(unit: Unit): NcSystem {
  const type = (unit.serviceType ?? "").toLowerCase();
  if (type.includes("corta-fogo") || type.includes("porta")) return "portas";
  return unit.serviceType === "Apenas Central de Alarme" ? "alarme" : "bombas";
}

interface Props {
  units: Unit[];
  ncs: Nonconformity[];
  /** Relatório existente para editar, ou null para novo. */
  existing: TechnicalReport | null;
  initialUnitId: number;
  authorDefault: string;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}

/**
 * Confecção do relatório técnico por unidade + sistema (bombas OU
 * alarme, nunca combinado), no modelo da Jumper: campos editáveis
 * com textos padrão, NCs selecionáveis e folha A4 imprimível.
 * Marcar como enviado atualiza o controle do RT da visita vinculada.
 */
export function ReportBuilder({
  units,
  ncs,
  existing,
  initialUnitId,
  authorDefault,
  onClose,
  onSaved,
}: Props) {
  const [unitId, setUnitId] = useState(existing?.unitId ?? initialUnitId);
  const unit = units.find((u) => u.id === unitId) ?? units[0];
  const [system, setSystem] = useState<NcSystem>(
    existing?.system ?? defaultSystem(unit),
  );
  const [visitId, setVisitId] = useState(existing?.visitId?.toString() ?? "");
  const [reportDate, setReportDate] = useState(existing?.reportDate ?? todayIso());
  const [authorName, setAuthorName] = useState(existing?.authorName ?? authorDefault);
  const defaults = useMemo(() => reportDefaults(system), [system]);
  const [fields, setFields] = useState(() =>
    existing
      ? {
          classification: existing.classification ?? "",
          introduction: existing.introduction,
          objective: existing.objective,
          norms: existing.norms,
          procedures: existing.procedures,
          considerations: existing.considerations,
          conclusion: existing.conclusion,
          certifications: existing.certifications,
        }
      : {
          classification: "",
          introduction: reportDefaults(defaultSystem(unit)).introduction,
          objective: reportDefaults(defaultSystem(unit)).objective,
          norms: reportDefaults(defaultSystem(unit)).norms,
          procedures: reportDefaults(defaultSystem(unit)).procedures,
          considerations: reportDefaults(defaultSystem(unit)).considerations,
          conclusion: reportDefaults(defaultSystem(unit)).conclusion,
          certifications: COMPANY.certifications,
        },
  );
  const candidateNcs = useMemo(
    () =>
      ncs
        .filter((nc) => nc.unitId === unitId && nc.system === system)
        .sort(compareNcPriority),
    [ncs, unitId, system],
  );
  const [selectedNcIds, setSelectedNcIds] = useState<number[]>(() =>
    existing
      ? existing.ncIds
      : ncs
          .filter(
            (nc) =>
              nc.unitId === initialUnitId &&
              nc.system === defaultSystem(unit) &&
              ncIsOpen(nc),
          )
          .map((nc) => nc.id),
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [printing, setPrinting] = useState(false);

  const selectedNcs = candidateNcs.filter((nc) => selectedNcIds.includes(nc.id));
  const suggested = suggestClassification(selectedNcs);

  const draft: ReportDraft = {
    unitId,
    visitId: visitId ? Number(visitId) : null,
    system,
    status: existing?.status ?? "rascunho",
    reportDate,
    authorName: authorName || null,
    classification: fields.classification || suggested,
    introduction: fields.introduction,
    objective: fields.objective,
    norms: fields.norms,
    procedures: fields.procedures,
    considerations: fields.considerations,
    conclusion: fields.conclusion,
    certifications: fields.certifications,
    ncIds: selectedNcIds,
  };

  useEffect(() => {
    if (!printing) return;
    const timer = setTimeout(() => {
      triggerPrint("report");
      setPrinting(false);
    }, 80);
    return () => clearTimeout(timer);
  }, [printing]);

  function changeSystem(next: NcSystem) {
    setSystem(next);
    const nextDefaults = reportDefaults(next);
    // Troca os textos padrão só se ainda forem os padrão do sistema anterior.
    setFields((current) => ({
      ...current,
      introduction:
        current.introduction === defaults.introduction
          ? nextDefaults.introduction
          : current.introduction,
      objective:
        current.objective === defaults.objective ? nextDefaults.objective : current.objective,
      norms: current.norms === defaults.norms ? nextDefaults.norms : current.norms,
      procedures:
        current.procedures === defaults.procedures
          ? nextDefaults.procedures
          : current.procedures,
      considerations:
        current.considerations === defaults.considerations
          ? nextDefaults.considerations
          : current.considerations,
      conclusion:
        current.conclusion === defaults.conclusion
          ? nextDefaults.conclusion
          : current.conclusion,
    }));
    setSelectedNcIds(
      ncs
        .filter((nc) => nc.unitId === unitId && nc.system === next && ncIsOpen(nc))
        .map((nc) => nc.id),
    );
  }

  function changeUnit(nextId: number) {
    setUnitId(nextId);
    setVisitId("");
    setSelectedNcIds(
      ncs
        .filter((nc) => nc.unitId === nextId && nc.system === system && ncIsOpen(nc))
        .map((nc) => nc.id),
    );
  }

  async function save(status: "rascunho" | "enviado") {
    setBusy(true);
    setError(null);
    try {
      const body = { ...draft, status };
      if (existing) {
        await api(`/api/reports/${existing.id}`, { method: "PATCH", body });
      } else {
        await api("/api/reports", { method: "POST", body });
      }
      await onSaved(
        status === "enviado"
          ? "Relatório marcado como enviado (controle do RT atualizado)."
          : "Rascunho do relatório salvo.",
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  const textField = (
    label: string,
    key: keyof typeof fields,
    rows: number,
    hint?: string,
  ) => (
    <label className="field">
      <span>{label}</span>
      <textarea
        rows={rows}
        value={fields[key]}
        onChange={(e) => setFields((c) => ({ ...c, [key]: e.target.value }))}
      />
      {hint && <span className="mt-1 block text-[0.82rem] font-normal text-muted">{hint}</span>}
    </label>
  );

  return (
    <div
      className="fixed inset-0 z-40 grid items-end justify-items-center bg-[rgba(16,21,27,0.58)] min-[720px]:place-items-center min-[720px]:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Relatório técnico"
    >
      <div className="max-h-[94dvh] w-full max-w-[820px] overflow-y-auto rounded-t-[18px] bg-surface p-5 max-[640px]:px-3.5 min-[720px]:rounded-[18px]">
        <div className="mb-1.5 flex items-start gap-3">
          <h2 className="m-0 min-w-0 flex-1 text-[1.2rem] font-bold text-ink">
            {existing ? "Editar relatório técnico" : "Novo relatório técnico"}
          </h2>
          <button className="btn btn-small" type="button" onClick={onClose}>
            Fechar
          </button>
        </div>
        <p className="m-0 mb-4 text-[0.9rem] text-muted">
          Um relatório por unidade e sistema — casa de bombas e central de
          alarme sempre separados. Textos padrão editáveis; confira normas e
          conclusão antes de enviar.
        </p>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
          <label className="field">
            <span>Unidade *</span>
            <select value={unitId} onChange={(e) => changeUnit(Number(e.target.value))}>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Sistema *</span>
            <select value={system} onChange={(e) => changeSystem(e.target.value as NcSystem)}>
              {(Object.keys(NC_SYSTEM_LABEL) as NcSystem[]).map((s) => (
                <option key={s} value={s}>
                  {NC_SYSTEM_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid grid-cols-3 gap-3 max-[720px]:grid-cols-1">
          <label className="field">
            <span>Data do relatório</span>
            <input type="date" value={reportDate} onChange={(e) => setReportDate(e.target.value)} />
          </label>
          <label className="field">
            <span>Responsável pela elaboração</span>
            <input value={authorName} onChange={(e) => setAuthorName(e.target.value)} />
          </label>
          <label className="field">
            <span>Visita vinculada (controle do RT)</span>
            <select value={visitId} onChange={(e) => setVisitId(e.target.value)}>
              <option value="">Sem vínculo</option>
              {unit.visits.map((visit) => (
                <option key={visit.id} value={visit.id}>
                  {formatDate(visit.visitDate)} · RT {visit.rtReportStatus}
                  {visit.rtReportDue ? ` · prazo ${formatDate(visit.rtReportDue)}` : ""}
                </option>
              ))}
            </select>
          </label>
        </div>

        <h3 className="mt-2 mb-2 text-[1rem] font-bold text-ink">
          Não conformidades incluídas ({selectedNcs.length} de {candidateNcs.length})
        </h3>
        {candidateNcs.length === 0 ? (
          <p className="m-0 mb-4 text-[0.92rem] text-muted">
            Nenhuma NC de {NC_SYSTEM_LABEL[system].toLowerCase()} registrada
            nesta unidade. O relatório sai sem diagnóstico de NCs.
          </p>
        ) : (
          <ul className="m-0 mb-4 grid list-none gap-2 p-0">
            {candidateNcs.map((nc) => (
              <li key={nc.id}>
                <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-[10px] border border-line px-3 py-2">
                  <input
                    type="checkbox"
                    className="h-5 w-5 flex-none accent-[#c8102e]"
                    checked={selectedNcIds.includes(nc.id)}
                    onChange={(e) =>
                      setSelectedNcIds((current) =>
                        e.target.checked
                          ? [...current, nc.id]
                          : current.filter((id) => id !== nc.id),
                      )
                    }
                  />
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <strong>
                      {nc.code} — {nc.title}
                    </strong>
                    <span className="block text-[0.84rem] text-muted">
                      {NC_CLASSIFICATION_LABEL[nc.classification]} · identificada em{" "}
                      {formatDate(nc.identifiedDate)}
                      {nc.recurring ? " · mantida da vistoria anterior" : ""}
                    </span>
                  </span>
                  <span
                    className={`badge ${nc.classification === "restritiva" ? "badge-danger" : "badge-warn"}`}
                  >
                    {NC_CLASSIFICATION_LABEL[nc.classification]}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}

        {textField("1. Introdução", "introduction", 5)}
        {textField("2. Objetivo", "objective", 2)}
        <NormasField
          label="3. Normas de referência (uma por linha)"
          mode="linhas"
          system={system}
          rows={4}
          value={fields.norms}
          onChange={(norms) => setFields((c) => ({ ...c, norms }))}
        />
        {textField("4. Procedimentos executados", "procedures", 7)}
        {textField("6. Considerações", "considerations", 4)}
        <label className="field">
          <span>7. Conclusão — classificação da situação</span>
          <input
            value={fields.classification}
            onChange={(e) => setFields((c) => ({ ...c, classification: e.target.value }))}
            placeholder={`Sugerida pelas NCs: ${suggested}`}
          />
        </label>
        {textField("7. Conclusão — justificativa", "conclusion", 4)}
        {textField("8. Certificações", "certifications", 4)}

        <div className="flex flex-wrap gap-2">
          <button className="btn" type="button" disabled={busy} onClick={() => save("rascunho")}>
            Salvar rascunho
          </button>
          <button
            className="btn btn-primary"
            type="button"
            disabled={busy}
            onClick={() => save("enviado")}
          >
            Marcar como enviado
          </button>
          <button className="btn" type="button" onClick={() => setPrinting(true)}>
            Imprimir / PDF (A4)
          </button>
          <button className="btn" type="button" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
        </div>
        <p className="m-0 mt-3 text-[0.84rem] text-muted">
          Imprimir usa a prévia do navegador (salvar como PDF). Salve antes de
          imprimir para o relatório ficar registrado.
        </p>
      </div>
      {printing &&
        createPortal(
          <PrintReport unit={unit} report={draft} ncs={selectedNcs} />,
          document.body,
        )}
    </div>
  );
}
