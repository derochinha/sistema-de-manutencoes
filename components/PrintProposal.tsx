"use client";

import { COMPANY } from "@/lib/company";
import {
  NC_CLASSIFICATION_LABEL,
  NC_STATUS_LABEL,
  NC_SYSTEM_LABEL,
} from "@/lib/nc";
import { formatDate, fullAddress } from "@/lib/routes";
import type {
  CorrectiveProposal,
  Nonconformity,
  Unit,
} from "@/lib/types";
import { BrandMark } from "./BrandMark";

export type ProposalDraft = Omit<
  CorrectiveProposal,
  "id" | "createdAt" | "updatedAt" | "createdByName"
>;

/**
 * Folha A4 do mapa/guia para confecção da proposta de manutenção
 * corretiva: escopo item a item por prioridade (restritivas
 * primeiro), materiais consolidados, sequência sugerida, itens com
 * desligamento/reteste e campos de precificação em branco/editáveis.
 */
export function PrintProposal({
  proposal,
  unit,
  clientLabel,
  ncById,
  unitById,
  generatedDate,
}: {
  proposal: ProposalDraft;
  unit: Unit | null;
  clientLabel: string;
  ncById: Map<number, Nonconformity>;
  unitById: Map<number, Unit>;
  generatedDate: string;
}) {
  const items = [...proposal.items].sort((a, b) => a.sequence - b.sequence);
  const materials = items
    .map((item) => {
      const nc = ncById.get(item.ncId);
      return item.materials && nc
        ? { nc, materials: item.materials }
        : null;
    })
    .filter((entry): entry is { nc: Nonconformity; materials: string } => entry !== null);
  const shutdown = items.filter((item) => item.shutdownRequired);
  const retest = items.filter((item) => item.retestRequired);

  return (
    <div className="print-proposal doc doc-sheet" aria-hidden="true">
      <div className="doc-head">
        <div>
          <h1 style={{ fontSize: "16pt" }}>GUIA DE PROPOSTA CORRETIVA</h1>
          <p style={{ margin: "2px 0 0", color: "#444" }}>{proposal.title}</p>
        </div>
        <div className="doc-company">
          <strong>{COMPANY.name}</strong>
          <br />
          {COMPANY.address}
          <br />
          {COMPANY.phone}
        </div>
      </div>

      <table className="doc-kv">
        <tbody>
          <tr>
            <th>Cliente</th>
            <td>{unit?.legalName ?? clientLabel}</td>
          </tr>
          {unit && (
            <>
              <tr>
                <th>Unidade</th>
                <td>
                  {unit.name}
                  {unit.cnpj ? ` · CNPJ ${unit.cnpj}` : ""}
                </td>
              </tr>
              <tr>
                <th>Endereço</th>
                <td>{fullAddress(unit)}</td>
              </tr>
              <tr>
                <th>Responsável cliente</th>
                <td>
                  {[unit.contactName, unit.contactPhone].filter(Boolean).join(" · ") || "—"}
                </td>
              </tr>
            </>
          )}
          <tr>
            <th>Empresa responsável</th>
            <td>
              {COMPANY.legalName} · CNPJ {COMPANY.cnpj}
            </td>
          </tr>
          <tr>
            <th>Data do guia</th>
            <td>{formatDate(generatedDate)}</td>
          </tr>
          <tr>
            <th>Itens</th>
            <td>
              {items.length} não conformidade{items.length === 1 ? "" : "s"} (
              {items.filter((i) => ncById.get(i.ncId)?.classification === "restritiva").length}{" "}
              restritiva
              {items.filter((i) => ncById.get(i.ncId)?.classification === "restritiva").length === 1
                ? ""
                : "s"}
              )
            </td>
          </tr>
        </tbody>
      </table>

      <h2>1. ESCOPO CORRETIVO (por prioridade)</h2>
      <p>
        Restritivas primeiro. A sequência abaixo é a ordem sugerida de
        execução; itens com desligamento devem ser agrupados na mesma janela
        combinada com o cliente, e itens com reteste só fecham após o teste
        funcional registrado.
      </p>
      <table className="doc-table">
        <thead>
          <tr>
            <th>Seq.</th>
            <th>NC</th>
            <th>Escopo (o quê / como)</th>
            <th>Materiais</th>
            <th>Precificação</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const nc = ncById.get(item.ncId);
            if (!nc) return null;
            const itemUnit = unitById.get(nc.unitId);
            return (
              <tr key={item.ncId}>
                <td>{item.sequence}</td>
                <td>
                  <strong>{nc.code}</strong> — {nc.title}
                  <br />
                  <span className={nc.classification === "restritiva" ? "doc-priority" : undefined}>
                    {NC_CLASSIFICATION_LABEL[nc.classification]}
                  </span>{" "}
                  · {NC_SYSTEM_LABEL[nc.system]}
                  {!unit && itemUnit ? (
                    <>
                      <br />
                      {itemUnit.name}
                    </>
                  ) : null}
                  <br />
                  Status: {NC_STATUS_LABEL[nc.status]}
                  {nc.recurring ? " · mantida da vistoria anterior" : ""}
                  {item.shutdownRequired ? " · exige desligamento" : ""}
                  {item.retestRequired ? " · exige reteste" : ""}
                </td>
                <td>{item.scope || "—"}</td>
                <td>{item.materials ?? "—"}</td>
                <td>
                  Mão de obra: {item.laborPrice ?? "__________"}
                  <br />
                  Materiais: {item.materialsPrice ?? "__________"}
                  <br />
                  Prazo: {item.deadline ?? "__________"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <h2>2. MATERIAIS / COMPRAS CONSOLIDADOS</h2>
      {materials.length === 0 ? (
        <p>Nenhuma necessidade de compra registrada nos itens.</p>
      ) : (
        <ul>
          {materials.map(({ nc, materials: text }) => (
            <li key={nc.id}>
              <strong>{nc.code}:</strong> {text}
            </li>
          ))}
        </ul>
      )}

      <h2>3. SEQUÊNCIA SUGERIDA DE EXECUÇÃO</h2>
      <ol>
        {items.map((item) => {
          const nc = ncById.get(item.ncId);
          if (!nc) return null;
          return (
            <li key={item.ncId}>
              <strong>{nc.code}</strong> — {nc.title}
              {nc.location ? ` (${nc.location})` : ""}
              {item.shutdownRequired ? " — programar desligamento" : ""}
              {item.retestRequired ? " — reteste ao final" : ""}
            </li>
          );
        })}
      </ol>
      {shutdown.length > 0 && (
        <p>
          <strong>Desligamento necessário:</strong>{" "}
          {shutdown
            .map((item) => ncById.get(item.ncId)?.code)
            .filter(Boolean)
            .join(", ")}
          . Combinar janela com o cliente e deixar o sistema em operação
          normal ao término.
        </p>
      )}
      {retest.length > 0 && (
        <p>
          <strong>Reteste obrigatório para fechamento:</strong>{" "}
          {retest
            .map((item) => ncById.get(item.ncId)?.code)
            .filter(Boolean)
            .join(", ")}
          .
        </p>
      )}

      <h2>4. PRECIFICAÇÃO E PRAZO (preencher)</h2>
      <table className="doc-kv">
        <tbody>
          <tr>
            <th>Mão de obra</th>
            <td>{proposal.laborPrice ?? "______________________________"}</td>
          </tr>
          <tr>
            <th>Materiais</th>
            <td>{proposal.materialsPrice ?? "______________________________"}</td>
          </tr>
          <tr>
            <th>Prazo de execução</th>
            <td>{proposal.deadline ?? "______________________________"}</td>
          </tr>
          <tr>
            <th>Validade da proposta</th>
            <td>______________________________</td>
          </tr>
        </tbody>
      </table>
      {proposal.notes && (
        <>
          <h2>5. OBSERVAÇÕES</h2>
          <p>{proposal.notes}</p>
        </>
      )}

      <div className="doc-foot">
        <p>
          <BrandMark size={14} /> {COMPANY.name} · Guia gerado em{" "}
          {formatDate(generatedDate)} a partir das não conformidades
          rastreadas no Sistema de Manutenções. Valores e prazos a preencher
          na confecção da proposta comercial.
        </p>
      </div>
    </div>
  );
}
