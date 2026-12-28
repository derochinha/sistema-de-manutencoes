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
  contactName: string | null;
  contactPhone: string | null;
  notes: string | null;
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
    contactName: null,
    contactPhone: null,
    notes: null,
  };
}

const BH = "Belo Horizonte/MG";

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
];
