import { query } from "./db";
import type {
  CorrectiveProposal,
  LinkedEntity,
  Nonconformity,
  Pendency,
  ProposalItem,
  TechnicalReport,
  Unit,
  Visit,
} from "./types";

type Row = Record<string, unknown>;

function toIso(value: unknown): string {
  return new Date(value as string).toISOString();
}

function toDateOnly(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

export async function loadUnits(): Promise<Unit[]> {
  const [unitRows, visitRows, pendencyRows] = await Promise.all([
    query(
      `SELECT un.*, le.name AS linked_name,
              le.joint_minutes AS linked_joint_minutes,
              le.min_technicians AS linked_min_technicians
         FROM units un
         LEFT JOIN linked_entities le ON le.group_key = un.linked_group
        WHERE un.active = TRUE
        ORDER BY un.sort_order ASC, un.id ASC`,
    ),
    query(
      `SELECT v.id, v.unit_id, v.visit_date, v.notes, v.produttivo_ref,
              v.rt_report_status, v.rt_report_due, v.created_at,
              u.name AS created_by_name
         FROM visits v
         LEFT JOIN users u ON u.id = v.created_by
        ORDER BY v.visit_date DESC, v.id DESC`,
    ),
    query(
      `SELECT p.id, p.unit_id, p.visit_id, p.description, p.status,
              p.created_at, p.resolved_at, u.name AS created_by_name
         FROM pendencies p
         LEFT JOIN users u ON u.id = p.created_by
        ORDER BY (p.status = 'open') DESC, p.created_at DESC`,
    ),
  ]);

  const visitsByUnit = new Map<number, Visit[]>();
  for (const row of visitRows as Row[]) {
    const visit: Visit = {
      id: row.id as number,
      unitId: row.unit_id as number,
      visitDate: toDateOnly(row.visit_date),
      notes: (row.notes as string | null) ?? null,
      produttivoRef: (row.produttivo_ref as string | null) ?? null,
      rtReportStatus:
        row.rt_report_status === "enviado" ? "enviado" : "pendente",
      rtReportDue: row.rt_report_due ? toDateOnly(row.rt_report_due) : null,
      createdAt: toIso(row.created_at),
      createdByName: (row.created_by_name as string | null) ?? null,
    };
    const list = visitsByUnit.get(visit.unitId) ?? [];
    list.push(visit);
    visitsByUnit.set(visit.unitId, list);
  }

  const pendenciesByUnit = new Map<number, Pendency[]>();
  for (const row of pendencyRows as Row[]) {
    const pendency: Pendency = {
      id: row.id as number,
      unitId: row.unit_id as number,
      visitId: (row.visit_id as number | null) ?? null,
      description: row.description as string,
      status: row.status as Pendency["status"],
      createdAt: toIso(row.created_at),
      resolvedAt: row.resolved_at ? toIso(row.resolved_at) : null,
      createdByName: (row.created_by_name as string | null) ?? null,
    };
    const list = pendenciesByUnit.get(pendency.unitId) ?? [];
    list.push(pendency);
    pendenciesByUnit.set(pendency.unitId, list);
  }

  return (unitRows as Row[]).map((row) => ({
    id: row.id as number,
    name: row.name as string,
    client: row.client as Unit["client"],
    legalName: (row.legal_name as string | null) ?? null,
    cnpj: (row.cnpj as string | null) ?? null,
    address: row.address as string,
    city: row.city as string,
    routeGroup: row.route_group as string,
    routeNote: (row.route_note as string | null) ?? null,
    frequencyMonths: row.frequency_months as number,
    serviceType: (row.service_type as string | null) ?? null,
    serviceMinutes: (row.service_minutes as number | null) ?? null,
    bestTime: (row.best_time as string | null) ?? null,
    contactName: (row.contact_name as string | null) ?? null,
    contactPhone: (row.contact_phone as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    active: row.active as boolean,
    sortOrder: row.sort_order as number,
    lat: row.lat === null || row.lat === undefined ? null : Number(row.lat),
    lng: row.lng === null || row.lng === undefined ? null : Number(row.lng),
    heavy: Boolean(row.heavy),
    linkedGroup: (row.linked_group as string | null) ?? null,
    minTechnicians:
      row.min_technicians === null || row.min_technicians === undefined
        ? null
        : Number(row.min_technicians),
    linkedName: (row.linked_name as string | null) ?? null,
    linkedJointMinutes:
      row.linked_joint_minutes === null || row.linked_joint_minutes === undefined
        ? null
        : Number(row.linked_joint_minutes),
    linkedMinTechnicians:
      row.linked_min_technicians === null || row.linked_min_technicians === undefined
        ? null
        : Number(row.linked_min_technicians),
    visits: visitsByUnit.get(row.id as number) ?? [],
    pendencies: pendenciesByUnit.get(row.id as number) ?? [],
  }));
}

export async function loadNonconformities(): Promise<Nonconformity[]> {
  const rows = (await query(
    `SELECT n.*, u.name AS created_by_name
       FROM nonconformities n
       LEFT JOIN users u ON u.id = n.created_by
      ORDER BY n.unit_id ASC, n.system ASC, n.code_number ASC`,
  )) as Row[];
  return rows.map((row) => ({
    id: row.id as number,
    unitId: row.unit_id as number,
    visitId: (row.visit_id as number | null) ?? null,
    code: `NC-${String(row.code_number as number).padStart(2, "0")}`,
    codeNumber: row.code_number as number,
    system: row.system as Nonconformity["system"],
    classification: row.classification as Nonconformity["classification"],
    title: row.title as string,
    description: row.description as string,
    impact: (row.impact as string | null) ?? null,
    norms: (row.norms as string | null) ?? null,
    recommendation: (row.recommendation as string | null) ?? null,
    materials: (row.materials as string | null) ?? null,
    location: (row.location as string | null) ?? null,
    owner: (row.owner as string | null) ?? null,
    status: row.status as Nonconformity["status"],
    identifiedDate: toDateOnly(row.identified_date),
    targetDate: row.target_date ? toDateOnly(row.target_date) : null,
    correctedDate: row.corrected_date ? toDateOnly(row.corrected_date) : null,
    recurring: Boolean(row.recurring),
    source: (row.source as string | null) ?? null,
    shutdownRequired: Boolean(row.shutdown_required),
    retestRequired: Boolean(row.retest_required),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
    createdByName: (row.created_by_name as string | null) ?? null,
  }));
}

export async function loadReports(): Promise<TechnicalReport[]> {
  const [rows, links] = await Promise.all([
    query(
      `SELECT r.*, u.name AS created_by_name
         FROM technical_reports r
         LEFT JOIN users u ON u.id = r.created_by
        ORDER BY r.report_date DESC, r.id DESC`,
    ),
    query("SELECT report_id, nc_id FROM report_ncs ORDER BY nc_id ASC"),
  ]);
  const ncByReport = new Map<number, number[]>();
  for (const link of links as Row[]) {
    const list = ncByReport.get(link.report_id as number) ?? [];
    list.push(link.nc_id as number);
    ncByReport.set(link.report_id as number, list);
  }
  return (rows as Row[]).map((row) => ({
    id: row.id as number,
    unitId: row.unit_id as number,
    visitId: (row.visit_id as number | null) ?? null,
    system: row.system as TechnicalReport["system"],
    status: row.status as TechnicalReport["status"],
    reportDate: toDateOnly(row.report_date),
    authorName: (row.author_name as string | null) ?? null,
    classification: (row.classification as string | null) ?? null,
    introduction: row.introduction as string,
    objective: row.objective as string,
    norms: row.norms as string,
    procedures: row.procedures as string,
    considerations: row.considerations as string,
    conclusion: row.conclusion as string,
    certifications: row.certifications as string,
    ncIds: ncByReport.get(row.id as number) ?? [],
    sentAt: row.sent_at ? toIso(row.sent_at) : null,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
    createdByName: (row.created_by_name as string | null) ?? null,
  }));
}

export async function loadProposals(): Promise<CorrectiveProposal[]> {
  const [rows, itemRows] = await Promise.all([
    query(
      `SELECT p.*, u.name AS created_by_name
         FROM corrective_proposals p
         LEFT JOIN users u ON u.id = p.created_by
        ORDER BY p.created_at DESC, p.id DESC`,
    ),
    query("SELECT * FROM proposal_items ORDER BY proposal_id ASC, sequence ASC, id ASC"),
  ]);
  const itemsByProposal = new Map<number, ProposalItem[]>();
  for (const row of itemRows as Row[]) {
    const item: ProposalItem = {
      ncId: row.nc_id as number,
      sequence: row.sequence as number,
      scope: row.scope as string,
      materials: (row.materials as string | null) ?? null,
      shutdownRequired: Boolean(row.shutdown_required),
      retestRequired: Boolean(row.retest_required),
      laborPrice: (row.labor_price as string | null) ?? null,
      materialsPrice: (row.materials_price as string | null) ?? null,
      deadline: (row.deadline as string | null) ?? null,
    };
    const list = itemsByProposal.get(row.proposal_id as number) ?? [];
    list.push(item);
    itemsByProposal.set(row.proposal_id as number, list);
  }
  return (rows as Row[]).map((row) => ({
    id: row.id as number,
    unitId: (row.unit_id as number | null) ?? null,
    client: (row.client as CorrectiveProposal["client"]) ?? null,
    title: row.title as string,
    status: row.status as CorrectiveProposal["status"],
    notes: (row.notes as string | null) ?? null,
    laborPrice: (row.labor_price as string | null) ?? null,
    materialsPrice: (row.materials_price as string | null) ?? null,
    deadline: (row.deadline as string | null) ?? null,
    items: itemsByProposal.get(row.id as number) ?? [],
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
    createdByName: (row.created_by_name as string | null) ?? null,
  }));
}

export async function loadLinkedEntities(): Promise<LinkedEntity[]> {
  const rows = (await query(
    `SELECT le.group_key, le.name, le.joint_minutes, le.min_technicians,
            COALESCE(array_agg(un.id ORDER BY un.sort_order, un.id)
                     FILTER (WHERE un.id IS NOT NULL), '{}') AS unit_ids
       FROM linked_entities le
       LEFT JOIN units un ON un.linked_group = le.group_key AND un.active = TRUE
      GROUP BY le.group_key, le.name, le.joint_minutes, le.min_technicians
      ORDER BY le.name ASC`,
  )) as Row[];
  return rows.map((row) => ({
    key: row.group_key as string,
    name: row.name as string,
    jointMinutes:
      row.joint_minutes === null ? null : Number(row.joint_minutes),
    minTechnicians:
      row.min_technicians === null ? null : Number(row.min_technicians),
    unitIds: (row.unit_ids as number[] | null) ?? [],
  }));
}
