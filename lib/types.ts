export type ClientKind = "rede-a" | "rede-b";

export interface User {
  id: number;
  name: string;
  email: string;
  isAdmin: boolean;
  createdAt: string;
}

export type RtReportStatus = "pendente" | "enviado";

export interface Visit {
  id: number;
  unitId: number;
  /** Data da visita no formato AAAA-MM-DD. */
  visitDate: string;
  /** Nota curta de gestão. A execução em si fica no Produttivo. */
  notes: string | null;
  /** Referência ou link do relatório de campo no Produttivo. */
  produttivoRef: string | null;
  /** Controle de gestão do relatório do responsável técnico (RT). */
  rtReportStatus: RtReportStatus;
  /** Prazo do relatório do RT no formato AAAA-MM-DD, ou null. */
  rtReportDue: string | null;
  createdAt: string;
  createdByName: string | null;
}

export interface Pendency {
  id: number;
  unitId: number;
  visitId: number | null;
  description: string;
  status: "open" | "resolved";
  createdAt: string;
  resolvedAt: string | null;
  createdByName: string | null;
}

export interface Unit {
  id: number;
  name: string;
  client: ClientKind;
  legalName: string | null;
  cnpj: string | null;
  address: string;
  city: string;
  routeGroup: string;
  routeNote: string | null;
  frequencyMonths: number;
  serviceType: string | null;
  serviceMinutes: number | null;
  bestTime: string | null;
  contactName: string | null;
  contactPhone: string | null;
  notes: string | null;
  active: boolean;
  sortOrder: number;
  /** Coordenadas para o mapa impresso (opcionais). */
  lat: number | null;
  lng: number | null;
  /** Unidade pesada: muitos dispositivos, visita mais demorada. */
  heavy: boolean;
  /** Par vinculado: unidades com o mesmo valor são sempre agendadas
   * juntas, no mesmo dia (mesmo endereço/ida). Null = sem vínculo. */
  linkedGroup: string | null;
  /** Equipe mínima própria (exceção editável); null = regra do tipo. */
  minTechnicians: number | null;
  /** Entidade vinculada: nome, tempo conjunto da visita única e
   * equipe mínima da visita vinculada (editáveis na tela). */
  linkedName: string | null;
  linkedJointMinutes: number | null;
  linkedMinTechnicians: number | null;
  visits: Visit[];
  pendencies: Pendency[];
}

export type AgendaPeriod = "manha" | "tarde";
export type AgendaStatus = "planejada" | "concluida" | "atrasada";

export interface AgendaItem {
  id: number;
  unitId: number;
  unitName: string;
  client: ClientKind;
  routeGroup: string;
  /** Data planejada no formato AAAA-MM-DD. */
  plannedDate: string;
  period: AgendaPeriod;
  source: "auto" | "manual";
  notes: string | null;
  /** Derivado: visita no mês conclui; data passada sem visita atrasa. */
  status: AgendaStatus;
  createdByName: string | null;
}

/* ------------------------------------------------------------------ */
/* Não conformidades, relatórios técnicos e propostas corretivas       */
/* ------------------------------------------------------------------ */

/** Sistema da NC/relatório. Relatórios de bombas e de alarme são
 *  sempre separados — nunca combinados num documento único. */
export type NcSystem = "bombas" | "alarme" | "portas";

export type NcClassification = "restritiva" | "nao-restritiva";

export type NcStatus =
  | "aberta"
  | "em-proposta"
  | "proposta-enviada"
  | "aprovada"
  | "corrigida"
  | "fechada"
  | "reaberta";

export interface Nonconformity {
  id: number;
  unitId: number;
  visitId: number | null;
  /** Código sequencial por unidade + sistema: NC-01, NC-02… */
  code: string;
  codeNumber: number;
  system: NcSystem;
  classification: NcClassification;
  title: string;
  description: string;
  impact: string | null;
  /** Normas de referência (texto livre, ex.: "NBR 13714; IT 17 CBMMG"). */
  norms: string | null;
  /** Recomendação / ação corretiva (o "como" do 5W2H). */
  recommendation: string | null;
  /** Materiais necessários / necessidade de compra. */
  materials: string | null;
  /** Onde (5W2H): ex.: Painel, Casa de Bombas, Recalque. */
  location: string | null;
  /** Quem (5W2H) / responsável interno — opcional, sem obrigar nomes. */
  owner: string | null;
  status: NcStatus;
  /** Datas AAAA-MM-DD. */
  identifiedDate: string;
  targetDate: string | null;
  correctedDate: string | null;
  /** Mantida em relação à vistoria anterior. */
  recurring: boolean;
  /** Origem do registro (relatório, vistoria, cadastro manual…). */
  source: string | null;
  /** Correção exige desligamento do sistema. */
  shutdownRequired: boolean;
  /** Correção exige reteste para fechar. */
  retestRequired: boolean;
  createdAt: string;
  updatedAt: string;
  createdByName: string | null;
}

export type ReportStatus = "rascunho" | "enviado";

export interface TechnicalReport {
  id: number;
  unitId: number;
  visitId: number | null;
  system: NcSystem;
  status: ReportStatus;
  /** Data do relatório AAAA-MM-DD. */
  reportDate: string;
  authorName: string | null;
  /** Classificação da situação na conclusão (ex.: SITUAÇÃO CRÍTICA). */
  classification: string | null;
  introduction: string;
  objective: string;
  norms: string;
  procedures: string;
  considerations: string;
  conclusion: string;
  certifications: string;
  /** NCs incluídas no relatório. */
  ncIds: number[];
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdByName: string | null;
}

export type ProposalStatus = "rascunho" | "enviada" | "aprovada" | "recusada";

export interface ProposalItem {
  ncId: number;
  sequence: number;
  /** Escopo corretivo (o quê/como), editável a partir da NC. */
  scope: string;
  materials: string | null;
  shutdownRequired: boolean;
  retestRequired: boolean;
  /** Precificação posterior (texto livre; sem valores inventados). */
  laborPrice: string | null;
  materialsPrice: string | null;
  deadline: string | null;
}

export interface CorrectiveProposal {
  id: number;
  /** Unidade da proposta; null = proposta por cliente (várias unidades). */
  unitId: number | null;
  client: ClientKind | null;
  title: string;
  status: ProposalStatus;
  notes: string | null;
  laborPrice: string | null;
  materialsPrice: string | null;
  deadline: string | null;
  items: ProposalItem[];
  createdAt: string;
  updatedAt: string;
  createdByName: string | null;
}

export interface LinkedEntity {
  /** Chave do vínculo (units.linked_group). */
  key: string;
  name: string;
  /** Tempo conjunto da visita única (min); null = maior tempo individual. */
  jointMinutes: number | null;
  /** Equipe mínima da visita vinculada; null = 2. */
  minTechnicians: number | null;
  unitIds: number[];
}

export interface AppState {
  user: User;
  units: Unit[];
  linkedEntities: LinkedEntity[];
  nonconformities: Nonconformity[];
  reports: TechnicalReport[];
  proposals: CorrectiveProposal[];
}

export interface AuthStatus {
  configured: boolean;
  needsSetup: boolean;
  user: User | null;
}
