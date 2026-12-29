"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "./api";
import { triggerPrint } from "./print";
import { PrintProposal, type ProposalDraft } from "./PrintProposal";
import {
  compareNcPriority,
  NC_CLASSIFICATION_LABEL,
  NC_SYSTEM_LABEL,
  ncIsOpen,
} from "@/lib/nc";
import { formatDate } from "@/lib/routes";
import type {
  ClientKind,
  CorrectiveProposal,
  Nonconformity,
  ProposalItem,
  Unit,
} from "@/lib/types";

function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

interface Props {
  units: Unit[];
  ncs: Nonconformity[];
  existing: CorrectiveProposal | null;
  initialUnitId: number | null;
  clientLabel: (unit: Unit) => string;
  clientKindLabel: (client: ClientKind) => string;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}

/**
 * Mapa/guia para confecção da proposta de manutenção corretiva a
 * partir das NCs abertas de uma unidade (ou de um cliente):
 * prioridade restritivas primeiro, escopo item a item, materiais
 * consolidados, sequência sugerida e precificação posterior.
 */
export function ProposalGuide({
  units,
  ncs,
  existing,
  initialUnitId,
  clientLabel,
  clientKindLabel,
  onClose,
  onSaved,
}: Props) {
  const [scope, setScope] = useState<"unidade" | "cliente">(
    existing && !existing.unitId ? "cliente" : "unidade",
  );
  const [unitId, setUnitId] = useState<number>(
    existing?.unitId ?? initialUnitId ?? units[0]?.id ?? 0,
  );
  const [client, setClient] = useState<ClientKind>(
    existing?.client ?? units[0]?.client ?? ("pardini" as ClientKind),
  );
  const unit = units.find((u) => u.id === unitId) ?? null;
  const scopeUnitIds = useMemo(
    () =>
      scope === "unidade"
        ? new Set([unitId])
        : new Set(units.filter((u) => u.client === client).map((u) => u.id)),
    [scope, unitId, client, units],
  );
  const candidates = useMemo(
    () =>
      ncs
        .filter((nc) => scopeUnitIds.has(nc.unitId) && ncIsOpen(nc))
        .sort(compareNcPriority),
    [ncs, scopeUnitIds],
  );
  const [items, setItems] = useState<ProposalItem[]>(() =>
    existing
      ? existing.items
      : ncs
          .filter((nc) => nc.unitId === (initialUnitId ?? units[0]?.id) && ncIsOpen(nc))
          .sort(compareNcPriority)
          .map((nc, index) => ({
            ncId: nc.id,
            sequence: index + 1,
            scope: nc.recommendation ?? nc.title,
            materials: nc.materials,
            shutdownRequired: nc.shutdownRequired,
            retestRequired: nc.retestRequired,
            laborPrice: null,
            materialsPrice: null,
            deadline: null,
          })),
  );
  const [title, setTitle] = useState(
    existing?.title ??
      `Proposta de manutenção corretiva — ${unit?.name ?? clientKindLabel(client)}`,
  );
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [laborPrice, setLaborPrice] = useState(existing?.laborPrice ?? "");
  const [materialsPrice, setMaterialsPrice] = useState(existing?.materialsPrice ?? "");
  const [deadline, setDeadline] = useState(existing?.deadline ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [printing, setPrinting] = useState(false);

  const ncById = useMemo(() => new Map(ncs.map((nc) => [nc.id, nc])), [ncs]);
  const unitById = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const selectedIds = new Set(items.map((item) => item.ncId));
  const orderedItems = [...items]
    .sort((a, b) => a.sequence - b.sequence)
    .map((item, index) => ({ ...item, sequence: index + 1 }));

  const draft: ProposalDraft = {
    unitId: scope === "unidade" ? unitId : null,
    client: scope === "cliente" ? client : null,
    title,
    status: existing?.status ?? "rascunho",
    notes: notes || null,
    laborPrice: laborPrice || null,
    materialsPrice: materialsPrice || null,
    deadline: deadline || null,
    items: orderedItems,
  };

  useEffect(() => {
    if (!printing) return;
    const timer = setTimeout(() => {
      triggerPrint("proposal");
      setPrinting(false);
    }, 80);
    return () => clearTimeout(timer);
  }, [printing]);

  function toggleNc(nc: Nonconformity, checked: boolean) {
    setItems((current) => {
      if (!checked) return current.filter((item) => item.ncId !== nc.id);
      return [
        ...current,
        {
          ncId: nc.id,
          sequence: current.length + 1,
          scope: nc.recommendation ?? nc.title,
          materials: nc.materials,
          shutdownRequired: nc.shutdownRequired,
          retestRequired: nc.retestRequired,
          laborPrice: null,
          materialsPrice: null,
          deadline: null,
        },
      ];
    });
  }

  function patchItem(ncId: number, patch: Partial<ProposalItem>) {
    setItems((current) =>
      current.map((item) => (item.ncId === ncId ? { ...item, ...patch } : item)),
    );
  }

  function moveItem(ncId: number, delta: number) {
    setItems((current) => {
      const ordered = [...current].sort((a, b) => a.sequence - b.sequence);
      const index = ordered.findIndex((item) => item.ncId === ncId);
      const target = index + delta;
      if (index < 0 || target < 0 || target >= ordered.length) return current;
      [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
      return ordered.map((item, i) => ({ ...item, sequence: i + 1 }));
    });
  }

  async function save(
    status: CorrectiveProposal["status"],
    ncStatus: "em-proposta" | "proposta-enviada" | null,
    message: string,
  ) {
    if (!items.length) {
      setError("Selecione ao menos uma não conformidade.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body = { ...draft, status, ncStatus };
      if (existing) {
        await api(`/api/proposals/${existing.id}`, { method: "PATCH", body });
      } else {
        await api("/api/proposals", { method: "POST", body });
      }
      await onSaved(message);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  const clientKinds = [...new Set(units.map((u) => u.client))];

  return (
    <div
      className="fixed inset-0 z-40 grid items-end justify-items-center bg-[rgba(16,21,27,0.58)] min-[720px]:place-items-center min-[720px]:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Guia de proposta corretiva"
    >
      <div className="max-h-[94dvh] w-full max-w-[860px] overflow-y-auto rounded-t-[18px] bg-surface p-5 max-[640px]:px-3.5 min-[720px]:rounded-[18px]">
        <div className="mb-1.5 flex items-start gap-3">
          <h2 className="m-0 min-w-0 flex-1 text-[1.2rem] font-bold text-ink">
            Guia de proposta corretiva
          </h2>
          <button className="btn btn-small" type="button" onClick={onClose}>
            Fechar
          </button>
        </div>
        <p className="m-0 mb-4 text-[0.9rem] text-muted">
          Gerado das NCs abertas, restritivas primeiro. Ajuste escopo,
          materiais e sequência; precificação fica em branco para preencher
          na proposta comercial.
        </p>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
          <label className="field">
            <span>Abrangência</span>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as "unidade" | "cliente")}
            >
              <option value="unidade">Uma unidade</option>
              <option value="cliente">Cliente inteiro</option>
            </select>
          </label>
          {scope === "unidade" ? (
            <label className="field">
              <span>Unidade</span>
              <select value={unitId} onChange={(e) => setUnitId(Number(e.target.value))}>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} · {clientLabel(u)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="field">
              <span>Cliente</span>
              <select
                value={client}
                onChange={(e) => setClient(e.target.value as ClientKind)}
              >
                {clientKinds.map((kind) => (
                  <option key={kind} value={kind}>
                    {clientKindLabel(kind)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <label className="field">
          <span>Título da proposta</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </label>

        <h3 className="mt-2 mb-2 text-[1rem] font-bold text-ink">
          Não conformidades abertas ({items.length} selecionada{items.length === 1 ? "" : "s"})
        </h3>
        {candidates.length === 0 ? (
          <p className="m-0 mb-4 text-[0.92rem] text-muted">
            Nenhuma NC aberta neste escopo.
          </p>
        ) : (
          <ul className="m-0 mb-4 grid list-none gap-2 p-0">
            {candidates.map((nc) => {
              const item = items.find((i) => i.ncId === nc.id);
              const itemUnit = unitById.get(nc.unitId);
              return (
                <li key={nc.id} className="rounded-[10px] border border-line px-3 py-2.5">
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      className="h-5 w-5 flex-none accent-[#c8102e]"
                      checked={selectedIds.has(nc.id)}
                      onChange={(e) => toggleNc(nc, e.target.checked)}
                    />
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <strong>
                        {nc.code} — {nc.title}
                      </strong>
                      <span className="block text-[0.84rem] text-muted">
                        {scope === "cliente" && itemUnit ? `${itemUnit.name} · ` : ""}
                        {NC_SYSTEM_LABEL[nc.system]} · identificada em{" "}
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
                  {item && (
                    <div className="mt-2 grid gap-2 border-t border-line pt-3">
                      <label className="field mb-0">
                        <span>Escopo corretivo (o quê / como)</span>
                        <textarea
                          rows={2}
                          value={item.scope}
                          onChange={(e) => patchItem(nc.id, { scope: e.target.value })}
                        />
                      </label>
                      <label className="field mb-0">
                        <span>Materiais / compra</span>
                        <input
                          value={item.materials ?? ""}
                          onChange={(e) =>
                            patchItem(nc.id, { materials: e.target.value || null })
                          }
                        />
                      </label>
                      <div className="grid grid-cols-3 gap-3 max-[720px]:grid-cols-1">
                        <label className="field mb-0">
                          <span>Mão de obra (R$)</span>
                          <input
                            value={item.laborPrice ?? ""}
                            onChange={(e) =>
                              patchItem(nc.id, { laborPrice: e.target.value || null })
                            }
                            placeholder="a preencher"
                          />
                        </label>
                        <label className="field mb-0">
                          <span>Materiais (R$)</span>
                          <input
                            value={item.materialsPrice ?? ""}
                            onChange={(e) =>
                              patchItem(nc.id, { materialsPrice: e.target.value || null })
                            }
                            placeholder="a preencher"
                          />
                        </label>
                        <label className="field mb-0">
                          <span>Prazo do item</span>
                          <input
                            value={item.deadline ?? ""}
                            onChange={(e) =>
                              patchItem(nc.id, { deadline: e.target.value || null })
                            }
                            placeholder="a preencher"
                          />
                        </label>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-[0.9rem]">
                          <input
                            type="checkbox"
                            className="h-5 w-5 accent-[#c8102e]"
                            checked={item.shutdownRequired}
                            onChange={(e) =>
                              patchItem(nc.id, { shutdownRequired: e.target.checked })
                            }
                          />
                          Exige desligamento
                        </label>
                        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-[0.9rem]">
                          <input
                            type="checkbox"
                            className="h-5 w-5 accent-[#c8102e]"
                            checked={item.retestRequired}
                            onChange={(e) =>
                              patchItem(nc.id, { retestRequired: e.target.checked })
                            }
                          />
                          Exige reteste
                        </label>
                        <span className="flex-1" />
                        <button
                          type="button"
                          className="btn btn-small"
                          onClick={() => moveItem(nc.id, -1)}
                          aria-label={`Subir ${nc.code} na sequência`}
                        >
                          ↑ Sequência
                        </button>
                        <button
                          type="button"
                          className="btn btn-small"
                          onClick={() => moveItem(nc.id, 1)}
                          aria-label={`Descer ${nc.code} na sequência`}
                        >
                          ↓
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <div className="grid grid-cols-3 gap-3 max-[720px]:grid-cols-1">
          <label className="field">
            <span>Mão de obra total</span>
            <input value={laborPrice} onChange={(e) => setLaborPrice(e.target.value)} placeholder="a preencher" />
          </label>
          <label className="field">
            <span>Materiais total</span>
            <input
              value={materialsPrice}
              onChange={(e) => setMaterialsPrice(e.target.value)}
              placeholder="a preencher"
            />
          </label>
          <label className="field">
            <span>Prazo de execução</span>
            <input value={deadline} onChange={(e) => setDeadline(e.target.value)} placeholder="a preencher" />
          </label>
        </div>
        <label className="field">
          <span>Observações</span>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            className="btn"
            type="button"
            disabled={busy}
            onClick={() =>
              save(
                existing?.status === "enviada" ? "enviada" : "rascunho",
                "em-proposta",
                "Guia de proposta salvo; NCs marcadas como em proposta.",
              )
            }
          >
            Salvar guia (NCs em proposta)
          </button>
          <button
            className="btn btn-primary"
            type="button"
            disabled={busy}
            onClick={() =>
              save("enviada", "proposta-enviada", "Proposta marcada como enviada.")
            }
          >
            Marcar proposta enviada
          </button>
          <button className="btn" type="button" onClick={() => setPrinting(true)}>
            Imprimir / PDF (A4)
          </button>
          <button className="btn" type="button" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
        </div>
      </div>
      {printing &&
        createPortal(
          <PrintProposal
            proposal={draft}
            unit={scope === "unidade" ? unit : null}
            clientLabel={
              scope === "cliente"
                ? clientKindLabel(client)
                : unit
                  ? clientLabel(unit)
                  : ""
            }
            ncById={ncById}
            unitById={unitById}
            generatedDate={todayIso()}
          />,
          document.body,
        )}
    </div>
  );
}
