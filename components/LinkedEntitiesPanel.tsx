"use client";

import { useState, type FormEvent } from "react";
import { api } from "./api";
import type { LinkedEntity, Unit } from "@/lib/types";

interface Props {
  units: Unit[];
  linkedEntities: LinkedEntity[];
  onClose: () => void;
  onChanged: (message: string) => Promise<void>;
}

/**
 * Exceções e vínculos (2026-12-30): o responsável configura direto
 * no sistema, sem código — entidades vinculadas (mesma
 * entidade/endereço, visita única que contabiliza para todos os
 * cadastros), tempo conjunto da visita única e equipe mínima.
 * Tempo e equipe individuais ficam no cadastro de cada unidade.
 */
export function LinkedEntitiesPanel({ units, linkedEntities, onClose, onChanged }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [jointMinutes, setJointMinutes] = useState("");
  const [minTechnicians, setMinTechnicians] = useState("2");
  const [unitIds, setUnitIds] = useState<number[]>([]);

  function reset() {
    setEditingKey(null);
    setName("");
    setJointMinutes("");
    setMinTechnicians("2");
    setUnitIds([]);
  }

  function startEdit(entity: LinkedEntity) {
    setEditingKey(entity.key);
    setName(entity.name);
    setJointMinutes(entity.jointMinutes?.toString() ?? "");
    setMinTechnicians(entity.minTechnicians?.toString() ?? "2");
    setUnitIds(entity.unitIds);
  }

  function toggleUnit(id: number) {
    setUnitIds((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = {
        name,
        jointMinutes: jointMinutes === "" ? null : Number(jointMinutes),
        minTechnicians: minTechnicians === "" ? null : Number(minTechnicians),
        unitIds,
      };
      if (editingKey) {
        await api(`/api/linked-entities/${encodeURIComponent(editingKey)}`, {
          method: "PATCH",
          body,
        });
        reset();
        await onChanged("Entidade vinculada atualizada.");
      } else {
        await api("/api/linked-entities", { method: "POST", body });
        reset();
        await onChanged("Entidade vinculada criada.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(entity: LinkedEntity) {
    if (!window.confirm(`Desvincular "${entity.name}"? As unidades voltam a ser agendadas separadamente.`)) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/linked-entities/${encodeURIComponent(entity.key)}`, {
        method: "DELETE",
      });
      reset();
      await onChanged("Vínculo removido.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  const unitName = (id: number) => units.find((u) => u.id === id)?.name ?? `#${id}`;

  return (
    <div className="fixed inset-0 z-40 grid items-end justify-items-center bg-[rgba(24,26,30,0.58)] min-[720px]:place-items-center min-[720px]:p-6" role="dialog" aria-modal="true" aria-label="Exceções e vínculos">
      <div className="w-full max-w-[680px] max-h-[92dvh] overflow-y-auto rounded-t-[18px] bg-surface p-5 max-[640px]:px-3.5 max-[640px]:pt-4 max-[640px]:pb-[calc(16px+env(safe-area-inset-bottom))] min-[720px]:rounded-[18px]">
        <div className="mb-1.5 flex items-start gap-3">
          <h2 className="m-0 min-w-0 flex-1 text-[1.25rem] font-bold text-brand [overflow-wrap:anywhere]">Exceções e vínculos</h2>
          <button className="btn btn-small" type="button" onClick={onClose}>
            Fechar
          </button>
        </div>
        <p className="mt-0 mb-4 text-muted">
          Casos excepcionais se resolvem aqui, sem alterar código:
          unidades que são basicamente a <strong>mesma entidade</strong>{" "}
          (mesmo endereço) viram uma <strong>visita única</strong> que
          contabiliza para todos os cadastros vinculados, com tempo
          conjunto e equipe mínima próprios. Se a visita única não for
          possível num mês, o planejamento separa em dias diferentes e
          avisa. Tempo e equipe individuais de cada manutenção ficam
          no cadastro da unidade (“Editar dados”).
        </p>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {linkedEntities.length === 0 ? (
          <p className="text-muted">Nenhuma entidade vinculada ainda.</p>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0">
            {linkedEntities.map((entity) => (
              <li key={entity.key} className="rounded-[10px] border border-line px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="min-w-0 flex-1 [overflow-wrap:anywhere]">{entity.name}</strong>
                  <button className="btn btn-small" type="button" disabled={busy} onClick={() => startEdit(entity)}>
                    Editar
                  </button>
                  <button className="btn btn-small" type="button" disabled={busy} onClick={() => void remove(entity)}>
                    Desvincular
                  </button>
                </div>
                <div className="text-[0.88rem] text-muted [overflow-wrap:anywhere]">
                  {entity.unitIds.length
                    ? entity.unitIds.map(unitName).join(" + ")
                    : "sem unidades vinculadas"}{" "}
                  · visita única de{" "}
                  {entity.jointMinutes !== null
                    ? `${entity.jointMinutes} min`
                    : "maior tempo individual (premissa)"}{" "}
                  · equipe mínima {entity.minTechnicians ?? 2} técnicos
                </div>
              </li>
            ))}
          </ul>
        )}

        <h3 className="mt-[22px] mb-2.5 border-t border-line pt-4 text-base font-bold text-brand">
          {editingKey ? "Editar entidade vinculada" : "Nova entidade vinculada"}
        </h3>
        <form onSubmit={submit}>
          <label className="field">
            <span>Nome da entidade *</span>
            <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Ex.: nome do local/entidade" />
          </label>
          <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
            <label className="field">
              <span>Tempo conjunto da visita única (min)</span>
              <input
                type="number"
                min={0}
                max={1440}
                placeholder="Vazio = maior tempo individual"
                value={jointMinutes}
                onChange={(e) => setJointMinutes(e.target.value)}
              />
              <small className="text-muted">É o tempo da visita que vale para todos — não é a soma dos tempos individuais.</small>
            </label>
            <label className="field">
              <span>Equipe mínima da visita vinculada</span>
              <input
                type="number"
                min={1}
                max={20}
                value={minTechnicians}
                onChange={(e) => setMinTechnicians(e.target.value)}
              />
            </label>
          </div>
          <fieldset className="field">
            <legend className="font-semibold">Unidades desta entidade</legend>
            <div className="grid max-h-[220px] gap-1 overflow-y-auto rounded-[10px] border border-line p-2">
              {units.map((unit) => (
                <label key={unit.id} className="flex min-h-[36px] items-center gap-2">
                  <input
                    type="checkbox"
                    className="w-auto"
                    checked={unitIds.includes(unit.id)}
                    onChange={() => toggleUnit(unit.id)}
                  />
                  <span className="[overflow-wrap:anywhere]">
                    {unit.name}
                    {unit.linkedGroup && unit.linkedGroup !== editingKey
                      ? ` (hoje em ${unit.linkedName ?? unit.linkedGroup})`
                      : ""}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-3.5 flex flex-wrap gap-2 max-[640px]:[&>*]:flex-[1_1_calc(50%-4px)]">
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? "Salvando…" : editingKey ? "Salvar vínculo" : "Criar vínculo"}
            </button>
            {editingKey && (
              <button className="btn" type="button" disabled={busy} onClick={reset}>
                Cancelar edição
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
