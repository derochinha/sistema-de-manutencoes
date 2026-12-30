# COMECE AQUI — continuidade do Sistema de Manutenções

> Para o próximo agente de IA ou humano que assumir este projeto.
> Esta é a **cópia pública de portfólio, com dados fictícios de
> exemplo** (Rede A / Rede B), feita de forma "vibe coded" sob
> direção de **Misael Rocha, Líder de Operações Técnicas da Jumper
> Elétrica**. A versão real de uso interno roda separada, com os
> dados verdadeiros — nada de dados reais nesta cópia.

## Carimbo de versão desta entrega

- Data: **2026-12-30**
- Commit deste repositório público: `661b127d4e1f32d13ba479ed18801360fb5afffe`

Confira se o código recebido bate com o carimbo e com o topo do
`CHANGELOG.md`. **A cada mudança relevante, atualize este carimbo**,
o `docs/HANDOFF.md` e o `CHANGELOG.md`.

## Leia nesta ordem

1. `docs/COMECE-AQUI.md` — este arquivo.
2. `docs/HANDOFF.md` — escopo, estado atual e regras.
3. `docs/ARQUITETURA.md` — stack, estrutura, como rodar e deploy.
4. `docs/MODELO-DE-DADOS.md` — tabelas e migrações idempotentes.
5. `docs/API.md` (+ `docs/openapi.yaml`) — endpoints e exportações.
6. `docs/NORMAS.md` — **base de conhecimento de normas**: catálogo
   CBMMG/MG, regras, revogadas, citações dos POPs, mapa serviço →
   normas, divergências, verificação de 29/12/2026 e rito de
   atualização (PDFs fora dos repos/zip).
7. `docs/INTEGRACAO-JP.md` — como agregar este sistema ao JP
   Gestão de Negócios como módulo **Manutenções** (grupo Gestão &
   Qualidade): identidade do módulo, modo embutido oficial (padrão sem
   barra lateral; `?embed=0` volta ao standalone),
   tokens de tema, rotas/API e decisões em aberto para a empresa.
8. `CHANGELOG.md` — histórico datado das entregas.

## Estado atual em resumo (2026-12-29)

- Sistema web de **gestão** de manutenções preventivas (alarme e
  combate a incêndio): painel do mês, agenda mensal editável com
  planejamento automático, unidades e rotas, mapa interativo
  Leaflet + OpenStreetMap, quadro imprimível A3 com mapa com ruas,
  planejamento imprimível A4, exportação Google Agenda (.ics),
  pendências, controle do relatório do RT, exportação JSON/CSV e
  login próprio.
- Interface em **Tailwind CSS v4**, no padrão visual do sistema
  interno da empresa (sidebar escura, topbar clara com busca
  Ctrl+K, cartões de indicadores).

## Decisões e regras vigentes

1. **Escopo de gestão**: a execução de campo (checklist, fotos,
   GPS, assinaturas) fica na ferramenta oficial de execução da
   empresa; este sistema planeja e controla, sem duplicar.
2. **Relatórios de alarme e de casa de bombas sempre separados.**
3. **Agenda entre a primeira e a segunda semana do mês** (primeiros 10 dias úteis), ~4 unidades/dia,
   capacidade só como número de colaboradores (sem nomes).
4. **Horário comercial**: visitas entre 8h e 16h24, almoço
   12h–13h; o automático nunca agenda fora disso.
5. **Unidades pesadas** (muitos dispositivos) caem em dias com
   menos unidades.
6. **Mapa gratuito Leaflet + OpenStreetMap**, sem chave; rotas
   abrem no Google Maps. Atribuição do OSM sempre visível.
7. **Nunca apagar registros**; migrações idempotentes que só
   preenchem onde está vazio.
8. **Dados fictícios nesta cópia** — nenhum cliente, endereço ou
   documento real.
9b. **Normas CBMMG/MG** (2026-12-29, `docs/NORMAS.md`): só ITs do
    CBMMG (MG); ITs 19/20/22/36 revogadas, nunca como regra vigente;
    registrar IT, item, edição e portaria; nunca valores de
    NBR/NFPA de memória; RT confirma aplicabilidade antes de
    laudo/POP/proposta; conferir a fonte oficial trimestralmente.
9. **Regenerar a agenda pergunta sobre os ajustes manuais**
   (2026-12-29): havendo itens manuais no mês, o sistema confirma
   se o usuário quer manter ou descartar antes de regenerar (modal
   na tela; API exige `manualMode`, 409 sem modo). Nada manual é
   apagado automaticamente.

## Dados

O pacote de handoff (`npm run handoff`) leva código + documentação
+ seed de exemplo. O conteúdo atual de um banco (visitas,
pendências, agenda) só vem pelo **Exportar dados (JSON)** de um
administrador logado, anexado ao pacote.

## Prompt pronto para colar no outro agente

```text
Você vai assumir o Sistema de Manutenções (Next.js + React +
TypeScript + Tailwind v4, Postgres, Vercel), sistema de gestão de
manutenções preventivas de alarme e combate a incêndio. Antes de
mexer: leia docs/COMECE-AQUI.md, docs/HANDOFF.md,
docs/ARQUITETURA.md, docs/MODELO-DE-DADOS.md, docs/API.md,
docs/NORMAS.md (base de conhecimento de normas) e CHANGELOG.md;
confira o carimbo de versão; e me reporte o estado
atual, as regras vigentes e as pendências. Regras que não se
revertem sem aprovação: escopo de gestão (execução de campo é de
outra ferramenta), relatórios de alarme e bombas separados, agenda
entre a primeira e a segunda semana ~4 unidades/dia sem nomes, visitas entre 8h e
16h24 com almoço, unidades pesadas em dias leves, mapa Leaflet +
OpenStreetMap gratuito, nunca apagar registros. A cada mudança,
atualize HANDOFF, CHANGELOG e o carimbo de versão.
```

- Revisão de 2026-12-29: agenda no celular abre em lista por dia (calendário a um toque, células com pontos de status sem nomes espremidos); limpeza de redundâncias e acessibilidade básica (foco visível, alvos ≥44px).
