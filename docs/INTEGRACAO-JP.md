# Integração ao JP Gestão de Negócios — módulo Manutenções

> Decisão de Misael em 2026-12-30, a partir do print do Painel AGM:
> o Sistema de Manutenções provavelmente será **agregado ao sistema
> principal da Jumper Elétrica (JP Gestão de Negócios)** como
> subsistema. Este documento descreve o que já está preparado no
> código e o que a empresa precisa decidir para a integração.
> **Não presumimos a tecnologia do sistema principal** além do que o
> print mostra (sidebar em grupos, breadcrumb, busca Ctrl+K,
> relógio BH-MG, KPIs, performance, analítico de riscos).

## Identidade do módulo (já no código)

- Grupo no host: **Gestão & Qualidade** → módulo **Manutenções**.
- Breadcrumb: `Gestão & Qualidade / Manutenções / <tela>`.
- Telas (subitens do módulo, nesta ordem): Painel de Manutenções,
  Agenda mensal, Unidades e rotas, Não conformidades, Pendências.
- Nomes centralizados em `lib/module.ts` (`MODULE`, `MODULE_SCREENS`):
  trocar grupo/nome do módulo é editar um arquivo.
- Deep link por tela: `?view=painel|agenda|unidades|ncs|pendencias`
  (a navegação interna mantém o parâmetro atualizado).

## Modo embutido oficial (padrão desde 2026-12-30)

Misael testou o modo embutido (`?embed=1`) e aprovou: o sistema
funciona **oficialmente assim, por padrão, sem barra lateral nem
topbar próprias** — só o conteúdo do módulo, com navegação interna
(abas no desktop, barra inferior no celular) e busca/alertas/sair
compactos. É o formato em que ele será agregado ao JP Gestão.

- Padrão (sem parâmetro, inclusive em iframe): embutido.
- `?embed=0` volta temporariamente ao standalone com o chrome
  completo (sidebar/topbar), persistido na sessão; `?embed=1`
  desfaz e volta ao padrão embutido.

Impressões, exportações e regras de negócio são as mesmas nos
dois modos. A impressão da agenda mensal traz o **mapa de rotas**
das unidades planejadas do mês sozinho na primeira página e, a
partir da segunda, a agenda no modelo antigo de controle mensal.

## Tema: claro, escuro e sistema (já no código)

O módulo acompanha os **três modos do sistema principal**: claro,
escuro e sistema (segue o `prefers-color-scheme` do aparelho, ao
vivo). Seletor na barra do módulo e no login; preferência salva em
`localStorage` (`jp-theme`); script inline em `app/layout.tsx`
aplica o tema antes da primeira pintura, sem flash. O host define
o modo ao embutir de duas formas: `?theme=claro|escuro|sistema`
na URL ou `postMessage({ type: "jp-theme", mode }, origem)` —
útil quando o usuário troca o tema no JP Gestão com o módulo já
aberto. Implementação em `lib/theme.ts` +
`components/ThemeToggle.tsx`; `data-theme-mode` guarda a escolha e
`data-theme` (light|dark) o tema resolvido. Impressões são sempre
claras no papel, mesmo com o tema escuro na tela.

Todas as cores vivem nos **tokens** de `app/globals.css` (`:root`:
`--bg`, `--surface`, `--ink`, `--sidebar`, `--alarm`, `--ok`,
`--warn`, `--info`, `--kpi-*`, `--risk-*`, raio e sombra) e o tema
do Tailwind aponta para eles. Para casar com o host, basta
sobrescrever os tokens com os valores oficiais do JP Gestão —
nenhum componente tem cor própria. Logo oficial: hoje é a marca
desenhada em `components/BrandMark.tsx`; trocar pelo arquivo
oficial quando a empresa enviar.

## O que o host fornece × o que o módulo mantém

| Responsabilidade | Host (JP Gestão) | Módulo Manutenções |
|---|---|---|
| Sidebar, topbar, breadcrumb geral | ✔ | só com `?embed=0` (standalone temporário) |
| Identidade visual/tokens | valores oficiais | consome os tokens |
| Usuário logado | a definir (SSO) | login próprio hoje |
| Agenda, unidades, NCs, relatórios, propostas | — | ✔ (banco próprio) |
| Execução de campo | — | Produttivo (fora dos dois) |
| Normas | — | base interna (`docs/NORMAS.md`) |

## Rotas e API do módulo

- Página única do módulo: `/` (telas via `?view=`).
- API REST própria em `/api/*` — ver `docs/API.md` e
  `docs/openapi.yaml`. Todas exigem sessão do módulo hoje.
- Exportações: `GET /api/export` (JSON, admin) e
  `GET /api/export?format=csv`; agenda `.ics` em
  `GET /api/agenda/export?month=AAAA-MM`.

## Variáveis de ambiente

Somente nomes (valores nunca em documento): `DATABASE_URL` (ou
`POSTGRES_URL`/`POSTGRES_PRISMA_URL`/`POSTGRES_URL_NON_POOLING`) e
`AUTH_SECRET`. Ver `.env.example` e `docs/ARQUITETURA.md`.

## Decisões em aberto para a empresa

1. **Forma de agregação**: iframe do módulo atual, rota dentro do
   JP Gestão servindo este código, ou reescrita das telas na stack
   do host reaproveitando API/banco? O modo embutido cobre a
   primeira sem retrabalho.
2. **Autenticação/SSO**: o módulo mantém login próprio (e-mail/
   senha, admin cria usuários) ou passa a confiar na sessão do JP
   Gestão? Se SSO: como o host entrega identidade e papel
   (admin × usuário) — token assinado, cookie compartilhado,
   cabeçalho interno?
3. **Banco de dados**: continua Postgres próprio do módulo ou migra
   para o banco do sistema principal? Migrações são idempotentes e
   o export JSON admin é o caminho de transferência dos dados vivos.
4. **Domínio/rota**: subdomínio próprio, caminho no domínio do host
   (ex.: `/manutencoes`) ou interno à rede?
5. **Identidade oficial**: logo, cores e fonte oficiais do JP
   Gestão para fechar os tokens de tema.
6. **Permissões**: quem no JP Gestão enxerga o módulo e quem é
   admin dele (usuários, exportações)?
7. **Notificações**: o sino do host deve receber os alertas do
   módulo (RT vencendo, NC restritiva antiga, agenda inviável) ou
   cada sistema mantém os seus?
