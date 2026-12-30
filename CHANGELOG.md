# CHANGELOG — Sistema de Manutenções

Histórico resumido das entregas. **Mantenha atualizado**: a cada mudança
relevante, adicione uma entrada datada no topo (o que mudou e por quê).

## 2026-12-30 (7)

- **Filtro em tempo real na agenda** (Misael, 2026-12-30):
  filtrar por cliente (chips), unidade e/ou busca, combinável e
  fácil de limpar, atualiza na hora calendário, lista por dia,
  contagens, horários estimados e alertas — sem recarregar nem
  regenerar o planejamento. O filtro ativo governa também a
  impressão mensal (substitui o seletor "Imprimir" por cliente).
  Função geral, para qualquer cliente/unidade atual e futuro.
- **Planejamento anual**: vista Anual na agenda com os 12 meses de
  cada unidade conforme a periodicidade — ✓ realizada (visita
  confirmada), ○ planejada (agenda mensal já gerada, data exata),
  ◌ projetada (janela da primeira/segunda semana, sem inventar dia
  exato) e — sem visita prevista. Filtros em tempo real também
  aqui; qualquer cliente/unidade em poucos toques. Projeção em
  `lib/annual.ts`, itens do ano via `GET /api/agenda?year=AAAA`.
- **Impressão anual**: mapa de rotas do filtro na primeira página
  + tabela do ano a partir da segunda (filtrado: detalhe mês ×
  visita por unidade, com cabeçalho do cliente; geral: matriz
  unidade × mês), A4 paisagem, papel claro mesmo em tema escuro,
  sem página em branco (modo "annual" em `components/print.ts`).

## 2026-12-30 (6)

- **Novo tipo de serviço “Portas Corta-Fogo”** (Misael,
  2026-12-30): tipo próprio, sem misturar com alarme/bombas —
  NCs e relatórios aceitam o sistema `portas` (textos padrão e
  sugestões de normas próprias, editáveis). Padrão inicial
  declarado: **1 técnico** e tempo em branco com **estimativa
  conservadora de 2h** na agenda até o tempo real ser informado;
  tempo/equipe individuais editáveis no cadastro.
- **Novo cliente mensal**: **Hospital Modelo** (cliente fictício equivalente), manutenção de portas
  corta-fogo, agrupamento próprio, seed/backfill idempotente sem
  duplicar. Quantidade de portas, contato, CNPJ e tempo não
  informados — em branco/editáveis, nada inventado.
- **Impressão do planejamento por cliente**: na agenda, seletor
  “Imprimir” (todos ou um cliente) no mesmo modelo — mapa de
  rotas do cliente na primeira página + planejamento a partir da
  segunda — além da impressão geral existente.
- **Simulação janeiro/2027** (capacidade 2, visita única de 4h,
  novo cliente incluído): todas as manutenções fictícias cabem na
  janela até o dia 15, tudo até 16:24, sem aviso. Banco só muda
  ao regenerar na tela (com confirmação de manuais); o novo
  cadastro entra por backfill idempotente.

## 2026-12-30 (5)

- **Correção da lógica de agendamento** (Misael, 2026-12-30):
  **alarme apenas também exige 2 técnicos** (um aciona os
  dispositivos enquanto o outro monitora a central); equipe mínima
  final: bombas+alarme 2, alarme apenas 2, bombas apenas 1 —
  premissa antiga de alarme=1 removida da tela e dos docs.
- **Entidade vinculada / visita única configurável, sem código**:
  os dois galpões fictícios do mesmo endereço são basicamente a mesma entidade, então a **visita única
  contabiliza para ambos** os cadastros (histórico/vencimento dos
  dois; relatórios de alarme e bombas continuam separados).
  Painel **“Exceções e vínculos”** (unidades/administração) cria,
  edita e desvincula entidades, com **tempo conjunto editável**
  (padrão inicial: maior tempo individual, 4h — premissa editável,
  não é 4h+4h) e **equipe mínima da visita editável** (padrão 2).
  **Tempo individual e equipe mínima próprios** por unidade no
  cadastro, prevalecendo sobre as médias do tipo. Novos casos
  excepcionais se resolvem na tela, sem agente nem código.
- **Fallback**: quando a visita única não for possível (técnicos
  insuficientes, tempo conjunto fora do horário comercial), o
  planejamento separa em dias diferentes e avisa que separou e por
  quê, sem gerar revisita; edição manual livre com alerta.
  Export JSON inclui `linked_entities` e os tempos/equipes.
- **Simulação janeiro/2027** (capacidade 2, visita única de 4h):
  todas as manutenções fictícias cabem na janela até o dia 15,
  tudo até 16:24, sem aviso. Banco só muda ao regenerar na tela
  (com confirmação de manuais).

## 2026-12-30 (4)

- **Modos de tema claro/escuro/sistema**, como o sistema principal
  (JP Gestão): seletor na barra do módulo (e no login), preferência
  salva, modo sistema seguindo o `prefers-color-scheme` ao vivo,
  tema escuro completo nos tokens (cartões, tabelas, formulários,
  mapa com tiles escuros, estados com símbolo além da cor), sem
  flash ao carregar (script inline pré-pintura) e host podendo
  definir o modo por `?theme=claro|escuro|sistema` ou postMessage
  `{ type: "jp-theme", mode }` (docs/INTEGRACAO-JP.md). Impressões
  continuam claras no papel.
- **Impressão da agenda mensal no modelo antigo**: mapa de rotas
  sozinho na primeira página e, a partir da segunda, a agenda de
  controle mensal como antes (cabeçalho, dias, unidades, horários,
  técnicos, marcações), sem página em branco — formato confirmado
  por Misael em 2026-12-30 (mapa por rota multiplicaria folhas
  para o mesmo mês).

## 2026-12-30 (3)

- **Barra superior do módulo sem corte nem rolagem lateral**
  (print enviado por Misael: "Não conformid…" cortado e barra
  exigindo rolar para direita/esquerda): abas com rótulos curtos
  (Painel, Agenda, Unidades, NCs, Pendências — nome completo no
  título/aria-label), padding enxuto e selo de contagem compacto;
  busca flexível que encolhe (atalho Ctrl K só em telas largas);
  sino sempre visível; usuário compacto (avatar, nome completo só
  em telas largas). Sem `overflow-x` na barra em nenhuma largura;
  no celular/tablet continua a barra inferior, sem duplicar.
  De quebra: barra inferior de 6 para 5 colunas (sobrava uma
  vazia) e relógio da topbar standalone só em telas largas.

## 2026-12-30 (2)

- **Modo embutido oficial**: Misael aprovou a interface sem barra
  lateral e o sistema passou a funcionar assim por padrão — só o
  conteúdo do módulo, abas no desktop, barra inferior no celular,
  busca (Ctrl+K), alertas e sair compactos; administração/exportações
  acessíveis em Unidades e rotas. `?embed=0` volta temporariamente
  ao standalone com sidebar/topbar (persistido na sessão).
- **Impressão da agenda mensal**: corrigida a primeira página em
  branco (a folha A4 aninhada na tela gerava uma página padrão A3
  vazia antes; agora a folha vive em portal direto no body, como
  relatório/proposta, e a shell não força altura de tela no papel).
  Nesse lugar, a primeira página passou a ser o **mapa de rotas**
  das unidades planejadas do mês (mapa com ruas OpenStreetMap,
  esquemático sem internet, legenda por agrupamento com as datas),
  seguido das páginas do planejamento.

## 2026-12-30

- **Interface no padrão do Painel AGM + adaptação a subsistema do
  JP Gestão** (print enviado por Misael em 2026-12-30; o sistema de
  manutenções provavelmente será agregado ao sistema principal):
  sidebar com grupo expansível **Gestão & Qualidade → Manutenções**
  e subitens, breadcrumb `Gestão & Qualidade / Manutenções / <tela>`,
  painel "Painel de Manutenções — KPIs de Gestão" com cartões KPI
  (rótulo colorido em caixa alta, número, legenda e barra de
  progresso com percentual real, sem meta inventada), painel
  **Performance da Operação** (mês, por cliente, RT enviados, NCs
  corrigidas) e **Analítico de Riscos** com alertas reais
  (vencidas, NC restritiva antiga, equipe mínima na agenda, RT no
  prazo limite, itens atrasados, propostas/pendências em aberto),
  botão vermelho de exportar mapa/quadro (PDF). **Modo embutido**
  preparado: `?embed=1` ou iframe oculta sidebar/topbar/barra
  inferior próprias e mantém só o conteúdo do módulo com abas
  internas; `?view=` faz deep link por tela; identidade do módulo
  em `lib/module.ts` e tokens de tema centralizados em
  `app/globals.css`. Guia de agregação e decisões em aberto para a
  empresa (forma de integração, SSO, banco, rota, identidade
  oficial, permissões, notificações) em `docs/INTEGRACAO-JP.md`.
  Standalone e autenticação inalterados; nenhum elemento decorativo
  sem função (cotação/tema do print não entraram).

- **Tempos médios de atendimento** (informados em 2026-12-30):
  bombas+alarme **2h**, só alarme **1h**, só bombas **40 min** e
  casos exclusivos **4h** cada (tempo cadastrado por backfill único
  só onde está vazio, sem sobrescrever edição manual). Unidade
  pesada não exclusiva usa a média do tipo. O automático evita
  empilhar casos exclusivos de 4h no mesmo dia.
- **Equipe mínima, técnicos por dia e sem revisita** (2026-12-30):
  bombas+alarme exige ≥2 técnicos, bombas apenas pode ser 1,
  alarme apenas assume 1 (premissa). Técnicos disponíveis diários
  e editáveis (`agenda_day_capacity`, padrão do mês), com
  recálculo imediato e alertas sem bloquear edição manual.
  Unidade sempre inteira num dia; automático só agenda se couber
  até as 16:24 com a equipe mínima.

## 2026-12-29

- **Normas só na base, sem tela** (correção de escopo do Misael em
  2026-12-29: "não precisava adicionar as normas no sistema, apenas
  usá-las na base de dados de forma que fossem consideradas no que
  for necessário"): removida a área/tela "Normas" da interface
  (sidebar e barra inferior). A base de conhecimento permanece
  (`docs/NORMAS.md`, catálogo interno, biblioteca local de PDFs,
  mapa serviço → normas) e segue considerada onde necessário:
  sugestões de normas em NC/relatório, textos padrão com referências
  e ressalvas, revogadas nunca sugeridas. Normas não são uma área
  navegável do sistema.

- **Revisão completa + agenda mobile** (pedido do Misael: remover
  redundância, aprimorar e desafogar a agenda no celular, que estava
  apertada): no celular a agenda abre em **lista por dia** (calendário
  a um toque, em vista própria); célula do calendário mobile mostra
  dia, contagem e pontos de status, sem nomes espremidos (nomes a
  partir de 640px); ações em grade 2 colunas com alvos de 48px;
  resumo de capacidade curto, com carga por dia/horário comercial em
  detalhe expansível. Limpeza: classe CSS órfã removida, nomes de
  meses deduplicados em `MONTH_NAMES` (lib/routes.ts), botões com
  alvo mínimo de 44px, foco visível consistente, cartões de
  indicadores do painel clicáveis para a área correspondente,
  mensagens de erro de rede/sessão claras e esqueleto de
  carregamento. Sem mudança de regra de negócio nem de dados.

- **Catálogo de normas CBMMG/MG** (base enviada pelo Misael em
  2026-12-29: ITs do CBMMG + Lei 14.130/2001; verificação online de
  atualidade na fonte oficial e varredura dos POPs ENG 01–06 +
  relatório modelo): nova tela **Normas** (busca, filtros
  relevantes/todas/revogadas, lei/decreto, NBR/NFPA por tema, mapa
  serviço → normas, regras e ressalvas — só metadados, sem texto ou
  valores normativos); `lib/normas.ts` com o catálogo estruturado
  (ITs 01–45, situação vigente/com ressalva/revogada); campo
  "normas" das NCs e do relatório com sugestões por sistema
  (chips/datalist, edição livre, IT já com edição/portaria e pedido
  do item); textos padrão do relatório atualizados (bombas: IT 17
  1ª ed./Portaria 70 + NBR 13714 sem edição por divergência + NBR
  5410; alarme: IT 14 2ª ed./Portaria 61, Errata 22 + NBR 17240 +
  NBR 5410, com ressalva de confirmação do RT); `docs/NORMAS.md`
  como base de conhecimento (regras, revogadas 19/20/22/36,
  citações dos POPs, divergências IT 13/NBR 13714/ISO 7240-2/NFPA 72
  1999, verificação de 29/12/2026, rito trimestral, biblioteca local
  fora dos repos/zip). PDFs de normas não vão para repos nem zip.

- **Não conformidades, relatório técnico e guia de proposta
  corretiva**: nova área "Não conformidades" com rastreio completo
  (código por unidade+sistema, restritiva/não restritiva, ciclo até
  reteste ok, recorrência, normas, materiais), confecção de
  relatório por unidade+sistema no modelo de exemplo (A4
  imprimível, NCs + 5W2H; enviar atualiza o controle do RT) e guia
  de proposta a partir das NCs abertas (prioridade, escopo,
  materiais, sequência, precificação em branco). NCs de exemplo
  fictícias como carga inicial. Notificações internas de prazo do
  RT e de NCs restritivas antigas. Agenda automática entre a
  primeira e a segunda semana (primeiros 10 dias úteis).

## 2026-12-29

- **Regenerar a agenda confirma os ajustes manuais**: em vez de
  manter automaticamente o planejamento manual, o sistema agora
  pergunta. Ao clicar em "Gerar planejamento do mês" havendo itens
  manuais no mês, abre confirmação (modal) com a quantidade e a
  lista resumida (unidade/dia/período) e três saídas: manter
  ajustes manuais (regenera só os automáticos ao redor), descartar
  e regenerar tudo (apaga os manuais daquele mês, com aviso de
  perda) ou cancelar. Sem itens manuais, regenera direto.
  Segurança no servidor: a API aceita `manualMode: "keep" | "discard"`;
  sem modo e havendo manuais, responde 409 e não muda nada. Visitas
  confirmadas/histórico e outros meses nunca são afetados.

- **Mapa real (Leaflet + OpenStreetMap) e correção do print do
  mapa**: o mapa não aparecia na impressão do quadro (flex com
  checklist mais alta que a página + SVG sem dimensões intrínsecas
  fazia o Chrome colapsar a coluna do mapa). Correção: float,
  dimensões explícitas e checklist compacta. Mapa interativo na
  área Unidades e rotas (marcadores por agrupamento/status, sede,
  filtro/busca refletidos) e quadro impresso com mapa com ruas
  gerado dos tiles OSM em canvas, com fallback esquemático.
  Leaflet/OSM é gratuito e sem chave; rotas abrem no Google Maps.
- **Pacote de continuidade**: novo `docs/COMECE-AQUI.md` com ordem
  de leitura, carimbo de versão, regras vigentes, pendências e
  prompt pronto para o próximo agente/humano.

- **Interface no padrão JP Gestão de Negócios**: redesenho visual
  para se comportar como o sistema interno da Jumper (referência:
  print enviado por Misael em 2026-12-29). Sidebar escura fixa no
  desktop (marca, navegação Início/Agenda mensal/Unidades e
  rotas/Pendências, administração para admin, usuário logado e
  sair), topbar clara com breadcrumb, busca com Ctrl+K e relógio
  BH-MG, fundo cinza-azulado, cartões brancos de borda fina,
  saudação com resumo de atenção, indicadores com selo
  Normal/Atenção, abas com sublinhado vermelho e seletores de
  mês/ano na agenda. No celular a navegação vira barra inferior.
  Nenhuma função mudou; folhas de impressão idênticas (chrome do
  app fora do papel).
- **README de apresentação**: reescrito (sanitizado, dados fictícios)
  com escopo, funcionalidades e tabela de tecnologias com
  percentuais por linhas versionadas.
- **Textos sem contagem fixa**: comentários e textos que citavam um
  nº fixo de cadastros ficaram genéricos, para o cadastro poder
  crescer sem a documentação ficar desatualizada.

- **Primeira semana, ~4 unidades/dia + Google Agenda**: o planejamento
  automático passou a concentrar as manutenções nos primeiros 5 dias
  úteis do mês mirando cerca de 4 unidades/dia (meta de equilíbrio;
  alguns dias com 5), substituindo a primeira quinzena como alvo.
  Transbordo mínimo para os dias úteis seguintes (nunca depois do
  dia 15) quando não couber — pesadas e horário comercial continuam
  tendo precedência — com aviso de quantas unidades ficaram fora da
  primeira semana e por quê; edição manual livre. Janeiro/2027
  replanejado na primeira semana (04–08/01). Exportação para o
  Google Agenda sem OAuth: botão na agenda baixa o mês em .ics
  (`GET /api/agenda/export?month=AAAA-MM`, com login, um evento por
  rota/período com horários estimados e UID estável) e cada rota tem
  link "Google Agenda" para adicionar só aquele dia; o .ics é foto
  do mês (reimportar quando mudar) — assinatura automática/OAuth
  fica como evolução possível.

- **Horário comercial das visitas (CLT)**: expediente 07:00–16:24,
  visitas só dentro de 08:00–16:24, almoço padrão 12:00–13:00
  ajustável (`lib/schedule.ts`). Agenda e folha impressa mostram
  início/término estimados por período e alertam término após 16:24
  sem bloquear edição manual; o automático redistribui na quinzena
  antes de estourar o horário.
- **Unidades pesadas + calendário com prévia**: unidades com muitos
  dispositivos marcadas no cadastro (`heavy`); a agenda automática
  conta carga maior para elas (120 min estimados), ganha um dia de
  rota extra e evita empilhá-las. Calendário da agenda mostra prévia
  das unidades do dia (chips com status, "+N" no celular) e a
  interface ficou mais leve.
- **Migração para Tailwind CSS v4**: interface convertida de CSS
  próprio para classes utilitárias, mantendo o visual idêntico; cores
  viraram tokens de tema apontando para as variáveis de identidade;
  folhas de impressão seguem em CSS comum dedicado.

- **Portabilidade**: documentação viva em `docs/` (HANDOFF, ARQUITETURA,
  MODELO-DE-DADOS, API + openapi.yaml), exportação de dados
  (`GET /api/export` JSON/CSV, admin, sem senhas/hashes) com botões na
  interface e script `npm run handoff` que gera pacote .zip datado com
  código + docs (+ snapshot de dados quando o banco está acessível).
- **Imprimir planejamento**: botão na agenda que imprime o mês exibido
  (A4 paisagem, dias de rota, paradas, status, carga estimada, espaço de
  anotação), coexistindo com o quadro mapa/checklist (A3) via
  `body[data-print]` e páginas nomeadas.
- **Responsividade + favicon**: revisão mobile-first (360px ao desktop
  largo, rotas em 2 colunas), ícone da aba a partir da marca de chama,
  apple-icon e theme-color grafite.
- **Interface nova**: base no visual anterior à Vercel, identidade
  contida de combate a incêndio (grafite + vermelho/laranja de alarme em
  variáveis CSS), painel do mês escuro, estados com símbolo além da cor.
- **Fronteira com o Produttivo**: auditoria de redundância; registro de
  visita virou confirmação/espelho de gestão com referência ao relatório
  do Produttivo e controle de status/prazo do relatório do RT. Nada de
  checklist/OS/foto/assinatura de campo neste sistema.

## 2026-12-28

- **Tipos de serviço** das 22 unidades lançados com termos completos
  ("Casa de Bombas + Central de Alarme" ×13, "Apenas Central de Alarme"
  ×2, "Apenas Casa de Bombas" ×7); estimativa de atendimento 60/40 min
  por tipo enquanto o tempo real não é informado.
- **Agenda mensal** flexível e editável, responsiva ao nº de
  colaboradores (capacidade sem nomes), planejamento automático com
  **tudo na primeira quinzena**; janeiro/2027 planejado (05, 07, 12 e
  14/01).
- **Quadro de controle** refeito com as 22 manutenções e marca Jumper
  Elétrica; botão "Imprimir mapa/quadro" no sistema.
- **Identidade e escopo**: Jumper Elétrica é a empresa; Misael é Líder de
  Operações Técnicas; clientes agrupados por rota (nesta cópia pública,
  redes fictícias de exemplo).
- **Versão da equipe na Vercel** com banco compartilhado (Supabase) e
  login; 22 cadastros semeados; conta de administrador criada.
- **Portfólio público no GitHub** (esta cópia) com dados fictícios,
  deixando claro que é projeto vibe coded com IA.
- Criação do sistema (22 manutenções, rotas no Maps, envio por WhatsApp,
  painel do mês, visitas, pendências, histórico, vencimentos).

## Formato das próximas entradas

```
## AAAA-MM-DD
- **Título curto**: o que mudou, por quê e onde (arquivos/rotas).
```
