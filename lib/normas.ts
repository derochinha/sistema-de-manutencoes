/**
 * Catálogo de normas de referência (CBMMG/MG + Lei 14.130/2001),
 * gerado a partir da base enviada por Misael em 2026-12-29
 * (biblioteca local `normas-jumper/`, catalogo.json de 29/12/2026).
 *
 * SÓ METADADOS: número, assunto, edição, portaria e situação.
 * Nenhum texto ou valor normativo aqui — ITs são públicas na fonte
 * oficial; NBR/NFPA são pagas e entram só como referência
 * bibliográfica. Ver docs/NORMAS.md.
 */

export const NORMAS_FONTE_OFICIAL =
  "https://www.bombeiros.mg.gov.br/normastecnicas";

export const NORMAS_VERIFICADO_EM = "29/12/2026";

export const NORMAS_REGRAS: string[] = [
  "Atuação em MG: valem ITs do CBMMG; não misturar numeração de outros estados.",
  "ITs 19, 20, 22 e 36 revogadas — nunca usar como regra vigente (19/20/22: adotar NBR 17505).",
  "Toda regra normativa guarda IT, item, edição e portaria.",
  "Nunca preencher valores de NBR/NFPA de memória; textos pagos só como referência.",
  "Responsável técnico confirma aplicabilidade antes de regra ir para laudo/POP/proposta."
];

export type NormaSituacao =
  | "vigente"
  | "vigente-com-ressalva"
  | "revogada";

export interface InstrucaoTecnica {
  numero: string;
  assunto: string;
  edicao: string;
  portaria: string;
  situacao: NormaSituacao;
  /** Relevante no dia a dia das manutenções (destaque na tela). */
  relevante: boolean;
  nota: string;
}

export const INSTRUCOES_TECNICAS: InstrucaoTecnica[] = [
  {
    "numero": "01",
    "assunto": "Procedimentos administrativos",
    "edicao": "10ª ed.",
    "portaria": "Portaria 84/2026, Emenda 04",
    "situacao": "vigente",
    "relevante": true,
    "nota": "Baixada da fonte oficial em 29/12/2026; substitui a versão enviada (Portaria 80/2026)."
  },
  {
    "numero": "02",
    "assunto": "Terminologia",
    "edicao": "2ª ed.",
    "portaria": "Portaria 72, Emenda 8",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "03",
    "assunto": "Composição do PSCIP",
    "edicao": "2ª ed.",
    "portaria": "Portarias 83 e 84/2026, Emendas 03 e 05",
    "situacao": "vigente",
    "relevante": true,
    "nota": "Baixada da fonte oficial em 29/12/2026; substitui a versão enviada (Portaria 75)."
  },
  {
    "numero": "04",
    "assunto": "Acesso de viaturas",
    "edicao": "2ª ed.",
    "portaria": "Portaria 69, Emenda 05",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "05",
    "assunto": "Separação entre edificações",
    "edicao": "1ª ed.",
    "portaria": "Portaria 69, Emenda 6",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "06",
    "assunto": "Segurança estrutural",
    "edicao": "1ª ed.",
    "portaria": "Portaria 83/2026, Emenda 3",
    "situacao": "vigente",
    "relevante": false,
    "nota": "Baixada da fonte oficial em 29/12/2026; substitui a versão enviada (Portaria 69)."
  },
  {
    "numero": "07",
    "assunto": "Compartimentação horizontal e vertical",
    "edicao": "1ª ed.",
    "portaria": "Portaria 74, Emenda 1",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "08",
    "assunto": "Saídas de emergência",
    "edicao": "2ª ed.",
    "portaria": "Portaria 70",
    "situacao": "vigente",
    "relevante": true,
    "nota": "Nome conferido com a página oficial em 29/12/2026."
  },
  {
    "numero": "09",
    "assunto": "Carga de incêndio",
    "edicao": "2ª ed.",
    "portaria": "",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "10",
    "assunto": "Pressurização de escada",
    "edicao": "1ª ed.",
    "portaria": "Portaria 69, Emenda 10",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "11",
    "assunto": "Plano de intervenção",
    "edicao": "1ª ed.",
    "portaria": "Portaria 61, Errata 32",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "12",
    "assunto": "Brigada de incêndio",
    "edicao": "3ª ed.",
    "portaria": "Portaria 73, Emenda 11",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "13",
    "assunto": "Iluminação de emergência",
    "edicao": "1ª ed.",
    "portaria": "Portaria 5 (2005)",
    "situacao": "vigente-com-ressalva",
    "relevante": true,
    "nota": "Arquivo oficial ainda é o de 2005; Portaria 71/2023 adota a NBR 10898 2ª ed. (2013) em complemento — levantamento cita 10898 (2023); RT confirmar a edição aplicável."
  },
  {
    "numero": "14",
    "assunto": "Detecção e alarme",
    "edicao": "2ª ed.",
    "portaria": "Portaria 61, Errata 22",
    "situacao": "vigente",
    "relevante": true,
    "nota": "Nome conferido com a página oficial em 29/12/2026."
  },
  {
    "numero": "15",
    "assunto": "Sinalização de emergência",
    "edicao": "1ª ed.",
    "portaria": "Portaria 61, Errata 33",
    "situacao": "vigente",
    "relevante": true,
    "nota": ""
  },
  {
    "numero": "16",
    "assunto": "Extintores",
    "edicao": "3ª ed.",
    "portaria": "Portaria 69, Emenda 11",
    "situacao": "vigente",
    "relevante": true,
    "nota": "Nome conferido com a página oficial em 29/12/2026."
  },
  {
    "numero": "17",
    "assunto": "Hidrantes e mangotinhos",
    "edicao": "1ª ed.",
    "portaria": "Portaria 70, Emenda 21",
    "situacao": "vigente",
    "relevante": true,
    "nota": "Nome conferido com a página oficial em 29/12/2026."
  },
  {
    "numero": "18",
    "assunto": "Chuveiros automáticos",
    "edicao": "1ª ed.",
    "portaria": "Portaria 61, Errata 24",
    "situacao": "vigente",
    "relevante": true,
    "nota": "Nome conferido com a página oficial em 29/12/2026."
  },
  {
    "numero": "19",
    "assunto": "—",
    "edicao": "",
    "portaria": "",
    "situacao": "revogada",
    "relevante": false,
    "nota": "Revogada. CBMMG manda adotar a NBR 17505."
  },
  {
    "numero": "20",
    "assunto": "—",
    "edicao": "",
    "portaria": "",
    "situacao": "revogada",
    "relevante": false,
    "nota": "Revogada. CBMMG manda adotar a NBR 17505."
  },
  {
    "numero": "21",
    "assunto": "Sistema fixo de gases",
    "edicao": "1ª ed.",
    "portaria": "Portaria 61, Errata 35",
    "situacao": "vigente",
    "relevante": true,
    "nota": "Relevante para supressão por gás. Nome conferido com a página oficial em 29/12/2026."
  },
  {
    "numero": "22",
    "assunto": "—",
    "edicao": "",
    "portaria": "",
    "situacao": "revogada",
    "relevante": false,
    "nota": "Revogada. CBMMG manda adotar a NBR 17505."
  },
  {
    "numero": "23",
    "assunto": "GLP",
    "edicao": "3ª ed.",
    "portaria": "Portaria 83/2026",
    "situacao": "vigente",
    "relevante": false,
    "nota": "Baixada da fonte oficial em 29/12/2026; substitui a 2ª ed. enviada."
  },
  {
    "numero": "24",
    "assunto": "Gás natural",
    "edicao": "2ª ed.",
    "portaria": "Portaria 13",
    "situacao": "vigente",
    "relevante": false,
    "nota": "Nome conferido com a página oficial em 29/12/2026."
  },
  {
    "numero": "25",
    "assunto": "Fogos de artifício",
    "edicao": "2ª ed.",
    "portaria": "Portaria 61, Errata 40",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "26",
    "assunto": "Heliponto e heliporto",
    "edicao": "2ª ed.",
    "portaria": "Portaria 35",
    "situacao": "vigente",
    "relevante": false,
    "nota": "Nome conferido com a página oficial em 29/12/2026."
  },
  {
    "numero": "27",
    "assunto": "Produtos perigosos",
    "edicao": "1ª ed.",
    "portaria": "Portaria 61, Errata 41",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "28",
    "assunto": "Cobertura de sapé e piaçava",
    "edicao": "1ª ed.",
    "portaria": "Portaria 61, Errata 25",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "29",
    "assunto": "Hidrante público",
    "edicao": "1ª ed.",
    "portaria": "Portaria 5",
    "situacao": "vigente",
    "relevante": false,
    "nota": "Nome conferido com a página oficial em 29/12/2026."
  },
  {
    "numero": "30",
    "assunto": "Instalações e equipamentos elétricos",
    "edicao": "3ª ed.",
    "portaria": "Portaria 84/2026",
    "situacao": "vigente",
    "relevante": true,
    "nota": "Baixada da fonte oficial em 29/12/2026; substitui a versão antiga enviada (subestação, Portaria 69)."
  },
  {
    "numero": "31",
    "assunto": "Pátio de contêineres",
    "edicao": "1ª ed.",
    "portaria": "Portaria 61, Errata 26",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "32",
    "assunto": "Cozinhas profissionais",
    "edicao": "1ª ed.",
    "portaria": "Portaria 61, Errata 27",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "33",
    "assunto": "Eventos temporários",
    "edicao": "4ª ed.",
    "portaria": "Portaria 76/2024, Errata 02",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "34",
    "assunto": "Cadastramento de empresas",
    "edicao": "3ª ed.",
    "portaria": "Portaria 69, Emenda 15",
    "situacao": "vigente",
    "relevante": true,
    "nota": "Cadastramento da Jumper junto ao CBMMG."
  },
  {
    "numero": "35",
    "assunto": "Patrimônio cultural",
    "edicao": "2ª ed.",
    "portaria": "Portaria 69, Emenda 16",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "36",
    "assunto": "—",
    "edicao": "",
    "portaria": "",
    "situacao": "revogada",
    "relevante": false,
    "nota": "Revogada — nunca usar como regra vigente."
  },
  {
    "numero": "37",
    "assunto": "Centros esportivos e de exibição",
    "edicao": "2ª ed.",
    "portaria": "Portaria 73, Emenda 12",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "38",
    "assunto": "Materiais de acabamento",
    "edicao": "1ª ed.",
    "portaria": "Portaria 61, Errata 37",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "39",
    "assunto": "Blocos de carnaval",
    "edicao": "4ª ed.",
    "portaria": "Portaria 79/2025",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "40",
    "assunto": "Adequação de edificações",
    "edicao": "2ª ed.",
    "portaria": "Portaria 69, Emenda 17",
    "situacao": "vigente",
    "relevante": true,
    "nota": ""
  },
  {
    "numero": "41",
    "assunto": "Controle de fumaça",
    "edicao": "1ª ed.",
    "portaria": "Portaria 61, Errata 30",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "42",
    "assunto": "Restrição de liberdade",
    "edicao": "1ª ed.",
    "portaria": "Portaria 69, Emenda 18",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "43",
    "assunto": "Armazenagem em silos",
    "edicao": "1ª ed.",
    "portaria": "",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "44",
    "assunto": "Agronegócio",
    "edicao": "1ª ed.",
    "portaria": "",
    "situacao": "vigente",
    "relevante": false,
    "nota": ""
  },
  {
    "numero": "45",
    "assunto": "Fiscalização",
    "edicao": "1ª ed.",
    "portaria": "Portaria 78/2025",
    "situacao": "vigente",
    "relevante": true,
    "nota": ""
  }
];

export interface LeiDecreto {
  nome: string;
  nota: string;
}

export const LEI_E_DECRETO: LeiDecreto[] = [
  {
    "nome": "Lei Estadual 14.130/2001",
    "nota": "Arquivo local com atualizações até 29/07/2016 — baixar texto atualizado (pendente). Sem alteração recente confirmada em 29/12/2026; PL 1.052/2023 em tramitação."
  },
  {
    "nome": "Decreto 47.998/2020",
    "nota": "Regulamenta a Lei 14.130/2001; PDF baixado da fonte oficial em 29/12/2026. Alterado também pelo Decreto 49.302/2026 (art. 19, §3º) — conferir se o PDF incorpora."
  }
];

export interface ReferenciaPaga {
  tema: string;
  normas: string;
}

/** NBR/NFPA por tema — só referência bibliográfica (texto pago). */
export const NBR_NFPA_REFERENCIA: ReferenciaPaga[] = [
  {
    "tema": "Detecção e alarme",
    "normas": "NBR 17240 (2010, em revisão), NBR ISO 7240-2 (2021 no levantamento; POPs citam 2012 — divergência a confirmar), 7240-3 (2022), 7240-11 (2012), NFPA 72"
  },
  {
    "tema": "Elétrica",
    "normas": "NBR 5410 (2004), NFPA 70"
  },
  {
    "tema": "Hidrantes, mangueiras e bombas",
    "normas": "NBR 13714 (2000 no catálogo; POPs citam 2018 — divergência a confirmar), 12779 (2009), 11861 (1998), 14349; NFPA 14 e 20"
  },
  {
    "tema": "Chuveiros automáticos",
    "normas": "NBR 10897 (2020), NFPA 13"
  },
  {
    "tema": "Supressão por gás",
    "normas": "NFPA 2001, NFPA 12, NBR 12232, UL 2166"
  },
  {
    "tema": "Portas corta-fogo e barras",
    "normas": "NBR 11742 (2026), 11785 (2018), 15281 (2021), 6479 (2024)"
  },
  {
    "tema": "Extintores",
    "normas": "NBR 12693 (2021), 12962 (2016)"
  },
  {
    "tema": "Iluminação e sinalização",
    "normas": "NBR 10898 (2023), NBR 16820 (2022)"
  },
  {
    "tema": "Escada pressurizada",
    "normas": "NBR 14880 (2014)"
  },
  {
    "tema": "Estruturas",
    "normas": "NBR 14432, 14323 (2013), 15200 (2024)"
  },
  {
    "tema": "Brigada",
    "normas": "NBR 14276 (2020)"
  },
  {
    "tema": "Guarda-corpo e acessibilidade",
    "normas": "NBR 14718, NBR 9050"
  }
];

/**
 * Referências que faltavam na base e foram encontradas na varredura
 * dos POPs ENG 01–06 e do relatório modelo (29/12/2026) — só
 * metadados. Divergências de edição ficam marcadas para o RT.
 */
export const REFERENCIAS_ADICIONAIS: ReferenciaPaga[] = [
  {
    tema: "Gestão da qualidade",
    normas: "ISO 9001:2015 (citada em todos os POPs ENG 01–06)",
  },
  {
    tema: "Sinalização sonora/visual (produto)",
    normas: "UL 464 e UL 1971 (citadas no corpo do POP ENG 02 — Notifier)",
  },
  {
    tema: "Unidade de controle de alarme (produto)",
    normas: "UL 864 (citada no corpo do POP ENG 05 — Hochiki FireNET Plus)",
  },
  {
    tema: "Sinalização de emergência",
    normas:
      "NBR 13434 (citada no relatório modelo; levantamento traz NBR 16820 (2022) — confirmar relação/edição vigente com o RT)",
  },
  {
    tema: "Manuais de fabricante",
    normas:
      "Notifier (NFS-320/NFS2-640), Intelbras CIE 1125/1250/2500 e Hochiki FireNET Plus — referência técnica do serviço; registrar modelo, documento e versão junto do cadastro da central",
  },
];

/**
 * Mapa serviço → normas de referência (POPs ENG 01–06 + catálogo).
 * Itens marcados "sugerida" são inferência de escopo a partir do
 * catálogo verificado; aplicabilidade é confirmação do RT.
 */
export interface MapaServicoNormas {
  servico: string;
  normas: string;
}

export const MAPA_SERVICO_NORMAS: MapaServicoNormas[] = [
  {
    servico: "Central de alarme genérica (ENG 01)",
    normas: "IT 14, NBR 17240:2010, NBR ISO 7240-2, NFPA 72, NBR 5410",
  },
  {
    servico: "Notifier (ENG 02)",
    normas:
      "IT 14, NBR 17240:2010, NFPA 72, NBR 5410, NR 10, UL 464/1971, manuais Notifier",
  },
  {
    servico: "Intelbras (ENG 04)",
    normas:
      "IT 14, NBR 17240:2010, NBR ISO 7240-2, NFPA 72, NBR 5410, manual CIE",
  },
  {
    servico: "Hochiki (ENG 05)",
    normas:
      "IT 14, NBR 17240:2010, NFPA 72, NBR 5410, NR 10, UL 864, manual FireNET Plus",
  },
  {
    servico: "Hidrantes/mangotinhos (ENG 03)",
    normas: "IT 17, NBR 13714 (edição a confirmar), NFPA 13/14, NBR 5410",
  },
  {
    servico: "Casa de bombas (ENG 06)",
    normas:
      "IT 17, NBR 13714 (edição a confirmar), NBR 10897, NBR 5410, NFPA 13/14/20",
  },
  {
    servico: "Supressão por gás (sala de T.I./data center)",
    normas:
      "IT 21, NFPA 2001, NFPA 12, NBR 12232, UL 2166 — sugerida pelo catálogo, confirmar com o RT",
  },
  {
    servico: "Sinalização / iluminação / extintores",
    normas:
      "IT 15 + NBR 13434/16820 (confirmar), IT 13 + NBR 10898 (edição a confirmar), IT 16 + NBR 12693/12962",
  },
  {
    servico: "Saídas / adequação / fiscalização / cadastramento",
    normas: "IT 08, IT 40, IT 45, IT 34, Lei 14.130/2001, Decreto 47.998/2020",
  },
  { servico: "Elétrica", normas: "IT 30, NBR 5410, NR 10" },
];

export const NRS_REFERENCIA =
  "NRs citadas nos documentos da empresa: 01, 05, 06, 07, 10, 12, 18, 23, 33 e 35 (públicas, site do Ministério do Trabalho e Emprego; não incluídas na biblioteca).";

export interface VerificacaoOnline {
  data: string;
  fontes: string[];
  achados: string[];
  rito: string;
}

/** Verificação de atualidade feita em 29/12/2026 (metadados). */
export const VERIFICACAO_ONLINE: VerificacaoOnline = {
  "data": "2026-12-29",
  "fontes": [
    "https://www.bombeiros.mg.gov.br/normastecnicas",
    "https://www.almg.gov.br/legislacao-mineira/DEC/47998/2020",
    "metadados públicos de catálogo ABNT via fontes secundárias recentes"
  ],
  "achados": [
    "ITs relevantes sem edição/portaria mais nova que a do pacote; página confirma Portarias 83/2026, 84/2026, 80/2026, 78/2025 e 79/2025.",
    "ITs 19/20/22/36 não constam como vigentes; manter revogadas (19/20/22: NBR 17505).",
    "IT 13: Portaria 71/2023 adota NBR 10898 2ª ed. (2013) em complemento; levantamento cita 10898 (2023) — RT confirmar edição aplicável.",
    "Decreto 47.998/2020 alterado também pelo Decreto 49.302/2026 (art. 19 §3º); conferir se o PDF do CBMMG incorpora.",
    "Lei 14.130/2001: sem alteração recente confirmada; PL 1.052/2023 em tramitação (notícia ALMG 2025); arquivo local até 2016, baixar texto atualizado pendente.",
    "NBR 17240:2010 vigente, em revisão, sem edição nova.",
    "NBR 13714: divergência não resolvida (2000 confirmada 2024 × citações 2018/2021/cancelamento) — não confirmado em catálogo oficial; RT confirmar.",
    "NBR 5410:2004 corrigida 2008 vigente, em revisão.",
    "NBR 10897:2020 e 12693:2021 sem edição mais nova localizada; NBR 16820 e 13434 não confirmadas."
  ],
  "rito": "Conferir página do CBMMG trimestralmente e antes de laudo/proposta grande; atualizar catálogo, NORMAS.md e carimbo quando mudar edição/portaria."
};

/**
 * Sugestões para o campo "normas" de NCs e do relatório.
 * `rotulo` é o chip; `texto` é o que entra no campo (edição livre).
 * Ao escolher uma IT, o texto já traz edição/portaria e pede o item.
 * NBR 13714 sem edição: divergência não resolvida (ver NORMAS.md).
 */
export interface NormaSugestao {
  rotulo: string;
  texto: string;
}

function itSugestao(numero: string): NormaSugestao {
  const it = INSTRUCOES_TECNICAS.find((x) => x.numero === numero);
  const detalhe = it
    ? [it.edicao, it.portaria].filter(Boolean).join(", ")
    : "";
  return {
    rotulo: `IT ${numero}`,
    texto: `IT ${numero} CBMMG${detalhe ? ` (${detalhe})` : ""} — item: `,
  };
}

export const NORMAS_SUGESTOES: NormaSugestao[] = [
  itSugestao("17"),
  itSugestao("14"),
  itSugestao("15"),
  itSugestao("13"),
  itSugestao("08"),
  itSugestao("16"),
  itSugestao("18"),
  itSugestao("21"),
  itSugestao("30"),
  { rotulo: "NFPA 2001", texto: "NFPA 2001 (sugerida p/ supressão por gás — confirmar com o RT)" },
  { rotulo: "NFPA 12", texto: "NFPA 12 (sugerida p/ supressão por gás — confirmar com o RT)" },
  { rotulo: "NBR 12232", texto: "ABNT NBR 12232 (sugerida p/ supressão por gás — confirmar com o RT)" },
  { rotulo: "NBR 13714", texto: "ABNT NBR 13714 (confirmar edição — ver Normas)" },
  { rotulo: "NBR 5410", texto: "ABNT NBR 5410" },
  { rotulo: "NBR 17240", texto: "ABNT NBR 17240" },
  { rotulo: "NBR 13434", texto: "ABNT NBR 13434 (confirmar edição)" },
  { rotulo: "NBR 10898", texto: "ABNT NBR 10898 (confirmar edição aplicável)" },
  { rotulo: "NBR 12693", texto: "ABNT NBR 12693" },
  { rotulo: "NBR 10897", texto: "ABNT NBR 10897" },
  itSugestao("01"),
  itSugestao("03"),
  itSugestao("40"),
  itSugestao("45"),
  { rotulo: "Lei 14.130/2001", texto: "Lei Estadual 14.130/2001" },
  { rotulo: "Decreto 47.998/2020", texto: "Decreto Estadual 47.998/2020" },
];

/**
 * Sugestões por sistema (mapa serviço → normas dos POPs), mostradas
 * antes das gerais no campo "normas" de NCs e do relatório.
 */
export const NORMAS_SUGESTOES_POR_SISTEMA: Record<
  "bombas" | "alarme" | "portas",
  NormaSugestao[]
> = {
  alarme: [
    itSugestao("14"),
    { rotulo: "NBR 17240", texto: "ABNT NBR 17240:2010" },
    {
      rotulo: "ISO 7240-2",
      texto: "ABNT NBR ISO 7240-2 (confirmar edição — POPs citam 2012, levantamento 2021)",
    },
    { rotulo: "NFPA 72", texto: "NFPA 72 (referência — registrar edição)" },
    { rotulo: "NBR 5410", texto: "ABNT NBR 5410" },
    { rotulo: "NR 10", texto: "NR 10" },
    { rotulo: "Manual do fabricante", texto: "Manual do fabricante da central (registrar modelo/documento/versão)" },
  ],
  portas: [
    itSugestao("08"),
    { rotulo: "NBR 11742", texto: "ABNT NBR 11742 (portas corta-fogo — confirmar edição)" },
    { rotulo: "NBR 11785", texto: "ABNT NBR 11785 (barras antipânico — confirmar edição)" },
    { rotulo: "NBR 15281", texto: "ABNT NBR 15281 (ferragens — confirmar edição)" },
    { rotulo: "NBR 6479", texto: "ABNT NBR 6479 (confirmar aplicabilidade/edição)" },
  ],
  bombas: [
    itSugestao("17"),
    { rotulo: "NBR 13714", texto: "ABNT NBR 13714 (confirmar edição — ver Normas)" },
    { rotulo: "NBR 10897", texto: "ABNT NBR 10897" },
    { rotulo: "NBR 5410", texto: "ABNT NBR 5410" },
    { rotulo: "NFPA 13", texto: "NFPA 13 (referência — registrar edição)" },
    { rotulo: "NFPA 14", texto: "NFPA 14 (referência — registrar edição)" },
    { rotulo: "NFPA 20", texto: "NFPA 20 (referência — registrar edição)" },
  ],
};
