import type {
  NcClassification,
  NcStatus,
  NcSystem,
  Nonconformity,
} from "./types";

/**
 * Não conformidades (NC), relatórios técnicos e propostas corretivas.
 * Escopo de gestão: a execução (checklist, fotos, medições) fica no
 * Produttivo; aqui entram rastreio da NC, relatório do RT e o guia
 * para a proposta de manutenção corretiva. Relatórios de casa de
 * bombas, central de alarme e portas corta-fogo são SEMPRE
 * separados.
 */

export const NC_SYSTEM_LABEL: Record<NcSystem, string> = {
  bombas: "Casa de Bombas",
  alarme: "Central de Alarme",
  portas: "Portas Corta-Fogo",
};

export const NC_CLASSIFICATION_LABEL: Record<NcClassification, string> = {
  restritiva: "RESTRITIVA",
  "nao-restritiva": "NÃO RESTRITIVA",
};

export const NC_STATUS_LABEL: Record<NcStatus, string> = {
  aberta: "Aberta",
  "em-proposta": "Em proposta",
  "proposta-enviada": "Proposta enviada",
  aprovada: "Aprovada",
  corrigida: "Corrigida",
  fechada: "Fechada (reteste ok)",
  reaberta: "Reaberta",
};

export const NC_STATUSES = Object.keys(NC_STATUS_LABEL) as NcStatus[];

/** NC ainda exige ação (não corrigida/fechada). */
export function ncIsOpen(nc: Nonconformity): boolean {
  return nc.status !== "corrigida" && nc.status !== "fechada";
}

/** Dias entre duas datas AAAA-MM-DD (b - a). */
export function daysBetween(a: string, b: string): number {
  const ms =
    new Date(`${b}T12:00:00Z`).getTime() - new Date(`${a}T12:00:00Z`).getTime();
  return Math.round(ms / 86_400_000);
}

/** Idade da NC em dias, da identificação até hoje (ou até a correção). */
export function ncAgeDays(nc: Nonconformity, todayIso: string): number {
  return Math.max(0, daysBetween(nc.identifiedDate, nc.correctedDate ?? todayIso));
}

/** Ordenação de prioridade: restritivas primeiro, depois mais antigas. */
export function compareNcPriority(a: Nonconformity, b: Nonconformity): number {
  const rank = (nc: Nonconformity) =>
    nc.classification === "restritiva" ? 0 : 1;
  return (
    rank(a) - rank(b) ||
    a.identifiedDate.localeCompare(b.identifiedDate) ||
    a.codeNumber - b.codeNumber
  );
}

/* ------------------------------------------------------------------ */
/* Textos padrão do relatório técnico (editáveis antes de gerar)       */
/* ------------------------------------------------------------------ */

export interface ReportDefaults {
  introduction: string;
  objective: string;
  norms: string;
  procedures: string;
  considerations: string;
  conclusion: string;
  classification: string;
}

/**
 * Textos padrão por sistema. Casa de bombas segue o relatório modelo de exemplo. Central de alarme usa texto equivalente,
 * genérico e editável — conferir normas aplicáveis (ex.: ABNT
 * NBR 17240 e IT 14 do CBMMG) antes de enviar, sem afirmar norma
 * que não se aplique à unidade.
 */
export function reportDefaults(system: NcSystem): ReportDefaults {
  if (system === "bombas") {
    return {
      introduction:
        "O sistema de pressurização de combate a incêndio — tecnicamente designado como conjunto motobomba de incêndio — constitui o núcleo dinâmico da infraestrutura de proteção ativa contra incêndio e pânico de uma edificação. A sua função primordial consiste em recalcar o volume de água contido nos reservatórios com os índices de pressão estática/dinâmica e vazão requeridos para o correto funcionamento dos dispositivos de combate, tais como hidrantes, mangotinhos e chuveiros automáticos (sprinklers). Em edificações multifamiliares, comerciais ou industriais de médio e grande porte, a ação da gravidade decorrente da altura do reservatório superior frequentemente mostra-se insuficiente para atingir os parâmetros mínimos estabelecidos por legislações vigentes, a exemplo da norma técnica NBR 13714 e da Instrução Técnica nº 17 (IT 17) do Corpo de Bombeiros Militar de Minas Gerais (CBMMG). Diante dessa limitação física, a implementação do sistema de pressurização torna-se compulsória.",
      objective:
        "Avaliar a conformidade da unidade em relação às normas de segurança contra incêndio e instalações elétricas, identificando falhas que possam comprometer a eficiência do sistema em uma emergência.",
      norms: [
        "Instrução Técnica nº 17 (CBMMG), 1ª ed., Portaria 70, Emenda 21: Sistemas de hidrantes e de mangotinhos para combate a incêndio.",
        "ABNT NBR 13714: Sistemas de hidrantes e de mangotinhos para combate a incêndio (referência — confirmar a edição aplicável; divergência registrada em docs/NORMAS.md).",
        "ABNT NBR 5410: Instalações elétricas de baixa tensão (referência).",
        "Referências editáveis: o responsável técnico confirma a aplicabilidade, o item e a edição antes do envio.",
      ].join("\n"),
      procedures: [
        "Conforme os protocolos registrados via software Produttivo, foram auditados os seguintes itens:",
        "",
        "Dados Gerais e Preparação: identificação e localização da unidade vistoriada, geolocalização e identificação do técnico responsável; verificação do estado inicial do painel de controle (luzes piloto de energizado, ligado e defeito) e do sistema de iluminação de emergência.",
        "Condições Ambientais e Segurança: avaliação das condições gerais de limpeza, organização, umidade, infiltração ou presença de pragas; verificação da sinalização e das condições de acesso físico à casa de bombas.",
        "Inspeção do Painel de Controle e Elétrica: medições de tensão nas fases (R-S, S-T, R-T) com multímetro; verificação de disjuntores, contatores e relés; inspeção visual das conexões e da organização da fiação interna do quadro.",
        "Inspeção dos dispositivos: funcionamento e desgastes do manômetro, pressostato, mola pneumática, união, registros, válvulas de retenção, cilindro de pressão e by-pass.",
        "Testes Operacionais da Bomba Principal: acionamento em modo manual e em modo automático (resposta via automação/pressostato, com leitura do manômetro); plaqueta do motor, suportes/fixações, vibrações e ruídos anormais.",
        "Inspeção Hidráulica e Reserva Técnica: estanqueidade das tubulações, registro de recalque, Reserva Técnica Exclusiva (RTE) de água e conferência da pressão após os testes.",
        "Finalização: quadro de comando deixado em modo automático, em status normal de operação, com registro fotográfico dos componentes e testes realizados.",
      ].join("\n"),
      considerations:
        "Descreva aqui o que foi constatado na vistoria: estado geral do sistema, medições relevantes, evolução em relação ao relatório anterior e o resumo das falhas que persistem.",
      conclusion:
        "Justifique aqui a classificação da situação e a necessidade (ou não) de intervenção corretiva, citando as normas aplicáveis e os riscos da postergação.",
      classification: "",
    };
  }
  if (system === "portas") {
    return {
      introduction:
        "As portas corta-fogo são elementos de compartimentação e de proteção das rotas de fuga: em caso de incêndio, devem fechar e vedar o vão para retardar a propagação de chamas, calor e fumaça entre ambientes, preservando o tempo de evacuação e a atuação das equipes de resposta. A manutenção preventiva verifica integridade da folha e do marco, fechamento automático, vedação, ferragens e sinalização de cada porta do conjunto.",
      objective:
        "Avaliar a conformidade das portas corta-fogo da unidade, identificando falhas de fechamento, vedação, ferragens ou integridade que possam comprometer a compartimentação e as rotas de fuga em uma emergência.",
      norms: [
        "Instrução Técnica nº 08 (CBMMG): Saídas de emergência (referência — confirmar edição/portaria aplicável).",
        "ABNT NBR 11742: Portas corta-fogo para saída de emergência (referência — confirmar a edição aplicável).",
        "ABNT NBR 11785 e ABNT NBR 15281: barras antipânico e ferragens (referências — confirmar aplicabilidade).",
        "Referências editáveis: o responsável técnico confirma a aplicabilidade, o item e a edição antes do envio.",
      ].join("\n"),
      procedures: [
        "Conforme os registros de campo, foram auditados os seguintes itens por porta:",
        "",
        "Identificação: localização/pavimento, identificação da porta e registro fotográfico.",
        "Integridade: folha, marco, vidros/visores (quando houver), empenamentos, corrosão, danos e obstruções no vão e no percurso de abertura.",
        "Fechamento: fechamento automático completo e travamento, dobradiças, mola aérea/fecha-portas, maçaneta, fechadura e barra antipânico (quando houver).",
        "Vedação: folgas perimetrais, borrachas/vedantes e fita intumescente, sem pintura ou material obstruindo a vedação.",
        "Sinalização e uso: placa de identificação, sinalização de saída, ausência de calços/cunhas mantendo a porta aberta e livre acesso dos dois lados.",
        "Finalização: portas deixadas fechadas e desobstruídas, com registro fotográfico dos testes e das não conformidades.",
      ].join("\n"),
      considerations:
        "Descreva aqui o que foi constatado na vistoria: quantidade de portas inspecionadas, estado geral do conjunto e o resumo das falhas que persistem.",
      conclusion:
        "Justifique aqui a classificação da situação e a necessidade (ou não) de intervenção corretiva, citando as normas aplicáveis e os riscos da postergação.",
      classification: "",
    };
  }
  return {
    introduction:
      "O sistema de detecção e alarme de incêndio constitui a camada de supervisão e alerta precoce da proteção ativa contra incêndio e pânico de uma edificação: detectores, acionadores manuais e dispositivos de sinalização, interligados à central de alarme, permitem identificar o princípio de incêndio, alertar os ocupantes e apoiar a resposta inicial antes da propagação do sinistro. A confiabilidade desse conjunto depende da integridade dos dispositivos, da alimentação principal e de reserva (baterias), da sinalização e da lógica de comando da central.",
    objective:
      "Avaliar a conformidade da unidade em relação às normas de segurança contra incêndio e instalações elétricas, identificando falhas que possam comprometer a detecção, o alerta e a eficiência do sistema em uma emergência.",
    norms: [
      "Instrução Técnica nº 14 (CBMMG), 2ª ed., Portaria 61, Errata 22: Sistemas de detecção e alarme de incêndio.",
      "ABNT NBR 17240: Sistemas de detecção e alarme de incêndio — projeto, instalação, comissionamento e manutenção (referência).",
      "ABNT NBR 5410: Instalações elétricas de baixa tensão (referência).",
      "Referências editáveis: o responsável técnico confirma a aplicabilidade, o item e a edição antes do envio.",
    ].join("\n"),
    procedures: [
      "Conforme os protocolos registrados via software Produttivo, foram auditados os seguintes itens:",
      "",
      "Dados Gerais e Preparação: identificação e localização da unidade vistoriada, geolocalização, identificação do técnico responsável e do modelo da central de alarme; estado inicial do painel (indicações de energizado, falha e alarme).",
      "Condições Ambientais e Segurança: condições gerais do local da central, acesso, sinalização e iluminação de emergência.",
      "Alimentação e Baterias: medições de tensão de entrada (CA) e do banco de baterias, estado dos cabos, bornes e fusíveis, e autonomia em falta de energia.",
      "Dispositivos de Detecção e Acionamento: teste funcional de detectores e acionadores manuais por zona/laço, com registro dos dispositivos inoperantes ou obstruídos.",
      "Sinalização e Saídas: teste de sirenes/avisadores sonoros e visuais e das saídas de comando (NAC) associadas.",
      "Finalização: central deixada em operação normal, sem falhas ativas não registradas, com registro fotográfico dos componentes e testes realizados.",
    ].join("\n"),
    considerations:
      "Descreva aqui o que foi constatado na vistoria: estado geral da central e dos dispositivos, medições relevantes, evolução em relação ao relatório anterior e o resumo das falhas que persistem.",
    conclusion:
      "Justifique aqui a classificação da situação e a necessidade (ou não) de intervenção corretiva, citando as normas aplicáveis e os riscos da postergação.",
    classification: "",
  };
}

/** Sugestão de classificação da conclusão a partir das NCs incluídas. */
export function suggestClassification(ncs: Nonconformity[]): string {
  const open = ncs.filter(ncIsOpen);
  if (open.some((nc) => nc.classification === "restritiva")) {
    return "SITUAÇÃO CRÍTICA / GRAVE";
  }
  if (open.length > 0) return "SITUAÇÃO REGULAR COM RESSALVAS";
  return "SITUAÇÃO REGULAR";
}
