"use client";

import { useState, type FormEvent } from "react";
import {
  NC_CLASSIFICATION_LABEL,
  NC_STATUSES,
  NC_STATUS_LABEL,
  NC_SYSTEM_LABEL,
} from "@/lib/nc";
import type {
  NcClassification,
  NcStatus,
  NcSystem,
  Nonconformity,
  Unit,
} from "@/lib/types";

export interface NcFormValues {
  unitId: number;
  visitId: string;
  system: NcSystem;
  classification: NcClassification;
  title: string;
  description: string;
  impact: string;
  norms: string;
  recommendation: string;
  materials: string;
  location: string;
  owner: string;
  status: NcStatus;
  identifiedDate: string;
  targetDate: string;
  correctedDate: string;
  recurring: boolean;
  source: string;
  shutdownRequired: boolean;
  retestRequired: boolean;
}

function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function emptyNcForm(unitId: number, system: NcSystem = "bombas"): NcFormValues {
  return {
    unitId,
    visitId: "",
    system,
    classification: "nao-restritiva",
    title: "",
    description: "",
    impact: "",
    norms: "",
    recommendation: "",
    materials: "",
    location: "",
    owner: "",
    status: "aberta",
    identifiedDate: todayIso(),
    targetDate: "",
    correctedDate: "",
    recurring: false,
    source: "",
    shutdownRequired: false,
    retestRequired: false,
  };
}

export function ncToFormValues(nc: Nonconformity): NcFormValues {
  return {
    unitId: nc.unitId,
    visitId: nc.visitId?.toString() ?? "",
    system: nc.system,
    classification: nc.classification,
    title: nc.title,
    description: nc.description,
    impact: nc.impact ?? "",
    norms: nc.norms ?? "",
    recommendation: nc.recommendation ?? "",
    materials: nc.materials ?? "",
    location: nc.location ?? "",
    owner: nc.owner ?? "",
    status: nc.status,
    identifiedDate: nc.identifiedDate,
    targetDate: nc.targetDate ?? "",
    correctedDate: nc.correctedDate ?? "",
    recurring: nc.recurring,
    source: nc.source ?? "",
    shutdownRequired: nc.shutdownRequired,
    retestRequired: nc.retestRequired,
  };
}

interface Props {
  initial: NcFormValues;
  units: Unit[];
  /** Unidade travada na edição (a NC não muda de unidade). */
  lockUnit?: boolean;
  submitLabel: string;
  onSubmit: (values: NcFormValues) => Promise<void>;
  onCancel: () => void;
}

export function NcForm({ initial, units, lockUnit, submitLabel, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState<NcFormValues>(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const unit = units.find((u) => u.id === values.unitId);

  function set<K extends keyof NcFormValues>(key: K, value: NcFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit(values);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
        <label className="field">
          <span>Unidade *</span>
          <select
            value={values.unitId}
            disabled={lockUnit}
            onChange={(e) => set("unitId", Number(e.target.value))}
          >
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Sistema * (relatórios separados)</span>
          <select
            value={values.system}
            onChange={(e) => set("system", e.target.value as NcSystem)}
          >
            {(Object.keys(NC_SYSTEM_LABEL) as NcSystem[]).map((system) => (
              <option key={system} value={system}>
                {NC_SYSTEM_LABEL[system]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
        <label className="field">
          <span>Classificação *</span>
          <select
            value={values.classification}
            onChange={(e) => set("classification", e.target.value as NcClassification)}
          >
            {(Object.keys(NC_CLASSIFICATION_LABEL) as NcClassification[]).map((c) => (
              <option key={c} value={c}>
                {NC_CLASSIFICATION_LABEL[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Status do ciclo</span>
          <select value={values.status} onChange={(e) => set("status", e.target.value as NcStatus)}>
            {NC_STATUSES.map((status) => (
              <option key={status} value={status}>
                {NC_STATUS_LABEL[status]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>Título *</span>
        <input
          value={values.title}
          onChange={(e) => set("title", e.target.value)}
          placeholder="Ex.: Ausência de contato de selo (autorretenção) no QCBI"
          required
        />
      </label>
      <label className="field">
        <span>Descrição *</span>
        <textarea
          rows={4}
          value={values.description}
          onChange={(e) => set("description", e.target.value)}
          required
        />
      </label>
      <label className="field">
        <span>Impacto</span>
        <textarea rows={3} value={values.impact} onChange={(e) => set("impact", e.target.value)} />
      </label>
      <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
        <label className="field">
          <span>Normas de referência</span>
          <input
            value={values.norms}
            onChange={(e) => set("norms", e.target.value)}
            placeholder="Ex.: NBR 13714; IT 17 CBMMG"
          />
        </label>
        <label className="field">
          <span>Onde (local da correção)</span>
          <input
            value={values.location}
            onChange={(e) => set("location", e.target.value)}
            placeholder="Ex.: Painel, Casa de Bombas, Recalque"
          />
        </label>
      </div>
      <label className="field">
        <span>Recomendação / ação corretiva (como)</span>
        <textarea
          rows={3}
          value={values.recommendation}
          onChange={(e) => set("recommendation", e.target.value)}
        />
      </label>
      <label className="field">
        <span>Materiais necessários (necessidade de compra)</span>
        <textarea
          rows={2}
          value={values.materials}
          onChange={(e) => set("materials", e.target.value)}
          placeholder="Ex.: 01 tampão Storz 2 ½&quot; em latão com corrente"
        />
      </label>
      <div className="grid grid-cols-3 gap-3 max-[720px]:grid-cols-1">
        <label className="field">
          <span>Identificada em</span>
          <input
            type="date"
            value={values.identifiedDate}
            onChange={(e) => set("identifiedDate", e.target.value)}
            required
          />
        </label>
        <label className="field">
          <span>Prazo alvo</span>
          <input type="date" value={values.targetDate} onChange={(e) => set("targetDate", e.target.value)} />
        </label>
        <label className="field">
          <span>Corrigida em</span>
          <input
            type="date"
            value={values.correctedDate}
            onChange={(e) => set("correctedDate", e.target.value)}
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
        <label className="field">
          <span>Responsável interno (opcional)</span>
          <input
            value={values.owner}
            onChange={(e) => set("owner", e.target.value)}
            placeholder="Ex.: Equipe Jumper"
          />
        </label>
        <label className="field">
          <span>Visita vinculada (opcional)</span>
          <select value={values.visitId} onChange={(e) => set("visitId", e.target.value)}>
            <option value="">Sem vínculo</option>
            {(unit?.visits ?? []).map((visit) => (
              <option key={visit.id} value={visit.id}>
                Visita de {visit.visitDate.split("-").reverse().join("/")}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>Fonte / origem</span>
        <input
          value={values.source}
          onChange={(e) => set("source", e.target.value)}
          placeholder="Ex.: Relatório técnico dez/2026 — casa de bombas"
        />
      </label>
      <div className="mb-4 grid gap-2 text-[0.94rem]">
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            className="h-5 w-5 accent-[#c8102e]"
            checked={values.recurring}
            onChange={(e) => set("recurring", e.target.checked)}
          />
          Mantida em relação à vistoria anterior (recorrência)
        </label>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            className="h-5 w-5 accent-[#c8102e]"
            checked={values.shutdownRequired}
            onChange={(e) => set("shutdownRequired", e.target.checked)}
          />
          Correção exige desligamento do sistema
        </label>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            className="h-5 w-5 accent-[#c8102e]"
            checked={values.retestRequired}
            onChange={(e) => set("retestRequired", e.target.checked)}
          />
          Correção exige reteste para fechar
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? "Salvando…" : submitLabel}
        </button>
        <button className="btn" type="button" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
