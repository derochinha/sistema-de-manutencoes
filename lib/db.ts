import { Pool, type PoolClient } from "pg";
import {
  EXCLUSIVE_SERVICE_MINUTES,
  EXCLUSIVE_UNITS,
  HEAVY_UNITS,
  LINKED_ENTITY_NAMES,
  LINKED_GROUPS,
  SEED_UNITS,
  SERVICE_TYPES,
} from "./seed";
import { NC_SEED_MARKER, SEED_NONCONFORMITIES } from "./nc-seed";
import { generatePlanInTx } from "./agenda";

/**
 * Configuração do ambiente. O sistema só funciona com uma URL de Postgres
 * e AUTH_SECRET definidos; sem eles, as APIs respondem com uma mensagem
 * clara de configuração (sem vazar detalhes internos).
 *
 * A URL pode vir de DATABASE_URL (Neon e afins) ou das variáveis que a
 * integração do Supabase cria na Vercel (POSTGRES_URL e variantes).
 */
function databaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    undefined
  );
}

export function isConfigured(): boolean {
  const secret = process.env.AUTH_SECRET ?? "";
  return Boolean(databaseUrl()) && secret.length >= 16;
}

export class ConfigError extends Error {
  constructor() {
    super("Sistema ainda não configurado.");
    this.name = "ConfigError";
  }
}

let pool: Pool | null = null;

function getPool(): Pool {
  if (!isConfigured()) throw new ConfigError();
  if (pool) return pool;

  const rawUrl = databaseUrl() as string;
  const isLocal = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(rawUrl);
  const sslDisabled = /sslmode=disable/.test(rawUrl);

  // O sslmode da URL (ex.: sslmode=require do Supabase) faz o pg verificar
  // a cadeia inteira e rejeitar o certificado do pooler. Removemos o
  // parâmetro e controlamos o TLS pela opção ssl abaixo.
  let url = rawUrl;
  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.delete("sslmode");
    parsed.searchParams.delete("uselibpqcompat");
    url = parsed.toString();
  } catch {
    // URL fora do padrão: usa como veio.
  }

  pool = new Pool({
    connectionString: url,
    // Bancos hospedados (Neon e afins) exigem TLS; Postgres local, não.
    ssl: isLocal || sslDisabled ? false : { rejectUnauthorized: false },
    max: 5,
  });
  return pool;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS units (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  client TEXT NOT NULL CHECK (client IN ('rede-a', 'rede-b')),
  legal_name TEXT,
  cnpj TEXT,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  route_group TEXT NOT NULL,
  route_note TEXT,
  frequency_months INTEGER NOT NULL DEFAULT 1 CHECK (frequency_months >= 1),
  service_type TEXT,
  service_minutes INTEGER CHECK (service_minutes IS NULL OR service_minutes >= 0),
  best_time TEXT,
  contact_name TEXT,
  contact_phone TEXT,
  notes TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS visits (
  id SERIAL PRIMARY KEY,
  unit_id INTEGER NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  visit_date DATE NOT NULL,
  notes TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pendencies (
  id SERIAL PRIMARY KEY,
  unit_id INTEGER NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  visit_id INTEGER REFERENCES visits(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

-- Espelho de gestão da visita (fronteira com o Produttivo, 2026-12-29):
-- a execução fica no Produttivo; aqui guardamos só a referência ao
-- relatório de campo e o controle de prazo/status do relatório do RT.
ALTER TABLE visits ADD COLUMN IF NOT EXISTS produttivo_ref TEXT;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS rt_report_status TEXT NOT NULL DEFAULT 'pendente';
ALTER TABLE visits ADD COLUMN IF NOT EXISTS rt_report_due DATE;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS rt_report_sent_at TIMESTAMPTZ;

ALTER TABLE units ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
ALTER TABLE units ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;
-- Unidade pesada (muitos dispositivos): agenda distribui com menos
-- unidades no dia da vistoria.
ALTER TABLE units ADD COLUMN IF NOT EXISTS heavy BOOLEAN NOT NULL DEFAULT FALSE;
-- Par vinculado (2026-12-30): unidades com o mesmo linked_group são
-- sempre agendadas juntas, no mesmo dia (mesmo endereço/ida).
ALTER TABLE units ADD COLUMN IF NOT EXISTS linked_group TEXT;
-- Equipe mínima própria por unidade (exceção editável na tela);
-- null = regra do tipo de serviço.
ALTER TABLE units ADD COLUMN IF NOT EXISTS min_technicians INTEGER;
-- Entidade vinculada / visita única configurável (2026-12-30):
-- unidades do mesmo linked_group são basicamente a mesma entidade;
-- a visita única contabiliza para todos os cadastros, com tempo
-- conjunto e equipe mínima editáveis pelo responsável, sem código.
CREATE TABLE IF NOT EXISTS linked_entities (
  group_key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  joint_minutes INTEGER,
  min_technicians INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agenda_items (
  id SERIAL PRIMARY KEY,
  unit_id INTEGER NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  planned_date DATE NOT NULL,
  period TEXT NOT NULL DEFAULT 'manha' CHECK (period IN ('manha', 'tarde')),
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('auto', 'manual')),
  notes TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tabela antiga de colaboradores nomeados, dormente: o nº de
-- colaboradores virou só um parâmetro de capacidade da agenda
-- (app_meta 'agenda_available_collaborators'), sem nomes na tela.
CREATE TABLE IF NOT EXISTS collaborators (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE agenda_items
  ADD COLUMN IF NOT EXISTS collaborator_id INTEGER
  REFERENCES collaborators(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT
);

-- Técnicos disponíveis por dia da agenda (2026-12-30): editável dia
-- a dia (falta/férias/atestado); sem registro, vale a capacidade
-- padrão do mês (app_meta 'agenda_available_collaborators').
CREATE TABLE IF NOT EXISTS agenda_day_capacity (
  planned_date DATE PRIMARY KEY,
  technicians INTEGER NOT NULL CHECK (technicians >= 0 AND technicians <= 20),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Não conformidades (NC): rastreio de gestão ligado à unidade (e
-- opcionalmente à visita). Código sequencial por unidade + sistema;
-- relatórios de bombas e de alarme sempre separados.
CREATE TABLE IF NOT EXISTS nonconformities (
  id SERIAL PRIMARY KEY,
  unit_id INTEGER NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  visit_id INTEGER REFERENCES visits(id) ON DELETE SET NULL,
  code_number INTEGER NOT NULL,
  system TEXT NOT NULL CHECK (system IN ('bombas', 'alarme', 'portas')),
  classification TEXT NOT NULL DEFAULT 'nao-restritiva'
    CHECK (classification IN ('restritiva', 'nao-restritiva')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  impact TEXT,
  norms TEXT,
  recommendation TEXT,
  materials TEXT,
  location TEXT,
  owner TEXT,
  status TEXT NOT NULL DEFAULT 'aberta'
    CHECK (status IN ('aberta', 'em-proposta', 'proposta-enviada',
                      'aprovada', 'corrigida', 'fechada', 'reaberta')),
  identified_date DATE NOT NULL DEFAULT CURRENT_DATE,
  target_date DATE,
  corrected_date DATE,
  recurring BOOLEAN NOT NULL DEFAULT FALSE,
  source TEXT,
  shutdown_required BOOLEAN NOT NULL DEFAULT FALSE,
  retest_required BOOLEAN NOT NULL DEFAULT FALSE,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (unit_id, system, code_number)
);

-- Relatórios técnicos do RT (modelo da Jumper): um por unidade +
-- sistema, nunca combinando bombas e alarme. Textos editáveis
-- guardados com o relatório; NCs incluídas em report_ncs.
CREATE TABLE IF NOT EXISTS technical_reports (
  id SERIAL PRIMARY KEY,
  unit_id INTEGER NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  visit_id INTEGER REFERENCES visits(id) ON DELETE SET NULL,
  system TEXT NOT NULL CHECK (system IN ('bombas', 'alarme', 'portas')),
  status TEXT NOT NULL DEFAULT 'rascunho'
    CHECK (status IN ('rascunho', 'enviado')),
  report_date DATE NOT NULL DEFAULT CURRENT_DATE,
  author_name TEXT,
  classification TEXT,
  introduction TEXT NOT NULL DEFAULT '',
  objective TEXT NOT NULL DEFAULT '',
  norms TEXT NOT NULL DEFAULT '',
  procedures TEXT NOT NULL DEFAULT '',
  considerations TEXT NOT NULL DEFAULT '',
  conclusion TEXT NOT NULL DEFAULT '',
  certifications TEXT NOT NULL DEFAULT '',
  sent_at TIMESTAMPTZ,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS report_ncs (
  report_id INTEGER NOT NULL REFERENCES technical_reports(id) ON DELETE CASCADE,
  nc_id INTEGER NOT NULL REFERENCES nonconformities(id) ON DELETE CASCADE,
  PRIMARY KEY (report_id, nc_id)
);

-- Guia/proposta de manutenção corretiva gerado das NCs abertas.
-- unit_id nulo = proposta por cliente (client preenchido).
CREATE TABLE IF NOT EXISTS corrective_proposals (
  id SERIAL PRIMARY KEY,
  unit_id INTEGER REFERENCES units(id) ON DELETE CASCADE,
  client TEXT,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'rascunho'
    CHECK (status IN ('rascunho', 'enviada', 'aprovada', 'recusada')),
  notes TEXT,
  labor_price TEXT,
  materials_price TEXT,
  deadline TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS proposal_items (
  id SERIAL PRIMARY KEY,
  proposal_id INTEGER NOT NULL REFERENCES corrective_proposals(id) ON DELETE CASCADE,
  nc_id INTEGER NOT NULL REFERENCES nonconformities(id) ON DELETE CASCADE,
  sequence INTEGER NOT NULL DEFAULT 0,
  scope TEXT NOT NULL,
  materials TEXT,
  shutdown_required BOOLEAN NOT NULL DEFAULT FALSE,
  retest_required BOOLEAN NOT NULL DEFAULT FALSE,
  labor_price TEXT,
  materials_price TEXT,
  deadline TEXT,
  UNIQUE (proposal_id, nc_id)
);

CREATE INDEX IF NOT EXISTS idx_nc_unit ON nonconformities(unit_id, system, status);
CREATE INDEX IF NOT EXISTS idx_reports_unit ON technical_reports(unit_id, system);
CREATE INDEX IF NOT EXISTS idx_agenda_date ON agenda_items(planned_date);
CREATE INDEX IF NOT EXISTS idx_visits_unit ON visits(unit_id, visit_date DESC);
CREATE INDEX IF NOT EXISTS idx_pendencies_unit ON pendencies(unit_id, status);
`;

let readyPromise: Promise<void> | null = null;

/**
 * Garante tabelas criadas e os cadastros iniciais inseridos.
 * Idempotente: roda uma vez por processo; o seed só entra se a tabela
 * de unidades estiver vazia, então nunca duplica em execuções seguintes.
 * Um advisory lock evita corrida entre instâncias serverless na estreia.
 */
export function ensureDb(): Promise<void> {
  if (!readyPromise) {
    readyPromise = (async () => {
      const client = await getPool().connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(727001)");
        await client.query(SCHEMA_SQL);

        const { rows } = await client.query<{ count: string }>(
          "SELECT COUNT(*)::text AS count FROM units",
        );
        if (Number(rows[0].count) === 0) {
          for (const [index, unit] of SEED_UNITS.entries()) {
            await client.query(
              `INSERT INTO units
                 (name, client, legal_name, cnpj, address, city, route_group,
                  route_note, frequency_months, service_type, contact_name,
                  contact_phone, notes, sort_order, lat, lng, heavy,
                  service_minutes, linked_group)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
              [
                unit.name,
                unit.client,
                unit.legalName,
                unit.cnpj,
                unit.address,
                unit.city,
                unit.routeGroup,
                unit.routeNote,
                unit.frequencyMonths,
                unit.serviceType,
                unit.contactName,
                unit.contactPhone,
                unit.notes,
                index,
                unit.lat,
                unit.lng,
                unit.heavy,
                unit.serviceMinutes,
                unit.linkedGroup,
              ],
            );
          }
        }
        // Backfill de coordenadas dos cadastros conhecidos (idempotente):
        // só preenche onde ainda está vazio, sem sobrescrever ajustes.
        for (const unit of SEED_UNITS) {
          if (unit.lat !== null && unit.lng !== null) {
            await client.query(
              "UPDATE units SET lat = $1, lng = $2 WHERE name = $3 AND (lat IS NULL OR lng IS NULL)",
              [unit.lat, unit.lng, unit.name],
            );
          }
        }
        // Backfill dos tipos de serviço de exemplo, uma única vez
        // (marcador próprio): só preenche onde está vazio.
        const serviceTypesSeeded = await client.query(
          "SELECT key FROM app_meta WHERE key = 'service_types_exemplo_v1'",
        );
        if (!serviceTypesSeeded.rows.length) {
          for (const [name, serviceType] of Object.entries(SERVICE_TYPES)) {
            await client.query(
              `UPDATE units SET service_type = $1
                WHERE name = $2
                  AND (service_type IS NULL OR btrim(service_type) = '')`,
              [serviceType, name],
            );
          }
          await client.query(
            "INSERT INTO app_meta (key, value) VALUES ('service_types_exemplo_v1', 'done') ON CONFLICT (key) DO NOTHING",
          );
        }
        // Unidades pesadas de exemplo (muitos dispositivos), uma
        // única vez.
        const heavySeeded = await client.query(
          "SELECT key FROM app_meta WHERE key = 'heavy_units_2026_12_29'",
        );
        if (!heavySeeded.rows.length) {
          for (const name of HEAVY_UNITS) {
            await client.query("UPDATE units SET heavy = TRUE WHERE name = $1", [name]);
          }
          await client.query(
            "INSERT INTO app_meta (key, value) VALUES ('heavy_units_2026_12_29', 'done') ON CONFLICT (key) DO NOTHING",
          );
        }
        // Tempos médios de 2026-12-30: casos exclusivos com 4h
        // cadastradas uma única vez, só onde está vazio, sem
        // sobrescrever edição manual posterior.
        const exclusiveTimesSeeded = await client.query(
          "SELECT key FROM app_meta WHERE key = 'exclusive_service_minutes_2026_12_30'",
        );
        if (!exclusiveTimesSeeded.rows.length) {
          for (const name of EXCLUSIVE_UNITS) {
            await client.query(
              "UPDATE units SET service_minutes = $1 WHERE name = $2 AND service_minutes IS NULL",
              [EXCLUSIVE_SERVICE_MINUTES, name],
            );
          }
          await client.query(
            "INSERT INTO app_meta (key, value) VALUES ('exclusive_service_minutes_2026_12_30', 'done') ON CONFLICT (key) DO NOTHING",
          );
        }
        // Par vinculado (2026-12-30): unidades do mesmo endereço
        // ocorrem sempre no mesmo dia. Backfill uma única vez, só
        // onde está vazio, sem sobrescrever edição manual.
        const linkedSeeded = await client.query(
          "SELECT key FROM app_meta WHERE key = 'linked_groups_2026_12_30'",
        );
        if (!linkedSeeded.rows.length) {
          for (const [name, linkedGroup] of Object.entries(LINKED_GROUPS)) {
            await client.query(
              "UPDATE units SET linked_group = $1 WHERE name = $2 AND (linked_group IS NULL OR btrim(linked_group) = '')",
              [linkedGroup, name],
            );
          }
          await client.query(
            "INSERT INTO app_meta (key, value) VALUES ('linked_groups_2026_12_30', 'done') ON CONFLICT (key) DO NOTHING",
          );
        }
        // Entidade vinculada padrão para cada linked_group existente:
        // tempo conjunto inicial = maior tempo individual cadastrado
        // (premissa editável na tela — a visita única contabiliza
        // para todos, não é a soma), equipe mínima 2. Idempotente:
        // nunca sobrescreve edição do responsável.
        for (const [groupKey, entityName] of Object.entries(LINKED_ENTITY_NAMES)) {
          await client.query(
            `INSERT INTO linked_entities (group_key, name, joint_minutes, min_technicians)
             SELECT $1, $2, MAX(service_minutes), 2 FROM units WHERE linked_group = $1
             ON CONFLICT (group_key) DO NOTHING`,
            [groupKey, entityName],
          );
        }
        await client.query(
          `INSERT INTO linked_entities (group_key, name, joint_minutes, min_technicians)
           SELECT linked_group, linked_group, MAX(service_minutes), 2
             FROM units
            WHERE linked_group IS NOT NULL AND btrim(linked_group) <> ''
            GROUP BY linked_group
           ON CONFLICT (group_key) DO NOTHING`,
        );
        // Portas corta-fogo como sistema próprio de NC/relatório
        // (2026-12-30): amplia o CHECK das tabelas existentes sem
        // misturar com bombas/alarme. Idempotente.
        await client.query(`
          DO $$
          BEGIN
            ALTER TABLE nonconformities DROP CONSTRAINT IF EXISTS nonconformities_system_check;
            ALTER TABLE nonconformities ADD CONSTRAINT nonconformities_system_check
              CHECK (system IN ('bombas', 'alarme', 'portas'));
            ALTER TABLE technical_reports DROP CONSTRAINT IF EXISTS technical_reports_system_check;
            ALTER TABLE technical_reports ADD CONSTRAINT technical_reports_system_check
              CHECK (system IN ('bombas', 'alarme', 'portas'));
          EXCEPTION WHEN duplicate_object THEN NULL;
          END $$`);
        // Hospital Modelo (2026-12-30): portas corta-fogo mensal. Insere
        // uma única vez, só se ainda não existir (por nome), sem
        // duplicar em reexecução; marcador evita recriar se removido.
        const lateSeeded = await client.query(
          "SELECT key FROM app_meta WHERE key = 'hospital_modelo_2026_12_30'",
        );
        if (!lateSeeded.rows.length) {
          const lateUnit = SEED_UNITS.find((u) => u.name === "Hospital Modelo");
          if (lateUnit) {
            const existing = await client.query(
              "SELECT id FROM units WHERE lower(name) = lower($1)",
              [lateUnit.name],
            );
            if (!existing.rows.length) {
              await client.query(
                `INSERT INTO units
                   (name, client, legal_name, cnpj, address, city, route_group,
                    route_note, frequency_months, service_type, contact_name,
                    contact_phone, notes, sort_order, lat, lng, heavy,
                    service_minutes, linked_group)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,
                         COALESCE((SELECT MAX(sort_order) + 1 FROM units), 23),
                         $14,$15,$16,$17,$18)`,
                [
                  lateUnit.name, lateUnit.client, lateUnit.legalName,
                  lateUnit.cnpj, lateUnit.address, lateUnit.city,
                  lateUnit.routeGroup, lateUnit.routeNote,
                  lateUnit.frequencyMonths, lateUnit.serviceType,
                  lateUnit.contactName, lateUnit.contactPhone,
                  lateUnit.notes, lateUnit.lat, lateUnit.lng,
                  lateUnit.heavy, lateUnit.serviceMinutes,
                  lateUnit.linkedGroup,
                ],
              );
            }
          }
          await client.query(
            "INSERT INTO app_meta (key, value) VALUES ('hospital_modelo_2026_12_30', 'done') ON CONFLICT (key) DO NOTHING",
          );
        }
        // Replanejamento de janeiro/2027 com a lógica de horário
        // comercial (v4, 2026-12-29): visitas dentro de 08:00–16:24
        // com almoço 12:00–13:00; substitui itens automáticos e
        // preserva manuais, uma única vez.
        const seededV4 = await client.query(
          "SELECT key FROM app_meta WHERE key = 'agenda_seed_2027_01_v4'",
        );
        if (!seededV4.rows.length) {
          await generatePlanInTx(client, 2027, 1, null, "2026-12-29");
          await client.query(
            "INSERT INTO app_meta (key, value) VALUES ('agenda_seed_2027_01_v4', 'done') ON CONFLICT (key) DO NOTHING",
          );
        }
        // Replanejamento de janeiro/2027 com a regra das unidades
        // pesadas (v3, 2026-12-29): substitui itens automáticos e
        // preserva manuais, uma única vez.
        const seededV3 = await client.query(
          "SELECT key FROM app_meta WHERE key = 'agenda_seed_2027_01_v3'",
        );
        if (!seededV3.rows.length) {
          await generatePlanInTx(client, 2027, 1, null, "2026-12-29");
          await client.query(
            "INSERT INTO app_meta (key, value) VALUES ('agenda_seed_2027_01_v3', 'done') ON CONFLICT (key) DO NOTHING",
          );
        }
        // Planejamento de janeiro/2027, uma única vez por versão:
        // a v1 espalhava pelo mês inteiro com colaboradores nomeados;
        // a v2 (correção de 2026-12-28) replaneja tudo na primeira
        // quinzena, sem nomes, preservando itens manuais. O marcador
        // em app_meta evita repetir em reinícios seguintes.
        const seeded = await client.query(
          "SELECT key FROM app_meta WHERE key = 'agenda_seed_2027_01_v2'",
        );
        if (!seeded.rows.length) {
          await generatePlanInTx(client, 2027, 1, null, "2026-12-28");
          await client.query(
            "INSERT INTO app_meta (key, value) VALUES ('agenda_seed_2027_01_v2', 'done') ON CONFLICT (key) DO NOTHING",
          );
          await client.query(
            "INSERT INTO app_meta (key, value) VALUES ('agenda_seed_2027_01', 'done') ON CONFLICT (key) DO NOTHING",
          );
        }
        // Replanejamento de janeiro/2027 concentrando na primeira
        // semana, ~4 unidades/dia (v5, 2026-12-29): substitui itens
        // automáticos e preserva manuais, uma única vez. Fica depois
        // das versões anteriores para ser o estado final também em
        // banco novo.
        const seededV5 = await client.query(
          "SELECT key FROM app_meta WHERE key = 'agenda_seed_2027_01_v5'",
        );
        if (!seededV5.rows.length) {
          await generatePlanInTx(client, 2027, 1, null, "2026-12-29");
          await client.query(
            "INSERT INTO app_meta (key, value) VALUES ('agenda_seed_2027_01_v5', 'done') ON CONFLICT (key) DO NOTHING",
          );
        }
        // Replanejamento de janeiro/2027 (v6): substitui itens
        // automáticos e preserva manuais, uma única vez. Fica por
        // último para ser o estado final também em banco novo.
        const seededV6 = await client.query(
          "SELECT key FROM app_meta WHERE key = 'agenda_seed_2027_01_v6'",
        );
        if (!seededV6.rows.length) {
          await generatePlanInTx(client, 2027, 1, null, "2026-12-29");
          await client.query(
            "INSERT INTO app_meta (key, value) VALUES ('agenda_seed_2027_01_v6', 'done') ON CONFLICT (key) DO NOTHING",
          );
        }
        // Carga inicial de NCs de exemplo (dados fictícios): insere uma única vez, só o que ainda não
        // existir (unidade + sistema + código), sem duplicar nem
        // apagar nada; o marcador evita recriar se forem removidas.
        const ncSeeded = await client.query(
          "SELECT key FROM app_meta WHERE key = $1",
          [NC_SEED_MARKER],
        );
        if (!ncSeeded.rows.length) {
          for (const nc of SEED_NONCONFORMITIES) {
            const unit = await client.query<{ id: number }>(
              "SELECT id FROM units WHERE name = $1 ORDER BY id LIMIT 1",
              [nc.unitName],
            );
            if (!unit.rows.length) continue;
            await client.query(
              `INSERT INTO nonconformities
                 (unit_id, code_number, system, classification, title,
                  description, impact, norms, recommendation, materials,
                  location, owner, status, identified_date, recurring,
                  source, shutdown_required, retest_required)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'aberta',
                       $13,$14,$15,$16,$17)
               ON CONFLICT (unit_id, system, code_number) DO NOTHING`,
              [
                unit.rows[0].id,
                nc.codeNumber,
                nc.system,
                nc.classification,
                nc.title,
                nc.description,
                nc.impact,
                nc.norms,
                nc.recommendation,
                nc.materials,
                nc.location,
                nc.owner,
                nc.identifiedDate,
                nc.recurring,
                nc.source,
                nc.shutdownRequired,
                nc.retestRequired,
              ],
            );
          }
          await client.query(
            "INSERT INTO app_meta (key, value) VALUES ($1, 'done') ON CONFLICT (key) DO NOTHING",
            [NC_SEED_MARKER],
          );
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        readyPromise = null; // permite tentar de novo na próxima requisição
        throw error;
      } finally {
        client.release();
      }
    })();
  }
  return readyPromise;
}

export async function query<T extends Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  await ensureDb();
  const result = await getPool().query(text, params as never[]);
  return result.rows as T[];
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  await ensureDb();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
