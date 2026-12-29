import type { NcClassification, NcSystem } from "./types";

/**
 * Não conformidades de exemplo (dados fictícios) para demonstrar o
 * rastreio, o relatório e o guia de proposta. Na versão de uso
 * real, estes registros são substituídos pelas NCs verdadeiras.
 */
export interface SeedNonconformity {
  unitName: string;
  codeNumber: number;
  system: NcSystem;
  classification: NcClassification;
  title: string;
  description: string;
  impact: string;
  norms: string;
  recommendation: string;
  materials: string | null;
  location: string;
  owner: string;
  identifiedDate: string;
  recurring: boolean;
  source: string;
  shutdownRequired: boolean;
  retestRequired: boolean;
}

const SOURCE = "Relatório técnico de exemplo — casa de bombas";
const IDENTIFIED = "2026-12-17";
const OWNER = "Equipe técnica";

export const SEED_NONCONFORMITIES: SeedNonconformity[] = [
  {
    unitName: "Unidade Centro",
    codeNumber: 1,
    system: "bombas",
    classification: "restritiva",
    title: "Falta de sinalização visual (exemplo)",
    description:
      "Situação mantida em relação à vistoria anterior. Inexistência de sinalização fotoluminescente de rota de fuga e de identificação operacional das válvulas e da motobomba.",
    impact:
      "Compromete o manuseio do sistema em emergência e o atendimento às normas de sinalização de emergência.",
    norms: "ABNT NBR 13434; ABNT NBR 13714",
    recommendation:
      "Fornecimento e instalação de sinalização fotoluminescente e identificação operacional das válvulas (N.A./N.F.).",
    materials: "Placas fotoluminescentes normatizadas; etiquetas de identificação",
    location: "Casa de Bombas de Incêndio",
    owner: OWNER,
    identifiedDate: IDENTIFIED,
    recurring: true,
    source: SOURCE,
    shutdownRequired: false,
    retestRequired: false,
  },
  {
    unitName: "Unidade Centro",
    codeNumber: 2,
    system: "bombas",
    classification: "restritiva",
    title: "Ausência de contato de selo no quadro de comando (exemplo)",
    description:
      "No teste em modo automático, a motobomba principal foi acionada pelo pressostato, porém desligou e não se manteve em funcionamento.",
    impact:
      "A bomba não sustenta a pressurização da rede durante o combate, operando de forma intermitente.",
    norms: "ABNT NBR 13714",
    recommendation:
      "Instalação de contato de selo: interligar contato auxiliar NA da contatora em paralelo ao comando de partida, com desligamento somente manual. Validar em teste automático.",
    materials: null,
    location: "Painel",
    owner: OWNER,
    identifiedDate: IDENTIFIED,
    recurring: false,
    source: SOURCE,
    shutdownRequired: true,
    retestRequired: true,
  },
  {
    unitName: "Unidade Centro",
    codeNumber: 3,
    system: "bombas",
    classification: "nao-restritiva",
    title: "Registro de recalque sem tampão (exemplo)",
    description: "Inexistência de tampão de proteção no bocal do registro de recalque.",
    impact:
      "Risco de obstrução do fluxo hidráulico pela entrada de materiais estranhos na rede.",
    norms: "ABNT NBR 13714",
    recommendation: "Adequação do recalque: instalação do tampão de proteção.",
    materials: "01 tampão Storz 2 ½\" em latão com corrente",
    location: "Recalque",
    owner: OWNER,
    identifiedDate: IDENTIFIED,
    recurring: false,
    source: SOURCE,
    shutdownRequired: false,
    retestRequired: false,
  },
];

/** Marcador do backfill da carga inicial de exemplo (uma única vez). */
export const NC_SEED_MARKER = "nc_exemplo_v1";
