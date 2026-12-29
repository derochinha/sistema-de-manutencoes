# 🔥 Sistema de Manutenções

> **Projeto vibe coded.** Este sistema foi criado por mim, Misael Rocha, em
> parceria com uma IA: eu descrevi o problema, as regras do meu trabalho e
> fui testando e ajustando em conversa; a IA escreveu o código. Faz parte
> do meu portfólio do que construo com IA — sem fingir que digitei cada
> linha.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-3ecf8e?logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-black?logo=vercel)

Sou **Líder de Operações Técnicas** na **Jumper Elétrica**, empresa de
sistemas de alarme e combate a incêndio. Este é o sistema web que uso
para gerir as manutenções preventivas nas unidades dos nossos clientes,
espalhadas pela região metropolitana de Belo Horizonte: quais unidades
já foram visitadas no mês, quais estão vencendo, as pendências de cada
visita e a melhor rota para atender cada grupo de unidades.

> Nesta versão pública, os cadastros são **dados fictícios de exemplo**
> (redes e unidades inventadas). A versão de uso real roda com os dados
> verdadeiros da operação, em repositório privado.

## Escopo: gestão × execução

Este sistema é a camada de **gestão** (planejamento, agenda, rotas,
vencimentos, pendências e prazos). A **execução** — checklist de campo,
fotos, assinaturas e relatório de campo — fica no **Produttivo**,
ferramenta oficial da empresa. Aqui a visita é um **espelho de gestão**:
data, referência/link do relatório de campo e controle de status/prazo
do relatório do responsável técnico (RT), sem redigitar a execução.
Essa fronteira foi uma decisão de projeto: um app de campo novo teria
curva de aprendizado prejudicial às operações.

## O que ele faz

- **Não conformidades, relatório e proposta**: rastreio de NCs
  (restritiva/não restritiva, ciclo até reteste ok), relatório
  técnico por unidade+sistema (A4, NCs + 5W2H) e guia de proposta
  corretiva a partir das NCs abertas, com dados de exemplo.
- **Painel do mês**: feitas/total, visitadas, faltam/vencidas,
  pendências abertas e relatórios do RT pendentes.
- **Unidades agrupadas por rota**, com filtro por cliente, busca e
  detalhe completo (endereço, tipo de serviço, contato, histórico,
  pendências).
- **Rotas no Google Maps** por agrupamento e por unidade, com envio
  pelo **WhatsApp** e cópia de link.
- **Agenda mensal** flexível e editável, com planejamento automático:
  - concentra as manutenções **entre a primeira e a segunda semana
    do mês** (primeiros 10 dias úteis), mirando **~4 unidades/dia**;
  - **horário comercial/CLT**: visitas só dentro da janela do
    expediente, com almoço fora da conta — o automático nunca agenda
    fora do horário e mostra início/término estimados por período;
  - capacidade por **nº de colaboradores** (parâmetro, sem nomes),
    unidades com muitos dispositivos distribuídas em dias mais leves,
    feriados nacionais fora, periodicidades diferentes por unidade e
    ao regenerar, o sistema pergunta se mantém ou descarta os
    ajustes manuais do mês;
  - **calendário com prévia** das unidades de cada dia (status em chips).
- **Google Agenda**: exportação do mês em **.ics** e link
  "Adicionar ao Google Agenda" por rota/dia.
- **Impressão**: quadro de rotas com mapa com ruas do OpenStreetMap (A3 paisagem) e
  folha de planejamento mensal (A4 paisagem), independentes.
- **Exportações** JSON/CSV para integração e pacote de portabilidade
  (`npm run handoff`), com documentação pensada para outro humano ou
  agente de IA assumir o projeto.
- **Normas na base interna** (sem tela): catálogo CBMMG/MG (ITs 01–45, só
  metadados) com busca/filtros, lei/decreto, NBR/NFPA por tema, mapa
  serviço → normas e verificação de atualidade; sugestões por
  sistema no campo "normas" das NCs e do relatório
  ([`docs/NORMAS.md`](docs/NORMAS.md)).
- **Login próprio** (sem cadastro público; administrador cria os
  usuários) e interface responsiva do celular ao desktop no padrão visual do
  sistema interno da empresa (sidebar escura, topbar clara com busca
  Ctrl+K, cartões de indicadores).

## Tecnologias

| Tecnologia | Uso no sistema | % |
|---|---|---|
| **TypeScript (TS/TSX)** | Aplicação inteira: telas, APIs, regras da agenda, banco/migrações | ████████████████ 79.2% |
| **Markdown (docs)** | HANDOFF, arquitetura, modelo de dados, API, changelog e este README | ██ 8.6% |
| **CSS (Tailwind v4)** | Tema/identidade, primitivas e folhas de impressão A3/A4 | █ 6.7% |
| **JSON/YAML (config)** | package.json, tsconfig e OpenAPI da API | █ 3.4% |
| **JavaScript** | Config do PostCSS e script do pacote de handoff | █ 1.7% |
| **Outros** | `.env.example` e `.gitignore` | █ 0.3% |
| **SVG** | Ícone da aba (chama sobre grafite) | █ 0.1% |

_Método: linhas dos arquivos versionados deste repositório (código-fonte,
docs e configuração), excluindo `node_modules`, `.next`,
`package-lock.json`, binários e gerados. SQL não aparece como arquivo
próprio: o schema e as migrações idempotentes vivem em `lib/db.ts`
(TypeScript)._

Stack: **Next.js 16** (App Router) + **React 19** + **TypeScript**,
**Tailwind CSS v4** (tema sobre variáveis CSS de identidade; folhas de
impressão em CSS comum dedicado), **Leaflet + OpenStreetMap** (mapa interativo e na impressão,
gratuito e sem chave; rotas abrem no Google Maps), **PostgreSQL** (Supabase em produção,
via `pg`), deploy na **Vercel**, autenticação própria (senha com
**scrypt** + salt, cookie de sessão `httpOnly` assinado com **HMAC**).

## Rodar local (com os dados de exemplo)

Pré-requisitos: Node.js 20+ e um Postgres acessível.

```bash
npm install
cp .env.example .env.local   # preencha as variáveis abaixo
npm run dev                  # http://localhost:3000
```

Variáveis de ambiente (só os nomes):

| Variável | Para quê |
|---|---|
| `DATABASE_URL` | Conexão Postgres (ou as `POSTGRES_*` da integração Supabase na Vercel) |
| `AUTH_SECRET` | Segredo de assinatura do cookie de sessão (32+ caracteres aleatórios) |

Na primeira requisição as tabelas são criadas e os cadastros de exemplo
semeados automaticamente. Sem usuários no banco, o primeiro acesso cria
o administrador; depois só o admin cria usuários.

## Comandos

```bash
npm run dev         # desenvolvimento
npm run build       # build de produção
npm run start       # sobe o build
npm run typecheck   # checagem de tipos
npm run handoff     # pacote de portabilidade .zip (código + docs [+ dados])
```

## Estrutura e documentação

```
app/          páginas e rotas de API (App Router)
components/   interface (agenda, detalhe, impressão, usuários…)
lib/          regras de negócio (agenda, horário comercial, calendário,
              seed, banco/migrações, auth, exportação)
docs/         HANDOFF (entrada), arquitetura, modelo de dados, API, normas
scripts/      pacote de handoff
```

Comece por [`docs/HANDOFF.md`](docs/HANDOFF.md) — escopo, estado, regras
e decisões — e veja [`CHANGELOG.md`](CHANGELOG.md) para o histórico de
entregas. O sistema roda em qualquer host Node + Postgres, não só
Vercel/Supabase.
