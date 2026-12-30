# HANDOFF — Sistema de Manutenções (Jumper Elétrica)

> **Arquivo principal de portabilidade.** Se você é um humano ou um agente de
> IA assumindo este projeto em outro ambiente, comece por aqui.
> Última atualização: **2026-12-29**. Mantenha este arquivo (e o
> `CHANGELOG.md`) atualizado a cada mudança relevante — ele é a memória
> viva do projeto fora de qualquer ferramenta específica.
>
> **Assumindo o projeto?** Comece por
> [`COMECE-AQUI.md`](COMECE-AQUI.md): ordem de leitura, carimbo de
> versão (commit `1b6a31fea539b0fa1ab05dd8da3da23a8a5439e7`, 2026-12-30), regras vigentes
> e prompt pronto para o próximo agente.

## O que é

Sistema web de **gestão** das manutenções preventivas de sistemas de alarme
e combate a incêndio atendidas pela **Jumper Elétrica** (sede fictícia de
exemplo nesta cópia pública). Responsável pelo projeto:
**Misael Rocha, Líder de Operações Técnicas**.

Esta é a **cópia pública de portfólio, com dados fictícios de exemplo**
(Rede A / Rede B). A versão real de uso interno roda separada, com os
dados verdadeiros. O sistema roda em qualquer host Node ≥ 20 com um
Postgres — ver `docs/ARQUITETURA.md`.

## Escopo: gestão × Produttivo (decisão central)

- **Produttivo** é a ferramenta oficial de **execução** na Jumper:
  checklist de campo, ordem de serviço executada, fotos, GPS, assinaturas
  e relatório de campo ficam lá. Não recrie nada disso aqui — a curva de
  aprendizado de um novo app de campo prejudicaria a operação.
- **Este sistema é a camada de gestão**: cadastro das manutenções, rotas,
  agenda mensal, quadro imprimível, vencimentos, pendências, status/prazo
  do relatório do responsável técnico (RT) e indicadores.
- O "registro de visita" aqui é um **espelho de gestão**: data +
  referência/link do relatório do Produttivo + pendência opcional +
  próximo vencimento. Nada de redigitar o que foi executado em campo.

## Estado atual (2026-12-29)

- **Cadastros de exemplo**: unidades fictícias de duas redes de exemplo
  (Rede A / Rede B) em agrupamentos de rota.
- Login por e-mail/senha (sem cadastro público; primeiro acesso cria o
  administrador; admin cria os demais usuários). Banco compartilhado:
  toda a equipe vê os mesmos dados.
- Agenda mensal flexível e editável, com planejamento automático.
  Janeiro/2027 concentrado entre a primeira e a segunda semana (04–08/01).
- Quadro de rotas imprimível (mapa com ruas (OpenStreetMap) + checklist) e folha de
  planejamento mensal imprimível.
- Exportação de dados (JSON completo / CSV de unidades) para integração.
- Interface responsiva (celular ao desktop) em **Tailwind CSS v4**,
  no **padrão visual do JP Gestão de Negócios** (sistema interno da
  Jumper; referência enviada por Misael em 2026-12-29): sidebar
  escura fixa no desktop com navegação (Início, Agenda mensal,
  Unidades e rotas, Pendências; Administração só para admin) e
  usuário logado, topbar clara com breadcrumb, busca Ctrl+K e
  relógio BH-MG, fundo cinza-azulado, cartões brancos de borda
  fina, indicadores com selo Normal/Atenção, vermelho Jumper como
  cor de ação. No celular, barra de navegação inferior. Tema em
  `app/globals.css` apontando para as variáveis de identidade;
  folhas de impressão em CSS comum dedicado, sem o chrome do app.
  Desde 2026-12-30 (print do Painel AGM) o sistema se apresenta como
  **módulo Manutenções do JP Gestão** (grupo Gestão & Qualidade,
  breadcrumb do host, KPIs/performance/analítico de riscos com dados
  reais) e funciona no **modo embutido oficial** (padrão aprovado
  por Misael em 2026-12-30: sem sidebar/topbar próprias, só o
  conteúdo do módulo com abas no desktop e barra inferior no
  celular; `?embed=0` volta temporariamente ao standalone; deep
  link `?view=`). A impressão da agenda mensal abre com o mapa de
  rotas do mês na primeira página. Identidade em `lib/module.ts`, tokens de tema em
  `app/globals.css`; guia e decisões em aberto em
  `docs/INTEGRACAO-JP.md`.
- Esta cópia é pública: **nunca** colocar dados reais de clientes nela.

## Funcionalidades

- Painel do mês (feitas/total, visitadas, faltam/vencidas, pendências,
  relatórios do RT pendentes com alerta de prazo, NCs restritivas).
- **Não conformidades**: rastreio (código por unidade+sistema,
  restritiva/não restritiva, ciclo até reteste ok, recorrência),
  com NCs de exemplo fictícias.
- **Relatório técnico** por unidade+sistema no modelo de exemplo
  (NCs + 5W2H), A4 imprimível; **guia de proposta corretiva** das
  NCs abertas (escopo, materiais, sequência, precificação em branco).
- Lista por agrupamento de rota, filtro por cliente, busca.
- Rota completa no Google Maps por agrupamento e por unidade; envio de
  rotas pelo WhatsApp; copiar link.
- Detalhe da unidade: endereço, tipo de serviço, contato, histórico de
  visitas confirmadas, pendências (abrir/resolver/reabrir), edição de
  cadastro, nova unidade/cliente.
- Confirmar visita (espelho do Produttivo) com referência do relatório,
  pendência opcional e controle do relatório do RT (status/prazo).
- Agenda mensal: calendário + lista por dia, gerar planejamento, editar/
  mover rota/adicionar/excluir itens, capacidade por nº de colaboradores,
  imprimir planejamento. **Filtro em tempo real** por cliente/unidade/
  busca (combinável, governa tela e impressão) e **vista Anual**
  (12 meses por unidade: realizada/planejada/projetada pela
  periodicidade) com **impressão anual** geral ou filtrada — função
  geral para qualquer cliente/unidade, sem caso hardcoded.
- Imprimir mapa/quadro (A3 paisagem) e imprimir planejamento (A4
  paisagem) — prints independentes, ver `components/print.ts`.
- **Normas de referência** (2026-12-29): base interna de normas com o catálogo
  CBMMG/MG (ITs 01–45, só metadados), lei/decreto, NBR/NFPA por tema,
  mapa serviço → normas dos POPs ENG 01–06 e verificação de
  atualidade de 29/12/2026; sugestões por sistema no campo "normas"
  das NCs e do relatório. Base de conhecimento: `docs/NORMAS.md`
  (regras, revogadas, divergências, rito de atualização, biblioteca
  local de PDFs fora dos repos/zip).
- Gestão de usuários (admin) e exportação de dados (admin).

## Regras de negócio e decisões

1. **Primeira semana, ~4 unidades/dia** (2026-12-29, substitui a
   primeira quinzena como alvo): o planejamento automático concentra
   as manutenções nos **primeiros 5 dias úteis** do mês (ex.:
   janeiro/2027, com 01/01 feriado numa sexta, é 04–08/01), mirando
   cerca de **4 unidades por dia** (meta de equilíbrio, não teto
   rígido — alguns dias terão 5). Só dias úteis fora de feriados
   nacionais. Se não couber (poucos dias úteis, pesadas, horário
   comercial), transborda o mínimo para os dias úteis seguintes,
   nunca depois do dia 15, e o aviso diz quantas unidades ficaram
   fora da janela das duas primeiras semanas e por quê. Edição manual é livre para
   qualquer dia.

2. **Capacidade sem nomes, técnicos por dia** (2026-12-30): padrão
   do mês (2) + número próprio editável por dia
   (`agenda_day_capacity`). Equipe mínima: bombas+alarme ≥2
   técnicos, bombas apenas 1, alarme apenas 2 (um aciona os dispositivos, outro monitora a central). Entidade vinculada (`units.linked_group` + `linked_entities`, configurável em “Exceções e vínculos”): visita única com tempo conjunto editável (padrão: maior tempo individual) contabiliza para todos os cadastros; se não for possível, separa em dias diferentes com aviso, sem revisita. Tempo/equipe individuais editáveis por unidade. Sem
   revisita: unidade inteira num dia e automático só agenda se
   couber até as 16:24 com a equipe mínima.
3. **Agrupamento = uma ida**: paradas do mesmo grupo na mesma data e
   período, na ordem cadastrada (`sort_order`). Rotas saem da sede e
   voltam a ela, exceto Pampulha/Norte, que termina na última parada
   na última parada.
4. **Tipos de serviço** (termos exatos, select na edição):
   "Casa de Bombas + Central de Alarme" (13 unidades),
   "Apenas Central de Alarme",
   "Apenas Casa de Bombas" (7 unidades).
5. **Tempos médios de atendimento** (2026-12-30): carga =
   deslocamento ida/volta à sede (do `route_note`) + atendimento
   por unidade. Sem `service_minutes` preenchido, usa a média do
   tipo: **120 min / 2h** (bombas+alarme), **60 min / 1h** (só
   alarme), **40 min** (só bombas). Casos exclusivos têm
   **240 min / 4h** cadastrados por backfill único só onde estava
   vazio, sem sobrescrever edição manual.
5c. **Horário comercial das visitas** (2026-12-29, `lib/schedule.ts`):
   expediente **07:00–16:24**, mas as visitas só acontecem dentro de
   **08:00–16:24**, com **almoço padrão 12:00–13:00** (1h, CLT;
   parâmetro ajustável em `WORK_HOURS`) sem atendimento. Manhã
   estimada começa às 08:00; tarde às 13:00 ou quando a manhã
   estimada terminar; carga que atravessa o almoço pula o intervalo.
   A carga do período é dividida entre os colaboradores disponíveis
   (estimativas a partir das médias de atendimento de 2026-12-30). O automático
   nunca termina período depois das 16:24: transborda para o dia útil seguinte e
   avisa se um agrupamento não couber. Item manual fora do horário
   gera alerta sem bloquear a edição.
6. **Período** (manhã/tarde) pelo `best_time` do cadastro; sem
   preenchimento, alterna, com grupos pesados de manhã.
7. **Periodicidade**: mensais todo mês; trimestral só entra se vencida,
   sem visita registrada ou vencendo no mês. Unidade já visitada no mês
   não é reagendada.
8. **Regenerar pergunta sobre o manual** (2026-12-29): se o mês tiver
   itens editados/criados à mão (`source='manual'`), ao gerar o
   planejamento o sistema **pergunta** — manter os ajustes manuais
   (regenera só os automáticos ao redor), descartar e regenerar tudo
   do zero, ou cancelar. A API exige o modo (`manualMode: "keep" |
   "discard"`); sem modo e havendo manuais, responde 409 e não muda
   nada — nada manual é apagado sem escolha explícita. Sem itens
   manuais no mês, regenera direto. Só itens de agenda do mês são
   tocados; visitas/histórico e outros meses nunca.
9. **Relatório do RT**: prazo pré-preenchido visita + 30 dias, ajustável.
   Os POPs da Jumper divergem (30 dias / 5 dias úteis / automático) —
   valor é sugestão até a Engenharia fechar.
10. **Status derivados**: agenda concluída = existe visita confirmada no
    mês; atrasada = data passada sem visita. Não duplicar estado.

11. **Google Agenda (exportação, sem OAuth)**: botão na agenda baixa
    o mês em **.ics** (`GET /api/agenda/export?month=AAAA-MM`, com
    login; um evento por rota/período, horários estimados, fuso
    America/Sao_Paulo, UID estável por data/período/rota) para
    importar no Google Agenda (Configurações → Importar e exportar);
    cada rota na lista tem link **“Google Agenda”** (URL template)
    para adicionar só aquele dia. O .ics é uma **foto do mês**: se o
    planejamento mudar, exportar e importar de novo. Evolução
    possível, não implementada: assinatura automática via feed .ics
    com token secreto ou sincronização OAuth de mão dupla. Ver
    `lib/calendar.ts`.

12. **Normas (CBMMG/MG)** (2026-12-29, `docs/NORMAS.md` +
    `lib/normas.ts`): atuação em MG, sem misturar numeração de outros
    estados; **ITs 19/20/22/36 revogadas** (19/20/22 → NBR 17505),
    nunca como regra vigente; toda regra guarda IT, item, edição e
    portaria; nunca valores de NBR/NFPA de memória (textos pagos só
    referência bibliográfica); **RT confirma a aplicabilidade** antes
    de laudo/POP/proposta. Divergências abertas: IT 13 × NBR 10898
    (2013 × 2023), NBR 13714 (2000 × 2018, não citar edição), NBR ISO
    7240-2 (2012 × 2021), NFPA 72 cap. 7/1999 no ENG 05, Lei
    14.130 arquivo até 2016, Decreto 49.302/2026 a conferir no PDF.
    Rito: conferir a página oficial do CBMMG trimestralmente e antes
    de laudo/proposta grande, atualizando catálogo, NORMAS.md e
    carimbo. PDFs ficam na biblioteca local, fora de repos e zip.

## Pendências conhecidas e próximos passos

- Preencher por unidade: **tempo de atendimento** e **melhor horário**
  (hoje estimativas); contato/restrições de acesso quando houver.
- Identidade visual oficial da Jumper (logo/cores/fonte) ainda não
  enviada; a troca é pontual (variáveis CSS em `app/globals.css` +
  `components/BrandMark.tsx`).
- Feriados municipais/estaduais de BH/MG não entram no planejamento
  (só nacionais).
- Integração com o Produttivo ainda é manual (referência/link). Se a
  conta tiver API/webhooks, o caminho é espelhar status automaticamente
  — sem duplicar o registro de campo.
- Prazo oficial do relatório do RT a confirmar com a Engenharia.

## Como assumir o projeto

1. Leia `docs/ARQUITETURA.md`, `docs/MODELO-DE-DADOS.md` e `docs/API.md`.
2. Rode local: `npm install`, copie `.env.example` para `.env.local`,
   aponte para um Postgres de desenvolvimento, `npm run dev`.
3. Estado atual dos dados: botão **Exportar dados (JSON)** no sistema
   (admin) ou `GET /api/export` autenticado.
4. Pacote completo para outro ambiente: `npm run handoff` gera um .zip
   datado com código + docs (+ snapshot de dados se `DATABASE_URL`
   estiver acessível). Ver `scripts/handoff.mjs`.
5. Ao mudar algo relevante: atualize este arquivo, o `CHANGELOG.md` e,
   se a cópia de portfólio existir no seu fluxo, espelhe sem dados reais.

- Revisão de 2026-12-29: agenda no celular abre em lista por dia (calendário a um toque, células com pontos de status sem nomes espremidos); limpeza de redundâncias e acessibilidade básica (foco visível, alvos ≥44px).
