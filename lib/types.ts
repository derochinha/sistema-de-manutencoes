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
  heavy: boolean;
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

export interface AppState {
  user: User;
  units: Unit[];
}

export interface AuthStatus {
  configured: boolean;
  needsSetup: boolean;
  user: User | null;
}
