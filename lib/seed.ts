import type { ClientKind } from "./types";

export interface SeedUnit {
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
  contactName: string | null;
  contactPhone: string | null;
  notes: string | null;
  lat: number | null;
  lng: number | null;
  heavy: boolean;
  /** Tempo de atendimento cadastrado (min); null = média do tipo. */
  serviceMinutes: number | null;
  /** Par vinculado (mesmo endereço/ida): sempre no mesmo dia. */
  linkedGroup: string | null;
}

/**
 * Cadastros de exemplo (dados fictícios) para demonstrar o sistema.
 * Na versão de uso real, estes registros são substituídos pelas
 * unidades verdadeiras da operação.
 */
function exemplo(
  name: string,
  client: ClientKind,
  address: string,
  city: string,
  routeGroup: string,
  routeNote: string,
  frequencyMonths = 1,
): SeedUnit {
  return {
    name,
    client,
    legalName: null,
    cnpj: null,
    address,
    city,
    routeGroup,
    routeNote,
    frequencyMonths,
    serviceType: SERVICE_TYPES[name] ?? null,
    contactName: null,
    contactPhone: null,
    notes: null,
    lat: COORDS[name]?.[0] ?? null,
    lng: COORDS[name]?.[1] ?? null,
    heavy: HEAVY_UNITS.includes(name),
    serviceMinutes: EXCLUSIVE_UNITS.includes(name)
      ? EXCLUSIVE_SERVICE_MINUTES
      : null,
    linkedGroup: LINKED_GROUPS[name] ?? null,
  };
}

const BH = "Belo Horizonte/MG";

/** Unidades pesadas fictícias de exemplo (muitos dispositivos). */
export const HEAVY_UNITS = ["Unidade Pampulha", "Shopping Modelo", "Unidade Centro"];

/** Casos exclusivos fictícios com tempo médio próprio de 4h (240 min),
 * espelhando as médias informadas em 2026-12-30. */
export const EXCLUSIVE_UNITS = [
  "Galpão Logístico Alfa",
  "Galpão Logístico Beta",
  "Unidade Pampulha",
  "Shopping Modelo",
];
export const EXCLUSIVE_SERVICE_MINUTES = 240;

/** Par vinculado fictício: os dois galpões ficam na mesma via e
 * ocorrem sempre no mesmo dia, na mesma ida — o planejamento nunca
 * separa os dois. */
export const LINKED_GROUPS: Record<string, string> = {
  "Galpão Logístico Alfa": "galpoes",
  "Galpão Logístico Beta": "galpoes",
};

/** Nome exibido da entidade vinculada inicial (editável na tela). */
export const LINKED_ENTITY_NAMES: Record<string, string> = {
  "galpoes": "Galpões Alfa + Beta (mesma via)",
};

/** Tipos de serviço fictícios de exemplo. */
export const SERVICE_TYPES: Record<string, string> = {
  "Unidade Centro": "Casa de Bombas + Central de Alarme",
  "Unidade Savassi": "Apenas Central de Alarme",
  "Unidade Lourdes": "Apenas Casa de Bombas",
  "Unidade Pampulha": "Casa de Bombas + Central de Alarme",
  "Unidade Venda Nova": "Casa de Bombas + Central de Alarme",
  "Unidade Eldorado": "Apenas Casa de Bombas",
  "Unidade Barreiro": "Apenas Casa de Bombas",
  "Galpão Logístico Alfa": "Casa de Bombas + Central de Alarme",
  "Galpão Logístico Beta": "Apenas Central de Alarme",
  "Shopping Modelo": "Casa de Bombas + Central de Alarme",
  "Hospital Modelo": "Portas Corta-Fogo",
};

/** Coordenadas fictícias de exemplo, coerentes com os bairros citados. */
const COORDS: Record<string, [number, number]> = {
  "Unidade Centro": [-19.92, -43.94],
  "Unidade Savassi": [-19.935, -43.933],
  "Unidade Lourdes": [-19.93, -43.95],
  "Unidade Pampulha": [-19.855, -43.97],
  "Unidade Venda Nova": [-19.82, -43.95],
  "Unidade Eldorado": [-19.94, -44.03],
  "Unidade Barreiro": [-19.975, -44.01],
  "Galpão Logístico Alfa": [-19.856, -44.064],
  "Galpão Logístico Beta": [-19.857, -44.06],
  "Shopping Modelo": [-19.95, -43.94],
  "Hospital Modelo": [-19.981, -43.945],
};



export const SEED_UNITS: SeedUnit[] = [
  // Rede A — rota Centro
  exemplo("Unidade Centro", "rede-a", "Av. Exemplo, 1000", BH, "Centro", "≈40 min ida/volta à sede"),
  exemplo("Unidade Savassi", "rede-a", "Rua Fictícia, 200", BH, "Centro", "≈40 min ida/volta à sede"),
  exemplo("Unidade Lourdes", "rede-a", "Rua Modelo, 300", BH, "Centro", "≈40 min ida/volta à sede"),

  // Rede A — rota Norte
  exemplo("Unidade Pampulha", "rede-a", "Av. Demonstração, 4000", BH, "Norte", "≈1h ida/volta à sede"),
  exemplo("Unidade Venda Nova", "rede-a", "Rua Ilustrativa, 500", BH, "Norte", "≈1h ida/volta à sede"),

  // Rede A — rota Oeste
  exemplo("Unidade Eldorado", "rede-a", "Av. Amostra, 600", "Contagem/MG", "Oeste", "≈50 min ida/volta à sede"),
  exemplo("Unidade Barreiro", "rede-a", "Rua Protótipo, 700", BH, "Oeste", "≈50 min ida/volta à sede"),

  // Rede B — clientes avulsos
  exemplo("Galpão Logístico Alfa", "rede-b", "Rod. Exemplo, km 10", "Contagem/MG", "Contagem", "Fazer junto com o Galpão Beta, na mesma via"),
  exemplo("Galpão Logístico Beta", "rede-b", "Rod. Exemplo, km 11", "Contagem/MG", "Contagem", "Fazer junto com o Galpão Alfa, na mesma via"),
  exemplo("Shopping Modelo", "rede-b", "Av. Fictícia, 1700", BH, "Zona Sul", "Visita trimestral", 3),
  // Cliente fictício de portas corta-fogo (mensal; tempo em branco,
  // estimativa declarada do tipo: 2h, 1 técnico).
  exemplo("Hospital Modelo", "rede-b", "Alameda Exemplo, 217, Bairro Modelo", "Nova Lima/MG", "Nova Lima · Bairro Modelo", "≈1h ida/volta à sede (aproximado)"),
];

/** Equipe técnica de exemplo (editável na tela da agenda). */
