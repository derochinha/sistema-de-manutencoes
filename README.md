# Sistema de Manutenções

> **Projeto vibe coded.** Este sistema foi criado por mim, Misael Rocha, em
> parceria com uma IA (Mimo, assistente pessoal da Meta): eu descrevi o
> problema, as regras do meu trabalho e fui testando e ajustando em conversa;
> a IA escreveu o código. Faz parte do meu portfólio do que construo com IA —
> sem fingir que digitei cada linha.

Sou Líder de Operações Técnicas na **Jumper Elétrica**, empresa de sistemas
de alarme e combate a incêndio. Este é um sistema web para gerir as
manutenções preventivas nas unidades dos nossos clientes, espalhadas pela
região metropolitana de Belo Horizonte.
Nasceu de uma necessidade real do meu trabalho: controlar quais unidades já
foram visitadas no mês, quais estão vencendo, as pendências de cada visita e
a melhor rota para atender cada grupo de unidades.

> Nesta versão pública, os cadastros são **dados fictícios de exemplo**.
> A versão de uso real roda com os dados verdadeiros da operação.

## O que ele faz

- **Painel do mês**: quantas manutenções existem, quantas já foram visitadas
  no mês e quantas pendências estão abertas.
- **Unidades agrupadas por rota**, com filtro por cliente e busca.
- **Confirmação de visita como espelho de gestão**: este sistema é
  **gestão** (planejamento, agenda, rotas, vencimentos, pendências e
  prazos); a **execução** — checklist de campo, fotos, assinaturas e
  relatório de campo — fica no **Produttivo**, ferramenta oficial da
  empresa. Aqui a visita guarda só data, referência/link do relatório do
  Produttivo, controle de status/prazo do relatório do responsável
  técnico (RT) e pendência opcional, sem redigitar o que foi executado.
  O painel do mês mostra quantos relatórios do RT estão pendentes.
- **Pendências** que podem ser abertas, resolvidas e reabertas.
- **Próximo vencimento** calculado a partir da última visita e da
  periodicidade (mensal, trimestral etc.).
- **Rota completa no Google Maps** por agrupamento: sai da sede, passa pelas
  paradas na ordem cadastrada e volta.
- **Envio da rota pelo WhatsApp**, com a lista de paradas, a situação de cada
  unidade e o link da rota — por grupo, por unidade ou todas de uma vez.
- **Botão "Imprimir mapa/quadro"**: gera um quadro imprimível (paisagem) com mapa esquemático das rotas a partir das coordenadas cadastradas e checklist de visitas do mês, sem depender de serviços externos de mapa.
- **Botão "Imprimir planejamento"** na agenda: imprime o mês exibido (dias de rota, paradas, status, carga estimada e espaço de anotação), coexistindo com o quadro sem um vazar no outro.
- **Portabilidade e integração**: documentação viva em `docs/` (comece por [`docs/HANDOFF.md`](docs/HANDOFF.md)), exportação de dados JSON/CSV para outros sistemas (admin, sem senhas/hashes) e `npm run handoff`, que gera um pacote .zip datado com código + docs (+ snapshot de dados se o banco estiver acessível) para levar o projeto a outro ambiente ou agente.
- **Agenda mensal flexível e editável**: calendário do mês com planejamento
  automático que distribui todas as manutenções na **primeira quinzena**
  (dias 1–15, só dias úteis sem feriados), um agrupamento de rota por vez,
  espalhado pelos dias úteis da quinzena. O nº de colaboradores é só um
  parâmetro de capacidade (sem nomes): controla quantas rotas/unidades cabem
  por dia e por período conforme a carga estimada (deslocamento + tempo de
  atendimento do cadastro); se não couber na quinzena, o plano compacta e
  avisa na tela em vez de vazar para a segunda quinzena. Sem tempo de
  atendimento cadastrado, a carga estima pelo tipo de serviço da unidade
  ("Casa de Bombas + Central de Alarme", "Apenas Central de Alarme" ou
  "Apenas Casa de Bombas"). Edição livre de
  data, período e observação — item editado vira manual e não é sobrescrito
  ao regenerar; confirmar a visita marca o item como concluído.
- **Interface** intuitiva e mobile-first, com identidade que remete a
  combate a incêndio sem carregar: grafite técnico, vermelho/laranja de
  alarme como destaque pontual, marca de chama discreta e estados
  (visitada/pendente/atrasada/pendência) com símbolo além da cor. As cores
  vivem em variáveis CSS, prontas para trocar pela identidade oficial da
  empresa quando ela chegar.
- **Login por e-mail e senha**, sem cadastro público: o primeiro acesso cria
  o administrador, que cadastra o restante da equipe. Todo mundo vê e grava
  nos mesmos dados, de qualquer dispositivo.

## Stack

- **Next.js** (App Router, TypeScript, React) — interface pensada primeiro
  para celular, porque o uso é em campo.
- **Postgres** (Supabase) via `pg`, com criação automática das tabelas e dos
  cadastros de exemplo na primeira execução.
- **Vercel** para hospedagem.
- Autenticação própria: senha com hash scrypt + salt e cookie de sessão
  `httpOnly` assinado com HMAC. Sem dependência de serviço externo de login.

## Como rodar

Pré-requisitos: Node 20+ e um banco Postgres (Supabase, Neon ou local).

```bash
npm install
cp .env.example .env.local   # preencha DATABASE_URL e AUTH_SECRET
npm run dev
```

Variáveis de ambiente:

| Variável | Descrição |
| --- | --- |
| `DATABASE_URL` | URL de conexão do Postgres. Na Vercel, a integração do Supabase cria `POSTGRES_URL` e o sistema também a reconhece. |
| `AUTH_SECRET` | Segredo de pelo menos 32 caracteres para assinar as sessões. |

Na primeira abertura, o sistema cria as tabelas, insere os cadastros de
exemplo e pede a criação da conta de administrador.

## Como foi construído

O processo foi conversacional, em etapas:

1. Levantei as unidades atendidas e agrupei por proximidade para formar as
   rotas.
2. A IA montou uma primeira versão do sistema para eu testar o fluxo
   (painel, visitas, pendências).
3. Pedi os links de rota por agrupamento e o envio direto para o WhatsApp.
4. Para a equipe usar junto, migramos para uma versão web com banco
   compartilhado e login, publicada na Vercel com Supabase.
5. Ajustes finos vieram do uso: vencimentos, histórico, gestão de usuários.

O que eu fiz: o problema, os dados, as regras, os testes e as decisões.
O que a IA fez: o código, a estrutura e a publicação. É assim que pretendo
seguir construindo — e este repositório é o registro disso.
