import { cleanText } from "./http";
import { NC_STATUSES } from "./nc";
import type {
  NcClassification,
  NcStatus,
  NcSystem,
  ProposalItem,
  ProposalStatus,
  ReportStatus,
} from "./types";

export function parseSystem(value: unknown): NcSystem | null {
  return value === "bombas" || value === "alarme" || value === "portas"
    ? value
    : null;
}

export function parseClassification(value: unknown): NcClassification | null {
  return value === "restritiva" || value === "nao-restritiva" ? value : null;
}

export function parseNcStatus(value: unknown): NcStatus | null {
  return NC_STATUSES.includes(value as NcStatus) ? (value as NcStatus) : null;
}

export function parseDateOnly(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const date = new Date(`${text}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : text;
}

function optionalDate(
  body: Record<string, unknown>,
  key: string,
): { value: string | null } | { error: string } {
  const raw = body[key];
  if (raw === null || raw === undefined || raw === "") return { value: null };
  const parsed = parseDateOnly(raw);
  if (!parsed) return { error: `Data inválida em ${key}.` };
  return { value: parsed };
}

export interface NcInput {
  unitId: number;
  visitId: number | null;
  system: NcSystem;
  classification: NcClassification;
  title: string;
  description: string;
  impact: string | null;
  norms: string | null;
  recommendation: string | null;
  materials: string | null;
  location: string | null;
  owner: string | null;
  status: NcStatus;
  identifiedDate: string;
  targetDate: string | null;
  correctedDate: string | null;
  recurring: boolean;
  source: string | null;
  shutdownRequired: boolean;
  retestRequired: boolean;
}

export function parseNcInput(
  body: Record<string, unknown>,
  options: { requireUnit: boolean },
): { data: NcInput } | { error: string } {
  const unitId = Number(body.unitId);
  if (options.requireUnit && (!Number.isInteger(unitId) || unitId <= 0)) {
    return { error: "Unidade inválida." };
  }
  const system = parseSystem(body.system);
  if (!system) return { error: "Informe o sistema: Casa de Bombas ou Central de Alarme." };
  const classification = parseClassification(body.classification);
  if (!classification) return { error: "Informe a classificação da NC." };
  const title = cleanText(body.title, 300);
  if (!title) return { error: "Informe o título da não conformidade." };
  const description = cleanText(body.description, 6000);
  if (!description) return { error: "Descreva a não conformidade." };
  const status = body.status === undefined ? "aberta" : parseNcStatus(body.status);
  if (!status) return { error: "Status da NC inválido." };
  const identified = optionalDate(body, "identifiedDate");
  if ("error" in identified) return identified;
  const target = optionalDate(body, "targetDate");
  if ("error" in target) return target;
  const corrected = optionalDate(body, "correctedDate");
  if ("error" in corrected) return corrected;

  const visitIdRaw = body.visitId;
  const visitId =
    visitIdRaw === null || visitIdRaw === undefined || visitIdRaw === ""
      ? null
      : Number(visitIdRaw);
  if (visitId !== null && (!Number.isInteger(visitId) || visitId <= 0)) {
    return { error: "Visita inválida." };
  }

  const today = new Date().toISOString().slice(0, 10);
  const correctedDate =
    corrected.value ??
    (status === "corrigida" || status === "fechada" ? today : null);

  return {
    data: {
      unitId: Number.isInteger(unitId) ? unitId : 0,
      visitId,
      system,
      classification,
      title,
      description,
      impact: cleanText(body.impact, 6000),
      norms: cleanText(body.norms, 1000),
      recommendation: cleanText(body.recommendation, 6000),
      materials: cleanText(body.materials, 3000),
      location: cleanText(body.location, 200),
      owner: cleanText(body.owner, 200),
      status,
      identifiedDate: identified.value ?? today,
      targetDate: target.value,
      correctedDate:
        status === "corrigida" || status === "fechada" ? correctedDate : corrected.value,
      recurring: body.recurring === true,
      source: cleanText(body.source, 300),
      shutdownRequired: body.shutdownRequired === true,
      retestRequired: body.retestRequired === true,
    },
  };
}

export interface ReportInput {
  unitId: number;
  visitId: number | null;
  system: NcSystem;
  status: ReportStatus;
  reportDate: string;
  authorName: string | null;
  classification: string | null;
  introduction: string;
  objective: string;
  norms: string;
  procedures: string;
  considerations: string;
  conclusion: string;
  certifications: string;
  ncIds: number[];
}

export function parseReportInput(
  body: Record<string, unknown>,
): { data: ReportInput } | { error: string } {
  const unitId = Number(body.unitId);
  if (!Number.isInteger(unitId) || unitId <= 0) return { error: "Unidade inválida." };
  const system = parseSystem(body.system);
  if (!system) return { error: "Informe o sistema do relatório." };
  const status: ReportStatus | null =
    body.status === "enviado" ? "enviado" : body.status === "rascunho" || body.status === undefined ? "rascunho" : null;
  if (!status) return { error: "Status do relatório inválido." };
  const reportDate = optionalDate(body, "reportDate");
  if ("error" in reportDate) return reportDate;
  const visitIdRaw = body.visitId;
  const visitId =
    visitIdRaw === null || visitIdRaw === undefined || visitIdRaw === ""
      ? null
      : Number(visitIdRaw);
  if (visitId !== null && (!Number.isInteger(visitId) || visitId <= 0)) {
    return { error: "Visita inválida." };
  }
  const ncIdsRaw = Array.isArray(body.ncIds) ? body.ncIds : [];
  const ncIds = [...new Set(ncIdsRaw.map(Number))].filter(
    (id) => Number.isInteger(id) && id > 0,
  );
  const text = (key: string, max = 20000) => cleanText(body[key], max) ?? "";
  return {
    data: {
      unitId,
      visitId,
      system,
      status,
      reportDate: reportDate.value ?? new Date().toISOString().slice(0, 10),
      authorName: cleanText(body.authorName, 200),
      classification: cleanText(body.classification, 300),
      introduction: text("introduction"),
      objective: text("objective"),
      norms: text("norms", 5000),
      procedures: text("procedures"),
      considerations: text("considerations"),
      conclusion: text("conclusion"),
      certifications: text("certifications", 5000),
      ncIds,
    },
  };
}

export interface ProposalInput {
  unitId: number | null;
  client: string | null;
  title: string;
  status: ProposalStatus;
  notes: string | null;
  laborPrice: string | null;
  materialsPrice: string | null;
  deadline: string | null;
  items: ProposalItem[];
  /** Status a aplicar nas NCs dos itens (ex.: em-proposta). */
  ncStatus: NcStatus | null;
}

export function parseProposalInput(
  body: Record<string, unknown>,
): { data: ProposalInput } | { error: string } {
  const title = cleanText(body.title, 300);
  if (!title) return { error: "Informe o título da proposta." };
  const status: ProposalStatus | null =
    body.status === "enviada" || body.status === "aprovada" || body.status === "recusada"
      ? body.status
      : body.status === "rascunho" || body.status === undefined
        ? "rascunho"
        : null;
  if (!status) return { error: "Status da proposta inválido." };
  const unitIdRaw = body.unitId;
  const unitId =
    unitIdRaw === null || unitIdRaw === undefined || unitIdRaw === ""
      ? null
      : Number(unitIdRaw);
  if (unitId !== null && (!Number.isInteger(unitId) || unitId <= 0)) {
    return { error: "Unidade inválida." };
  }
  const client = cleanText(body.client, 40);
  if (!unitId && !client) return { error: "Informe a unidade ou o cliente da proposta." };
  const itemsRaw = Array.isArray(body.items) ? body.items : [];
  const items: ProposalItem[] = [];
  for (const [index, raw] of itemsRaw.entries()) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const ncId = Number(item.ncId);
    if (!Number.isInteger(ncId) || ncId <= 0) continue;
    items.push({
      ncId,
      sequence: Number.isInteger(Number(item.sequence)) ? Number(item.sequence) : index + 1,
      scope: cleanText(item.scope, 6000) ?? "",
      materials: cleanText(item.materials, 3000),
      shutdownRequired: item.shutdownRequired === true,
      retestRequired: item.retestRequired === true,
      laborPrice: cleanText(item.laborPrice, 200),
      materialsPrice: cleanText(item.materialsPrice, 200),
      deadline: cleanText(item.deadline, 200),
    });
  }
  if (!items.length) return { error: "Selecione ao menos uma não conformidade." };
  const ncStatus =
    body.ncStatus === undefined || body.ncStatus === null
      ? null
      : parseNcStatus(body.ncStatus);
  if (body.ncStatus !== undefined && body.ncStatus !== null && !ncStatus) {
    return { error: "Status das NCs inválido." };
  }
  return {
    data: {
      unitId,
      client,
      title,
      status,
      notes: cleanText(body.notes, 6000),
      laborPrice: cleanText(body.laborPrice, 200),
      materialsPrice: cleanText(body.materialsPrice, 200),
      deadline: cleanText(body.deadline, 200),
      items,
      ncStatus,
    },
  };
}
