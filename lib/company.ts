/**
 * Identificação fictícia da empresa responsável nos relatórios
 * técnicos e guias de proposta (cabeçalho do modelo de relatório).
 * Na versão de uso real, estes dados são os da empresa verdadeira.
 */
export const COMPANY = {
  name: "Empresa Exemplo",
  legalName: "Empresa Exemplo de Soluções Contra Incêndio Ltda",
  cnpj: "00.000.000/0001-00",
  address: "Rua Exemplo, nº 100 – Centro, Belo Horizonte/MG; CEP: 30.000-000",
  phone: "(31) 3000-0000",
  /** Certificações exibidas na seção 8 do relatório (exemplo). */
  certifications: [
    "Cadastro no Corpo de Bombeiros Militar (vigência indicada no certificado).",
    "CADASTRO NO CREA: A empresa encontra-se devidamente registrada no Conselho Regional de Engenharia e Agronomia.",
    "Nota: A empresa garante a conformidade com os requisitos, padrões e regulamentações estabelecidas pelas entidades mencionadas anteriormente.",
  ].join("\n\n"),
};
