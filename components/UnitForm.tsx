"use client";

import { useState, type FormEvent } from "react";
import type { LinkedEntity, Unit } from "@/lib/types";

export interface UnitFormValues {
  name: string;
  client: "rede-a" | "rede-b";
  legalName: string;
  cnpj: string;
  address: string;
  city: string;
  routeGroup: string;
  routeNote: string;
  frequencyMonths: number;
  serviceType: string;
  serviceMinutes: string;
  minTechnicians: string;
  linkedGroup: string;
  bestTime: string;
  contactName: string;
  contactPhone: string;
  notes: string;
  active: boolean;
}

export function unitToFormValues(unit: Unit): UnitFormValues {
  return {
    name: unit.name,
    client: unit.client,
    legalName: unit.legalName ?? "",
    cnpj: unit.cnpj ?? "",
    address: unit.address,
    city: unit.city,
    routeGroup: unit.routeGroup,
    routeNote: unit.routeNote ?? "",
    frequencyMonths: unit.frequencyMonths,
    serviceType: unit.serviceType ?? "",
    serviceMinutes: unit.serviceMinutes?.toString() ?? "",
    minTechnicians: unit.minTechnicians?.toString() ?? "",
    linkedGroup: unit.linkedGroup ?? "",
    bestTime: unit.bestTime ?? "",
    contactName: unit.contactName ?? "",
    contactPhone: unit.contactPhone ?? "",
    notes: unit.notes ?? "",
    active: unit.active,
  };
}

export const EMPTY_UNIT_FORM: UnitFormValues = {
  name: "",
  client: "rede-a",
  legalName: "",
  cnpj: "",
  address: "",
  city: "Belo Horizonte/MG",
  routeGroup: "",
  routeNote: "",
  frequencyMonths: 1,
  serviceType: "",
  serviceMinutes: "",
  minTechnicians: "",
  linkedGroup: "",
  bestTime: "",
  contactName: "",
  contactPhone: "",
  notes: "",
  active: true,
};

interface Props {
  initial: UnitFormValues;
  groups: string[];
  linkedEntities?: LinkedEntity[];
  submitLabel: string;
  onSubmit: (values: UnitFormValues) => Promise<void>;
  onCancel: () => void;
}

export function UnitForm({ initial, groups, linkedEntities = [], submitLabel, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState<UnitFormValues>(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function set<K extends keyof UnitFormValues>(key: K, value: UnitFormValues[K]) {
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
          <span>Nome da unidade/cliente *</span>
          <input value={values.name} onChange={(e) => set("name", e.target.value)} required />
        </label>
        <label className="field">
          <span>Cliente *</span>
          <select
            value={values.client}
            onChange={(e) => set("client", e.target.value as UnitFormValues["client"])}
          >
            <option value="rede-a">Rede A</option>
            <option value="rede-b">Rede B</option>
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
        <label className="field">
          <span>Endereço *</span>
          <input value={values.address} onChange={(e) => set("address", e.target.value)} required />
        </label>
        <label className="field">
          <span>Cidade *</span>
          <input value={values.city} onChange={(e) => set("city", e.target.value)} required />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
        <label className="field">
          <span>Grupo de rota *</span>
          <input
            value={values.routeGroup}
            onChange={(e) => set("routeGroup", e.target.value)}
            list="route-groups"
            required
          />
          <datalist id="route-groups">
            {groups.map((group) => (
              <option key={group} value={group} />
            ))}
          </datalist>
        </label>
        <label className="field">
          <span>Nota da rota</span>
          <input
            value={values.routeNote}
            onChange={(e) => set("routeNote", e.target.value)}
            placeholder="Ex.: ≈48 min ida/volta à sede"
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
        <label className="field">
          <span>Frequência</span>
          <select
            value={values.frequencyMonths}
            onChange={(e) => set("frequencyMonths", Number(e.target.value))}
          >
            <option value={1}>Mensal</option>
            <option value={2}>A cada 2 meses</option>
            <option value={3}>Trimestral</option>
            <option value={6}>Semestral</option>
            <option value={12}>Anual</option>
          </select>
        </label>
        <label className="field">
          <span>Tipo de serviço</span>
          <select
            value={values.serviceType}
            onChange={(e) => set("serviceType", e.target.value)}
          >
            <option value="">Não informado</option>
            <option value="Casa de Bombas + Central de Alarme">
              Casa de Bombas + Central de Alarme
            </option>
            <option value="Apenas Central de Alarme">
              Apenas Central de Alarme
            </option>
            <option value="Apenas Casa de Bombas">Apenas Casa de Bombas</option>
            <option value="Portas Corta-Fogo">Portas Corta-Fogo</option>
            {values.serviceType &&
              ![
                "Casa de Bombas + Central de Alarme",
                "Apenas Central de Alarme",
                "Apenas Casa de Bombas",
                "Portas Corta-Fogo",
              ].includes(values.serviceType) && (
                <option value={values.serviceType}>{values.serviceType}</option>
              )}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
        <label className="field">
          <span>Tempo individual desta manutenção (min)</span>
          <input
            type="number"
            min={0}
            max={1440}
            placeholder="Vazio = média do tipo"
            value={values.serviceMinutes}
            onChange={(e) => set("serviceMinutes", e.target.value)}
          />
          <small className="text-muted">Prevalece sobre a média do tipo (bombas+alarme 2h, alarme 1h, bombas 40 min). Exceções se ajustam aqui, sem código.</small>
        </label>
        <label className="field">
          <span>Equipe mínima própria (técnicos)</span>
          <input
            type="number"
            min={1}
            max={20}
            placeholder="Vazio = regra do tipo"
            value={values.minTechnicians}
            onChange={(e) => set("minTechnicians", e.target.value)}
          />
          <small className="text-muted">Regra do tipo: com alarme = 2, bombas apenas = 1. Preencha só se esta unidade divergir.</small>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
        <label className="field">
          <span>Entidade vinculada (visita única)</span>
          <select
            value={values.linkedGroup}
            onChange={(e) => set("linkedGroup", e.target.value)}
          >
            <option value="">Sem vínculo</option>
            {linkedEntities.map((entity) => (
              <option key={entity.key} value={entity.key}>
                {entity.name}
              </option>
            ))}
            {values.linkedGroup &&
              !linkedEntities.some((e) => e.key === values.linkedGroup) && (
                <option value={values.linkedGroup}>{values.linkedGroup}</option>
              )}
          </select>
          <small className="text-muted">Mesma entidade/endereço: a visita única contabiliza para todos os cadastros vinculados. Crie/edite vínculos em “Exceções e vínculos”.</small>
        </label>
        <label className="field">
          <span>Melhor horário</span>
          <input
            value={values.bestTime}
            onChange={(e) => set("bestTime", e.target.value)}
            placeholder="Ex.: manhã, tarde, após as 17h"
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
        <label className="field">
          <span>Razão social</span>
          <input value={values.legalName} onChange={(e) => set("legalName", e.target.value)} />
        </label>
        <label className="field">
          <span>CNPJ</span>
          <input value={values.cnpj} onChange={(e) => set("cnpj", e.target.value)} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
        <label className="field">
          <span>Contato (nome)</span>
          <input value={values.contactName} onChange={(e) => set("contactName", e.target.value)} />
        </label>
        <label className="field">
          <span>Contato (telefone)</span>
          <input value={values.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} />
        </label>
      </div>
      <label className="field">
        <span>Observações</span>
        <textarea
          rows={3}
          value={values.notes}
          onChange={(e) => set("notes", e.target.value)}
        />
      </label>
      <label className="field flex items-center gap-2">
        <input
          type="checkbox"
          checked={values.active}
          onChange={(e) => set("active", e.target.checked)}
          className="w-auto"
        />
        <span className="m-0">Unidade ativa (aparece nas rotas)</span>
      </label>
      <div className="mt-3.5 flex flex-wrap gap-2 max-[640px]:[&>*]:flex-[1_1_calc(50%-4px)]">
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
