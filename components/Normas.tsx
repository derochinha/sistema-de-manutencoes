"use client";

import { useMemo, useState } from "react";
import {
  INSTRUCOES_TECNICAS,
  LEI_E_DECRETO,
  MAPA_SERVICO_NORMAS,
  NBR_NFPA_REFERENCIA,
  NORMAS_FONTE_OFICIAL,
  NORMAS_REGRAS,
  NORMAS_VERIFICADO_EM,
  NRS_REFERENCIA,
  REFERENCIAS_ADICIONAIS,
  VERIFICACAO_ONLINE,
  type NormaSituacao,
} from "@/lib/normas";

type Filtro = "relevantes" | "todas" | "revogadas";

const SITUACAO_LABEL: Record<NormaSituacao, string> = {
  vigente: "Vigente",
  "vigente-com-ressalva": "Vigente com ressalva",
  revogada: "Revogada",
};

const SITUACAO_BADGE: Record<NormaSituacao, string> = {
  vigente: "badge-ok",
  "vigente-com-ressalva": "badge-warn",
  revogada: "badge-danger",
};

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Tela "Normas de referência": catálogo CBMMG/MG (só metadados —
 * número, assunto, edição, portaria, situação), lei/decreto e
 * NBR/NFPA por tema como referência bibliográfica. Nenhum texto ou
 * valor normativo; a fonte oficial é a página do CBMMG.
 */
export function Normas() {
  const [filtro, setFiltro] = useState<Filtro>("relevantes");
  const [search, setSearch] = useState("");

  const visible = useMemo(() => {
    const term = normalize(search.trim());
    return INSTRUCOES_TECNICAS.filter((it) => {
      if (filtro === "relevantes" && !it.relevante) return false;
      if (filtro === "revogadas" && it.situacao !== "revogada") return false;
      if (!term) return true;
      const haystack = normalize(
        `it ${it.numero} ${it.assunto} ${it.edicao} ${it.portaria} ${it.nota}`,
      );
      return haystack.includes(term);
    });
  }, [filtro, search]);

  const relevantes = INSTRUCOES_TECNICAS.filter((it) => it.relevante).length;
  const revogadas = INSTRUCOES_TECNICAS.filter(
    (it) => it.situacao === "revogada",
  ).length;

  return (
    <>
      <div className="mb-5">
        <h1 className="m-0 text-[clamp(1.4rem,4vw,1.7rem)] leading-tight font-bold tracking-tight text-ink">
          Normas de referência
        </h1>
        <p className="m-0 mt-1 text-[0.95rem] text-muted">
          Instruções Técnicas do CBMMG (MG), Lei 14.130/2001 e
          NBR/NFPA por tema — só metadados, sem texto normativo.
          Verificado em {NORMAS_VERIFICADO_EM} na fonte oficial:{" "}
          <a
            className="font-semibold text-alarm hover:underline"
            href={NORMAS_FONTE_OFICIAL}
            target="_blank"
            rel="noreferrer"
          >
            bombeiros.mg.gov.br/normastecnicas ↗
          </a>
        </p>
      </div>

      <section className="card" aria-label="Regras de uso das normas">
        <h2 className="m-0 mb-2 text-[1.05rem] font-bold text-ink">
          Regras que valem no sistema
        </h2>
        <ul className="m-0 grid list-none gap-1.5 p-0 text-[0.94rem] leading-relaxed">
          {NORMAS_REGRAS.map((regra) => (
            <li key={regra} className="flex gap-2">
              <span className="text-alarm" aria-hidden="true">
                ▸
              </span>
              <span>{regra}</span>
            </li>
          ))}
        </ul>
        <p className="m-0 mt-3 border-t border-line pt-3 text-[0.9rem] leading-relaxed text-muted">
          Atenções: <strong>IT 13</strong> (arquivo de 2005 + Portaria
          71/2023, que adota a NBR 10898 2ª ed./2013 — levantamento cita
          10898/2023, conferir); <strong>NBR 13714</strong> com edição
          divergente (POPs citam 2018, catálogo mostra 2000 — não citar
          edição sem confirmar); <strong>Lei 14.130/2001</strong> com
          arquivo local até 2016. Detalhes em{" "}
          <code>docs/NORMAS.md</code>.
        </p>
      </section>

      <div className="mb-4 flex flex-wrap items-end gap-x-4 gap-y-3">
        <div className="tabs" role="tablist" aria-label="Filtrar ITs">
          {(
            [
              ["relevantes", `Relevantes (${relevantes})`],
              ["todas", `Todas (${INSTRUCOES_TECNICAS.length})`],
              ["revogadas", `Revogadas (${revogadas})`],
            ] as [Filtro, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filtro === value}
              className={filtro === value ? "active" : ""}
              onClick={() => setFiltro(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="min-w-0 flex-[1_1_220px]">
          <span className="sr-only">Buscar IT por número, assunto ou portaria</span>
          <input
            className="min-h-[46px] w-full rounded-lg border border-line bg-white px-3 py-[11px] text-base text-ink placeholder:text-muted focus:border-alarm focus:outline-2 focus:outline-offset-1 focus:outline-alarm/40"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar: IT 17, alarme, Portaria 70…"
          />
        </label>
      </div>

      {visible.length === 0 ? (
        <div className="card text-center text-muted">
          Nenhuma IT encontrada com esse filtro/busca.
        </div>
      ) : (
        <section
          className="mb-5 grid grid-cols-1 items-start gap-4 min-[900px]:grid-cols-2"
          aria-label="Instruções Técnicas do CBMMG"
        >
          {visible.map((it) => (
            <article
              key={it.numero}
              className="rounded-card border border-line bg-surface p-4 shadow-card"
            >
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                <h3 className="m-0 text-[1rem] font-bold text-ink">
                  IT {it.numero}
                  {it.assunto !== "—" && (
                    <span className="font-semibold"> — {it.assunto}</span>
                  )}
                </h3>
                <span className={`badge ${SITUACAO_BADGE[it.situacao]}`}>
                  {SITUACAO_LABEL[it.situacao]}
                </span>
                {it.relevante && (
                  <span className="badge badge-neutral">dia a dia</span>
                )}
              </div>
              {(it.edicao || it.portaria) && (
                <p className="m-0 mt-1.5 text-[0.9rem] text-muted">
                  {[it.edicao, it.portaria].filter(Boolean).join(" · ")}
                </p>
              )}
              {it.nota && (
                <p className="m-0 mt-1.5 text-[0.9rem] leading-relaxed [overflow-wrap:anywhere]">
                  {it.nota}
                </p>
              )}
              <p className="m-0 mt-2 text-[0.86rem]">
                <a
                  className="font-semibold text-alarm hover:underline"
                  href={NORMAS_FONTE_OFICIAL}
                  target="_blank"
                  rel="noreferrer"
                >
                  Fonte oficial CBMMG ↗
                </a>
              </p>
            </article>
          ))}
        </section>
      )}

      <section className="card" aria-label="Lei e decreto">
        <h2 className="m-0 mb-1 text-[1.05rem] font-bold text-ink">
          Lei e decreto
        </h2>
        <ul className="m-0 list-none p-0">
          {LEI_E_DECRETO.map((item) => (
            <li key={item.nome} className="border-t border-line py-3">
              <span className="font-semibold text-ink">{item.nome}</span>
              <span className="block text-[0.9rem] leading-relaxed text-muted [overflow-wrap:anywhere]">
                {item.nota}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card" aria-label="NBR e NFPA por tema">
        <h2 className="m-0 mb-1 text-[1.05rem] font-bold text-ink">
          NBR/NFPA por tema — só referência
        </h2>
        <p className="m-0 mb-2 text-[0.92rem] leading-relaxed text-muted">
          Textos pagos, não incluídos: quem precisar do conteúdo compra
          a norma. Nunca preencher valores de NBR/NFPA de memória.
          Edições conforme levantamento de 17/12/2026, a confirmar pelo
          responsável técnico — em especial a NBR 13714 (divergência
          2000 × 2018 não resolvida) e a NBR 10898 (2013 × 2023).
        </p>
        <ul className="m-0 list-none p-0">
          {NBR_NFPA_REFERENCIA.map((item) => (
            <li
              key={item.tema}
              className="flex flex-wrap gap-x-3 gap-y-0.5 border-t border-line py-2.5 text-[0.94rem]"
            >
              <span className="min-w-0 flex-[1_1_200px] font-semibold text-ink">
                {item.tema}
              </span>
              <span className="min-w-0 flex-[2_1_280px] text-muted [overflow-wrap:anywhere]">
                {item.normas}
              </span>
            </li>
          ))}
        </ul>
        <p className="m-0 mt-3 border-t border-line pt-3 text-[0.9rem] leading-relaxed text-muted">
          {NRS_REFERENCIA}
        </p>
        <h3 className="m-0 mt-4 mb-1 text-[0.98rem] font-bold text-ink">
          Referências encontradas nos POPs e no relatório modelo
        </h3>
        <ul className="m-0 list-none p-0">
          {REFERENCIAS_ADICIONAIS.map((item) => (
            <li
              key={item.tema}
              className="flex flex-wrap gap-x-3 gap-y-0.5 border-t border-line py-2.5 text-[0.94rem]"
            >
              <span className="min-w-0 flex-[1_1_200px] font-semibold text-ink">
                {item.tema}
              </span>
              <span className="min-w-0 flex-[2_1_280px] text-muted [overflow-wrap:anywhere]">
                {item.normas}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card" aria-label="Mapa serviço para normas">
        <h2 className="m-0 mb-1 text-[1.05rem] font-bold text-ink">
          Mapa serviço → normas
        </h2>
        <p className="m-0 mb-2 text-[0.92rem] leading-relaxed text-muted">
          A partir dos POPs ENG 01–06 e do catálogo. Itens marcados
          como sugeridos são inferência de escopo; a aplicabilidade é
          confirmação do responsável técnico. As sugestões do campo
          "normas" das NCs e do relatório seguem este mapa por sistema.
        </p>
        <ul className="m-0 list-none p-0">
          {MAPA_SERVICO_NORMAS.map((item) => (
            <li
              key={item.servico}
              className="flex flex-wrap gap-x-3 gap-y-0.5 border-t border-line py-2.5 text-[0.94rem]"
            >
              <span className="min-w-0 flex-[1_1_220px] font-semibold text-ink">
                {item.servico}
              </span>
              <span className="min-w-0 flex-[2_1_280px] text-muted [overflow-wrap:anywhere]">
                {item.normas}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card" aria-label="Verificação de atualidade">
        <h2 className="m-0 mb-1 text-[1.05rem] font-bold text-ink">
          Verificação de atualidade — {NORMAS_VERIFICADO_EM}
        </h2>
        <p className="m-0 mb-2 text-[0.92rem] leading-relaxed text-muted">
          Fontes: página oficial do CBMMG, ALMG e metadados públicos de
          catálogo ABNT via fontes secundárias recentes — sem texto nem
          valores normativos.
        </p>
        <ul className="m-0 grid list-none gap-1.5 p-0 text-[0.94rem] leading-relaxed">
          {VERIFICACAO_ONLINE.achados.map((achado) => (
            <li key={achado} className="flex gap-2">
              <span className="text-alarm" aria-hidden="true">
                ▸
              </span>
              <span>{achado}</span>
            </li>
          ))}
        </ul>
        <p className="m-0 mt-3 border-t border-line pt-3 text-[0.9rem] leading-relaxed text-muted">
          <strong>Rito de atualização:</strong> {VERIFICACAO_ONLINE.rito}{" "}
          NBR/NFPA: conferir só metadados de catálogo, na mesma
          cadência.
        </p>
      </section>
    </>
  );
}
