import { cleanText } from "./http";
import type { ClientKind } from "./types";

export interface UnitInput {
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
  minTechnicians: number | null;
  linkedGroup: string | null;
  bestTime: string | null;
  contactName: string | null;
  contactPhone: string | null;
  notes: string | null;
  active: boolean;
}

/** Valida o corpo de criação/edição de unidade. Devolve erro legível ou os dados. */
export function parseUnitInput(
  body: Record<string, unknown>,
): { data: UnitInput } | { error: string } {
  const name = cleanText(body.name, 160);
  const address = cleanText(body.address, 300);
  const city = cleanText(body.city, 120);
  const routeGroup = cleanText(body.routeGroup, 120);
  const client = body.client === "rede-b" ? "rede-b" : body.client === "rede-a" ? "rede-a" : null;

  if (!name) return { error: "Informe o nome da unidade/cliente." };
  if (!client) return { error: "Informe se é Rede A ou Rede B." };
  if (!address) return { error: "Informe o endereço." };
  if (!city) return { error: "Informe a cidade." };
  if (!routeGroup) return { error: "Informe o grupo de rota." };

  const frequencyMonths = Number(body.frequencyMonths ?? 1);
  if (!Number.isInteger(frequencyMonths) || frequencyMonths < 1 || frequencyMonths > 24) {
    return { error: "A frequência precisa ser de 1 a 24 meses." };
  }

  let serviceMinutes: number | null = null;
  if (body.serviceMinutes !== null && body.serviceMinutes !== undefined && body.serviceMinutes !== "") {
    serviceMinutes = Number(body.serviceMinutes);
    if (!Number.isInteger(serviceMinutes) || serviceMinutes < 0 || serviceMinutes > 24 * 60) {
      return { error: "O tempo de atendimento precisa ser em minutos (0 a 1440)." };
    }
  }

  let minTechnicians: number | null = null;
  if (body.minTechnicians !== null && body.minTechnicians !== undefined && body.minTechnicians !== "") {
    minTechnicians = Number(body.minTechnicians);
    if (!Number.isInteger(minTechnicians) || minTechnicians < 1 || minTechnicians > 20) {
      return { error: "A equipe mínima precisa ser de 1 a 20 técnicos." };
    }
  }

  return {
    data: {
      name,
      client,
      legalName: cleanText(body.legalName, 300),
      cnpj: cleanText(body.cnpj, 30),
      address,
      city,
      routeGroup,
      routeNote: cleanText(body.routeNote, 300),
      frequencyMonths,
      serviceType: cleanText(body.serviceType, 160),
      serviceMinutes,
      minTechnicians,
      linkedGroup: cleanText(body.linkedGroup, 80),
      bestTime: cleanText(body.bestTime, 80),
      contactName: cleanText(body.contactName, 120),
      contactPhone: cleanText(body.contactPhone, 40),
      notes: cleanText(body.notes, 1000),
      active: body.active !== false,
    },
  };
}

export function unitInputParams(data: UnitInput): unknown[] {
  return [
    data.name,
    data.client,
    data.legalName,
    data.cnpj,
    data.address,
    data.city,
    data.routeGroup,
    data.routeNote,
    data.frequencyMonths,
    data.serviceType,
    data.serviceMinutes,
    data.minTechnicians,
    data.linkedGroup,
    data.bestTime,
    data.contactName,
    data.contactPhone,
    data.notes,
    data.active,
  ];
}
