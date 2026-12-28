export type ClientKind = "rede-a" | "rede-b";

export interface User {
  id: number;
  name: string;
  email: string;
  isAdmin: boolean;
  createdAt: string;
}

export interface Visit {
  id: number;
  unitId: number;
  /** Data da visita no formato AAAA-MM-DD. */
  visitDate: string;
  notes: string | null;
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
  visits: Visit[];
  pendencies: Pendency[];
}

export type AgendaPeriod = "manha" | "tarde";
export type AgendaStatus = "planejada" | "concluida" | "atrasada";

export interface Collaborator {
  id: number;
  name: string;
  active: boolean;
  sortOrder: number;
}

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
  collaboratorId: number | null;
  collaboratorName: string | null;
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
