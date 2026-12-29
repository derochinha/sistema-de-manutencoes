"use client";

import { COMPANY } from "@/lib/company";
import { compareNcPriority, NC_CLASSIFICATION_LABEL, NC_SYSTEM_LABEL } from "@/lib/nc";
import { formatDate, fullAddress } from "@/lib/routes";
import type { Nonconformity, TechnicalReport, Unit } from "@/lib/types";
import { BrandMark } from "./BrandMark";

export type ReportDraft = Omit<
  TechnicalReport,
  "id" | "sentAt" | "createdAt" | "updatedAt" | "createdByName"
>;

function Paragraphs({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  if (!blocks.length) return <p>—</p>;
  return (
    <>
      {blocks.map((block, index) => (
        <p key={index}>
          {block.split("\n").map((line, lineIndex) => (
            <span key={lineIndex}>
              {lineIndex > 0 && <br />}
              {line}
            </span>
          ))}
        </p>
      ))}
    </>
  );
}

function Bullets({ text }: { text: string }) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return <p>—</p>;
  return (
    <ul>
      {lines.map((line, index) => (
        <li key={index}>{line.replace(/^[-•]\s*/, "")}</li>
      ))}
    </ul>
  );
}

/**
 * Folha A4 do relatório técnico, seguindo a estrutura do modelo:
 * capa/cabeçalho cliente × empresa, sumário, 1 Introdução,
 * 2 Objetivo, 3 Normas, 4 Procedimentos, 5 Diagnóstico (5.1 NCs,
 * 5.2 5W2H), 6 Considerações, 7 Conclusão, 8 Certificações.
 */
export function PrintReport({
  unit,
  report,
  ncs,
}: {
  unit: Unit;
  report: ReportDraft;
  ncs: Nonconformity[];
}) {
  const ordered = [...ncs].sort(compareNcPriority);
  const systemLabel = NC_SYSTEM_LABEL[report.system];
  return (
    <div className="print-report doc doc-sheet" aria-hidden="true">
      <div className="doc-head">
        <div>
          <h1>RELATÓRIO TÉCNICO</h1>
          <p style={{ margin: "2px 0 0", color: "#444" }}>
            {systemLabel} · {unit.name}
          </p>
        </div>
        <div className="doc-company">
          <strong>{COMPANY.name}</strong>
          <br />
          {COMPANY.address}
          <br />
          {COMPANY.phone}
        </div>
      </div>

      <h2>CLIENTE</h2>
      <table className="doc-kv">
        <tbody>
          <tr>
            <th>Razão social</th>
            <td>{unit.legalName ?? "—"}</td>
          </tr>
          <tr>
            <th>Local</th>
            <td>{unit.name}</td>
          </tr>
          <tr>
            <th>CNPJ</th>
            <td>{unit.cnpj ?? "—"}</td>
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
        </tbody>
      </table>

      <h2>EMPRESA RESPONSÁVEL</h2>
      <table className="doc-kv">
        <tbody>
          <tr>
            <th>Razão social</th>
            <td>{COMPANY.legalName}</td>
          </tr>
          <tr>
            <th>CNPJ</th>
            <td>{COMPANY.cnpj}</td>
          </tr>
          <tr>
            <th>Data do relatório</th>
            <td>{formatDate(report.reportDate)}</td>
          </tr>
          <tr>
            <th>Responsável pela elaboração</th>
            <td>{report.authorName ?? "—"}</td>
          </tr>
          <tr>
            <th>Assinatura / Telefone</th>
            <td>{COMPANY.phone}</td>
          </tr>
        </tbody>
      </table>

      <h2>SUMÁRIO</h2>
      <div className="doc-summary">
        <p style={{ marginTop: 0 }}>
          <strong>
            {COMPANY.name.toUpperCase()} – (CNPJ: {COMPANY.cnpj})
          </strong>
          <br />
          {COMPANY.address.toUpperCase()}
        </p>
        <ol>
          <li>INTRODUÇÃO</li>
          <li>OBJETIVO</li>
          <li>NORMAS DE REFERÊNCIA</li>
          <li>PROCEDIMENTOS EXECUTADOS</li>
          <li>DIAGNÓSTICO E RECOMENDAÇÕES</li>
          <li>CONSIDERAÇÕES</li>
          <li>CONCLUSÃO</li>
          <li>CERTIFICAÇÕES</li>
        </ol>
      </div>

      <h2>1. INTRODUÇÃO</h2>
      <Paragraphs text={report.introduction} />

      <h2>2. OBJETIVO</h2>
      <Paragraphs text={report.objective} />

      <h2>3. NORMAS DE REFERÊNCIA</h2>
      <Bullets text={report.norms} />

      <h2>4. PROCEDIMENTOS EXECUTADOS</h2>
      <Paragraphs text={report.procedures} />

      <h2>5. DIAGNÓSTICO E RECOMENDAÇÕES</h2>
      <p>
        As não conformidades abaixo foram classificadas quanto ao impacto na
        disponibilidade do sistema de {systemLabel.toLowerCase()}. Itens que
        impedem o funcionamento, comprometem instrumentação/automação ou
        inviabilizam testes de aceitação foram considerados críticos e
        demandam correção imediata.
      </p>

      <h3>5.1. Não Conformidades (NC)</h3>
      {ordered.length === 0 ? (
        <p>Nenhuma não conformidade registrada para este sistema na vistoria.</p>
      ) : (
        ordered.map((nc) => (
          <div
            key={nc.id}
            className={`doc-nc ${nc.classification === "nao-restritiva" ? "nao-restritiva" : ""}`}
          >
            <h3>
              {nc.code}: {nc.title} – {NC_CLASSIFICATION_LABEL[nc.classification]}
            </h3>
            <p>
              <strong>Descrição:</strong>{" "}
              {nc.recurring && !/mantida em relação/i.test(nc.description)
                ? "Situação mantida em relação à vistoria anterior. "
                : ""}
              {nc.description}
            </p>
            {nc.impact && (
              <p>
                <strong>Impacto:</strong> {nc.impact}
              </p>
            )}
            {nc.norms && (
              <p>
                <strong>Normas de referência:</strong> {nc.norms}
              </p>
            )}
          </div>
        ))
      )}

      <h3>5.2 Planejamento Estratégico (5W2H)</h3>
      {ordered.length === 0 ? (
        <p>Sem ações corretivas planejadas.</p>
      ) : (
        <table className="doc-table">
          <thead>
            <tr>
              <th>O quê?</th>
              <th>Por quê?</th>
              <th>Onde?</th>
              <th>Quem?</th>
              <th>Como?</th>
            </tr>
          </thead>
          <tbody>
            {ordered.map((nc) => (
              <tr key={nc.id}>
                <td>
                  <strong>{nc.code}</strong> — {nc.title}
                </td>
                <td>{nc.impact ?? nc.norms ?? "—"}</td>
                <td>{nc.location ?? "—"}</td>
                <td>{nc.owner ?? COMPANY.name}</td>
                <td>
                  {nc.recommendation ?? "—"}
                  {nc.materials && (
                    <>
                      <br />
                      <strong>Necessidade de Compra:</strong> {nc.materials}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2>6. CONSIDERAÇÕES</h2>
      <Paragraphs text={report.considerations} />

      <h2>7. CONCLUSÃO</h2>
      {report.classification && (
        <p>
          <strong>Classificação:</strong> O sistema é classificado em{" "}
          <strong>{report.classification}.</strong>
        </p>
      )}
      <Paragraphs text={report.conclusion} />

      <h2>8. CERTIFICAÇÕES</h2>
      <Paragraphs text={report.certifications} />

      <div className="doc-sign">
        <div className="doc-sign-box">
          {report.authorName ?? "Responsável pela elaboração"}
          <br />
          {COMPANY.legalName}
        </div>
        <div className="doc-sign-box">
          Data: {formatDate(report.reportDate)}
          <br />
          Telefone: {COMPANY.phone}
        </div>
      </div>

      <div className="doc-foot">
        <p>
          <BrandMark size={14} /> {COMPANY.name} · {COMPANY.address} · Relatório
          de {systemLabel.toLowerCase()} — {unit.name} ·{" "}
          {formatDate(report.reportDate)}
        </p>
      </div>
    </div>
  );
}
