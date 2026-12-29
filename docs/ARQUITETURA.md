# Arquitetura — Sistema de Manutenções

Atualizado em 2026-12-29. Ver também `docs/HANDOFF.md`.

## Stack

- **Next.js 16** (App Router, TypeScript, React 19) — uma única
  aplicação: interface + API routes no mesmo processo.
- **PostgreSQL** via driver `pg` (sem ORM; SQL direto e parametrizado).
- **Tailwind CSS v4** (`@tailwindcss/postcss`, config em
  `postcss.config.mjs`): classes utilitárias no JSX; o tema em
  `app/globals.css` (`@theme inline`) aponta para as variáveis de
  identidade no `:root` (grafite, vermelho/laranja de alarme), então
  trocar as variáveis recolore o sistema. Primitivas compartilhadas
  (`.btn`, `.badge`, `.field`, `.card`, `.segmented`) ficam em
  `@layer components` com `@apply`. As folhas de impressão
  (quadro A3 e planejamento A4, `body[data-print]`) seguem em CSS
  comum dedicado no mesmo arquivo. Ícones em SVG inline. Visual leve (respiro, sombras/bordas suaves);
  calendário da agenda com prévia das unidades do dia (chips com
  status, "+N" no celular). Unidades pesadas (`heavy` no cadastro:
  unidades marcadas como pesadas) pesam mais na carga da agenda automática.
  Horário comercial das visitas em `lib/schedule.ts` (expediente
  07:00–16:24, visitas 08:00–16:24, almoço 12:00–13:00 ajustável):
  agenda e folha impressa mostram início/término estimados por
  período e alertam término após 16:24; o automático concentra na
  primeira semana (primeiros 5 dias úteis, ~4 unidades/dia) e
  transborda o mínimo para os dias úteis seguintes — nunca depois
  do dia 15 — antes de estourar o horário. Exportação para Google
  Agenda em `lib/calendar.ts` (.ics do mês + link por rota, sem
  OAuth; foto do mês, reimportar quando mudar). Regenerar o mês com
  ajustes manuais pede confirmação (manter/descartar/cancelar; API
  exige `manualMode`, 409 sem modo — nada manual é apagado sem
  escolha explícita).
  Layout no padrão do JP Gestão de Negócios (sistema interno da
  Jumper): sidebar escura + topbar clara no desktop, barra inferior
  no celular; navegação por estado em `app/page.tsx` (painel,
  agenda, unidades, pendências), sem rotas novas.
- Node ≥ 20.

Produção atual roda na Vercel com Supabase, mas nada no código é
específico deles: qualquer host Node + Postgres serve (VPS, container,
outra nuvem).

## Estrutura de pastas

```
app/
  page.tsx            tela principal (painel, lista, abas)
  layout.tsx          metadata, título, theme-color
  globals.css         tema Tailwind + primitivas + folhas de impressão
  icon.svg            favicon (marca de chama)
  apple-icon.png      ícone tela inicial iOS
  api/                endpoints (ver docs/API.md)
components/
  Agenda.tsx          agenda mensal (calendário, lista, edição)
  Nonconformities.tsx área de NCs + listas de relatórios/propostas
  NcForm.tsx          formulário de NC
  ReportBuilder.tsx   confecção do relatório técnico
  PrintReport.tsx     folha A4 do relatório (modelo de exemplo)
  ProposalGuide.tsx   guia de proposta corretiva
  PrintProposal.tsx   folha A4 do guia de proposta
  PrintBoard.tsx      folha imprimível mapa + checklist
  UnitsMap.tsx        mapa interativo Leaflet + OpenStreetMap
  PrintPlan.tsx       folha imprimível do planejamento mensal
  print.ts            escolhe qual folha imprime (body[data-print])
  UnitDetail.tsx      detalhe da unidade (visitas, pendências, RT)
  UnitForm.tsx        cadastro/edição de unidade
  UsersPanel.tsx      gestão de usuários (admin)
  AuthScreens.tsx     login e primeiro acesso
  BrandMark.tsx       marca (chama) — trocar pela logo oficial aqui
  api.ts              fetch autenticado do front
lib/
  db.ts               pool Postgres, schema e migrações idempotentes, seed
  seed.ts             cadastros iniciais e tipos de serviço
  state.ts            leitura do estado (unidades, NCs, relatórios, propostas)
  company.ts          identificação da empresa nos relatórios
  nc.ts               labels/ciclo da NC e textos padrão do relatório
  nc-seed.ts          carga inicial de NCs (backfill idempotente)
  nc-input.ts         validação de NC/relatório/proposta
  report-db.ts        persistência do relatório (+ RT da visita)
  proposal-db.ts      persistência do guia (+ status das NCs)
  agenda.ts           regras e geração do planejamento automático
  calendar.ts         exportação Google Agenda (.ics + link por rota)
  map.ts              cores/status do mapa e imagem p/ impressão (tiles OSM)
  schedule.ts         horário comercial/CLT e horários estimados
  agenda-db.ts        leitura da agenda e capacidade
  agenda-input.ts     validação de entrada da agenda
  auth.ts             senha (scrypt), sessão (cookie HMAC)
  http.ts             helpers de API (auth, erros, validação)
  routes.ts           sede, links de rota/WhatsApp, situação da unidade
  export.ts           exportação JSON/CSV
  types.ts            tipos compartilhados
  unit-input.ts       validação de entrada de unidade
scripts/
  handoff.mjs         gera o pacote de portabilidade (.zip)
docs/                 esta documentação
```

## Fluxo de dados

- O front busca `GET /api/state` (usuário, unidades com visitas e
  pendências, NCs, relatórios e propostas) e
  `GET /api/agenda?month=AAAA-MM` ao abrir a agenda.
- Toda escrita vai para as API routes, que validam sessão e entrada e
  gravam no Postgres. Não há estado de negócio só no navegador.
- Status (visitada no mês, atrasada, próximo vencimento) são **derivados**
  na leitura a partir de visitas/agenda — nunca gravados em duplicidade.
- Impressões são geradas no navegador a partir dos dados já carregados
  (CSS `@media print`, páginas nomeadas A3/A4).
- **Mapa**: Leaflet + tiles do OpenStreetMap (gratuito, sem chave;
  Google Maps embutido exigiria chave com faturamento — decisão do
  Misael em 2026-12-29 de usar a opção gratuita; rotas abrem no
  Google Maps). Na tela, `components/UnitsMap.tsx` carrega o Leaflet
  só no navegador (import dinâmico) com marcadores por
  agrupamento/status. No quadro impresso, o botão gera antes uma
  imagem PNG montando a grade de tiles OSM em canvas
  (`generatePrintMapImage` em `lib/map.ts`, marcadores numerados,
  sede ★, atribuição OSM) e só então imprime; se os tiles falharem,
  usa o esquemático SVG de lat/lng. A folha usa layout em float com
  dimensões explícitas da imagem/SVG — o flex anterior fazia o
  Chrome colapsar a coluna do mapa na prévia de impressão.

## Autenticação

- E-mail + senha. Hash **scrypt** com salt por usuário.
- Sessão: cookie `httpOnly` assinado com HMAC-SHA256 usando
  `AUTH_SECRET`, validade de 30 dias, `secure` em produção.
- Sem cadastro público: se não há usuários, o primeiro acesso cria o
  administrador; depois só admin cria usuários (`/api/users`).
- APIs de dados exigem sessão; gestão de usuários e exportação exigem
  admin.

## Variáveis de ambiente (só nomes — valores ficam no host)

| Variável | Obrigatória | Uso |
|---|---|---|
| `DATABASE_URL` | sim* | URL de conexão do Postgres |
| `POSTGRES_URL` / `POSTGRES_PRISMA_URL` / `POSTGRES_URL_NON_POOLING` | alternativa | nomes criados pela integração do Supabase na Vercel; qualquer uma serve |
| `AUTH_SECRET` | sim | segredo de assinatura da sessão (≥16 caracteres; use 32+) |
| `NODE_ENV` | automática | `production` liga cookie `secure` |

Sem banco ou sem `AUTH_SECRET`, as APIs respondem 503 com mensagem clara
de configuração, sem vazar detalhes internos.

TLS: para Postgres hospedado o driver usa TLS sem verificar a cadeia
(poolers apresentam certificado próprio); local/`sslmode=disable`
desliga. Ver `lib/db.ts`.

## Rodar local

```bash
npm install
cp .env.example .env.local   # preencha DATABASE_URL e AUTH_SECRET
npm run dev                  # http://localhost:3000
```

Na primeira requisição as tabelas são criadas e os cadastros iniciais
semeados automaticamente (idempotente — ver `docs/MODELO-DE-DADOS.md`).
Abra o sistema e crie a conta de administrador no primeiro acesso.

Verificações: `npm run typecheck` e `npm run build`.

## Deploy (genérico)

Qualquer ambiente com Node ≥ 20 e Postgres acessível:

```bash
npm ci
npm run build
DATABASE_URL=... AUTH_SECRET=... npm start   # porta 3000 por padrão
```

- Coloque um proxy HTTPS na frente (a sessão usa cookie `secure` em
  produção).
- Faça backup do Postgres pelo provedor; a exportação JSON
  (`GET /api/export`) serve como cópia lógica do estado de gestão.
- Na Vercel: conectar o banco (Supabase/Neon) injeta as variáveis
  `POSTGRES_*`; defina `AUTH_SECRET` e faça deploy do código.

## Portabilidade

`npm run handoff` gera `sistema-manutencoes-handoff-<data>.zip` com
código + docs e, se `DATABASE_URL` estiver acessível, `dados/snapshot.json`
(sem senhas/hashes). Nunca inclui `node_modules`, `.next` nem `.env*`
(exceto `.env.example`).
