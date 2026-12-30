"use client";

import { useId } from "react";
import {
  NORMAS_SUGESTOES,
  NORMAS_SUGESTOES_POR_SISTEMA,
} from "@/lib/normas";

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** "linha": campo de uma linha (NC, separador "; "). "linhas": textarea (relatório, uma por linha). */
  mode: "linha" | "linhas";
  rows?: number;
  placeholder?: string;
  /** Sistema da NC/relatório: sugestões do mapa serviço → normas vêm primeiro. */
  system?: "bombas" | "alarme" | "portas";
}

/**
 * Campo "normas" com sugestões do catálogo CBMMG (chips + datalist),
 * mantendo edição livre — dados existentes não são alterados.
 * Ao escolher uma IT, o texto inserido já traz edição/portaria e
 * pede o item; o RT confirma a aplicabilidade. ITs revogadas
 * (19/20/22/36) nunca são sugeridas.
 */
export function NormasField({
  label,
  value,
  onChange,
  mode,
  rows = 3,
  placeholder,
  system,
}: Props) {
  const listId = useId();
  const sugestoes = system
    ? [
        ...NORMAS_SUGESTOES_POR_SISTEMA[system],
        ...NORMAS_SUGESTOES.filter(
          (geral) =>
            !NORMAS_SUGESTOES_POR_SISTEMA[system].some(
              (s) => s.rotulo === geral.rotulo,
            ),
        ),
      ]
    : NORMAS_SUGESTOES;

  function append(texto: string) {
    const current = value.trimEnd();
    if (!current) {
      onChange(texto);
      return;
    }
    if (mode === "linhas") {
      onChange(`${current}\n${texto}`);
    } else {
      onChange(`${current.replace(/;\s*$/, "")}; ${texto}`);
    }
  }

  return (
    <div className="field">
      <span>{label}</span>
      {mode === "linhas" ? (
        <textarea
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
        />
      ) : (
        <>
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder ?? "Ex.: IT 17 CBMMG — item: …; ABNT NBR 13714"}
            list={listId}
          />
          <datalist id={listId}>
            {sugestoes.map((sugestao) => (
              <option key={sugestao.rotulo} value={sugestao.texto}>
                {sugestao.rotulo}
              </option>
            ))}
          </datalist>
        </>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Sugestões de normas">
        {sugestoes.map((sugestao) => (
          <button
            key={sugestao.rotulo}
            type="button"
            className="min-h-[36px] cursor-pointer rounded-full border border-line bg-neutral-bg px-2.5 py-1 text-[0.8rem] font-semibold text-ink transition-colors hover:border-alarm hover:text-alarm"
            onClick={() => append(sugestao.texto)}
            title={`Adicionar: ${sugestao.texto}`}
          >
            + {sugestao.rotulo}
          </button>
        ))}
      </div>
      <span className="mt-1.5 block text-[0.82rem] font-normal leading-relaxed text-muted">
        Sugestões da base de normas CBMMG; edição livre. Ao
        citar uma IT, registre item, edição e portaria. ITs 19, 20, 22
        e 36 são revogadas — nunca como regra vigente. O RT confirma a
        aplicabilidade antes de laudo/POP/proposta.
      </span>
    </div>
  );
}
