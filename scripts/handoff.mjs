#!/usr/bin/env node
/**
 * Gera o pacote de portabilidade (handoff) do Sistema de Manutenções:
 * código-fonte + docs + (se houver banco acessível) snapshot JSON dos dados.
 *
 * Uso:
 *   npm run handoff
 *   node scripts/handoff.mjs --out /caminho/pacote.zip
 *   DATABASE_URL=postgres://... npm run handoff   # inclui dados/snapshot.json
 *
 * Nunca inclui node_modules, .next, .env* (exceto .env.example),
 * senhas ou hashes de usuários.
 */
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const outArg = args.includes("--out") ? args[args.indexOf("--out") + 1] : null;
const today = new Date().toISOString().slice(0, 10);
const out = resolve(outArg ?? join(root, `sistema-manutencoes-handoff-${today}.zip`));

const EXCLUDE_DIRS = new Set(["node_modules", ".next", ".git"]);
const EXCLUDE_FILES = new Set(["tsconfig.tsbuildinfo", "next-env.d.ts"]);

function collect(dir, acc = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!EXCLUDE_DIRS.has(entry.name)) collect(join(dir, entry.name), acc);
    } else {
      if (EXCLUDE_FILES.has(entry.name)) continue;
      if (entry.name.startsWith(".env") && entry.name !== ".env.example") continue;
      if (/handoff-.*\.(zip|tar\.gz)$/.test(entry.name)) continue;
      acc.push(join(dir, entry.name));
    }
  }
  return acc;
}

async function snapshot() {
  const url =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING;
  if (!url) return null;
  let pg;
  try {
    pg = await import("pg");
  } catch {
    console.warn("Aviso: pacote 'pg' não instalado; snapshot de dados pulado.");
    return null;
  }
  const isLocal = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url);
  const client = new pg.default.Client({
    connectionString: url,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });
  await client.connect();
  try {
    const tables = {
      units: "SELECT * FROM units ORDER BY sort_order, id",
      visits: "SELECT * FROM visits ORDER BY visit_date, id",
      pendencies: "SELECT * FROM pendencies ORDER BY created_at, id",
      agendaItems: "SELECT * FROM agenda_items ORDER BY planned_date, id",
      users: "SELECT id, name, email, is_admin, created_at FROM users ORDER BY id",
      appMeta: "SELECT key, value FROM app_meta ORDER BY key",
    };
    const data = { exportedAt: new Date().toISOString(), system: "sistema-de-manutencoes", version: 1 };
    for (const [name, sql] of Object.entries(tables)) {
      data[name] = (await client.query(sql)).rows;
    }
    return data;
  } finally {
    await client.end().catch(() => undefined);
  }
}

const staging = mkdtempSync(join(tmpdir(), "handoff-"));
const packageDir = join(staging, "sistema-de-manutencoes");
mkdirSync(packageDir, { recursive: true });

const files = collect(root);
for (const file of files) {
  const dest = join(packageDir, relative(root, file));
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(file, dest);
}

let includedData = false;
try {
  const data = await snapshot();
  if (data) {
    mkdirSync(join(packageDir, "dados"), { recursive: true });
    writeFileSync(join(packageDir, "dados", "snapshot.json"), JSON.stringify(data, null, 2));
    includedData = true;
  }
} catch (error) {
  console.warn(`Aviso: snapshot de dados falhou (${error.message}); pacote só com código+docs.`);
}
if (!includedData) {
  console.warn(
    "Aviso: sem DATABASE_URL acessível — pacote gerado só com código + docs. " +
      "Para incluir os dados, defina DATABASE_URL ou use o botão Exportar dados (JSON) no sistema.",
  );
}

writeFileSync(
  join(packageDir, "PACOTE.md"),
  [
    "# Pacote de portabilidade — Sistema de Manutenções",
    "",
    `Gerado em ${today}.`,
    "",
    "Comece por `docs/COMECE-AQUI.md` (ordem de leitura, carimbo de versão, regras e prompt pronto) e depois `docs/HANDOFF.md`.",
    includedData
      ? "Inclui `dados/snapshot.json` com o estado de gestão (sem senhas/hashes)."
      : "Não inclui snapshot de dados (banco não acessível na geração). Anexe o Exportar dados (JSON) baixado como admin — ver docs/COMECE-AQUI.md.",
    "Não contém segredos nem node_modules; rode `npm install` no destino.",
    "",
  ].join("\n"),
);

mkdirSync(dirname(out), { recursive: true });
rmSync(out, { force: true });
const isTar = out.endsWith(".tar.gz") || out.endsWith(".tgz");
const result = isTar
  ? spawnSync("tar", ["-czf", out, "-C", staging, "sistema-de-manutencoes"], { stdio: "inherit" })
  : spawnSync("zip", ["-qr", out, "sistema-de-manutencoes"], { cwd: staging, stdio: "inherit" });
rmSync(staging, { recursive: true, force: true });
if (result.status !== 0) {
  console.error(`Falha ao gerar o pacote (código ${result.status}). 'zip'/'tar' disponível?`);
  process.exit(1);
}
const kb = Math.round(statSync(out).size / 1024);
console.log(`Pacote gerado: ${out} (${kb} KB, ${files.length} arquivos${includedData ? " + snapshot de dados" : ", sem dados"})`);
