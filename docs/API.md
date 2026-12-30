# API — Sistema de Manutenções

Atualizado em 2026-12-29. Resumo para integração com outros sistemas da
empresa. Especificação formal dos principais endpoints em
`docs/openapi.yaml`.

## Convenções

- Base: mesma origem do sistema (ex.: `https://sistema-de-manutencoes.vercel.app`).
- JSON em requisição e resposta; datas `AAAA-MM-DD`, meses `AAAA-MM`.
- **Autenticação por cookie de sessão** (login em `/api/auth/login`).
  Não há token de API hoje: integrações servidor-a-servidor devem reusar
  uma sessão de usuário de serviço ou aguardar uma chave de API futura.
- Erros: `{ "error": "mensagem" }` com status 400/401/403/404/500;
  503 quando o servidor está sem banco/`AUTH_SECRET` configurados.
- Papéis: usuário logado (gestão do dia a dia) e **admin** (usuários e
  exportação).

## Endpoints

### Autenticação
| Método | Rota | Auth | Descrição |
|---|---|---|---|
| GET | `/api/auth/status` | — | `{configured, needsSetup, user}` |
| POST | `/api/auth/setup` | — (só sem usuários) | cria o administrador `{name,email,password}` |
| POST | `/api/auth/login` | — | `{email,password}` → cookie de sessão |
| POST | `/api/auth/logout` | sessão | encerra a sessão |

### Estado e exportação
| Método | Rota | Auth | Descrição |
|---|---|---|---|
| GET | `/api/state` | sessão | `{user, units[], nonconformities[], reports[], proposals[]}` |
| GET | `/api/export` | **admin** | JSON completo p/ integração (sem senhas/hashes) |
| GET | `/api/export?format=csv` | **admin** | CSV das unidades (separador `;`) |

### Unidades
| Método | Rota | Auth | Descrição |
|---|---|---|---|
| POST | `/api/units` | sessão | cria unidade/cliente |
| PATCH | `/api/units/{id}` | sessão | edita cadastro (campos parciais) |

Campos da unidade: `name, client (rede-a|rede-b), legalName, cnpj,
address, city, routeGroup, routeNote, frequencyMonths, serviceType,
serviceMinutes, bestTime, contactName, contactPhone, notes, active,
sortOrder, lat, lng`.

### Visitas (espelho de gestão) e pendências
| Método | Rota | Auth | Descrição |
|---|---|---|---|
| POST | `/api/visits` | sessão | confirma visita `{unitId, visitDate, notes?, produttivoRef?, rtReportDue?, rtReportStatus?, pendency?}` |
| PATCH | `/api/visits/{id}` | sessão | edita referência do Produttivo, nota, status/prazo do RT |
| DELETE | `/api/visits/{id}` | sessão | remove a confirmação |
| POST | `/api/pendencies` | sessão | abre pendência `{unitId, description}` |
| PATCH | `/api/pendencies/{id}` | sessão | `{status: open|resolved}` |

### Agenda mensal
| Método | Rota | Auth | Descrição |
|---|---|---|---|
| GET | `/api/agenda?month=AAAA-MM` | sessão | `{items[], availableCollaborators, dayCapacities{data: técnicos}}` |
| GET | `/api/agenda?year=AAAA` | sessão | `{items[], year}` — itens do ano inteiro para a visão/impressão anual (projeção é calculada na tela, `lib/annual.ts`) |
| POST | `/api/agenda` | sessão | adiciona item manual `{unitId, plannedDate, period, notes?}` |
| PATCH | `/api/agenda/{id}` | sessão | muda data/período/nota (vira manual) |
| DELETE | `/api/agenda/{id}` | sessão | remove item |
| POST | `/api/agenda/generate` | sessão | gera planejamento `{month, manualMode?}` (entre 1ª e 2ª semana, ~4 un./dia). Com itens manuais no mês, `manualMode` é obrigatório: `"keep"` mantém os ajustes manuais, `"discard"` apaga os manuais do mês e regenera tudo; sem modo e havendo manuais → 409 `{code: "manual-items-exist", manualCount, manualItems[]}` e nada muda. Sem manuais, gera direto |
| GET | `/api/agenda/export?month=AAAA-MM` | sessão | baixa a agenda do mês em `.ics` (Google Agenda/Outlook/Apple) |
| POST | `/api/agenda/move-group` | sessão | move um agrupamento `{month, routeGroup, plannedDate, period}` |
| PATCH | `/api/agenda/settings` | sessão | padrão do mês `{availableCollaborators: 1–20}` ou técnicos do dia `{date, technicians: 0–20|null}` |

Item da agenda: `{id, unitId, unitName, client, routeGroup, plannedDate,
period (manha|tarde), source (auto|manual), notes, status
(planejada|concluida|atrasada), createdByName}`.

### Não conformidades, relatórios e propostas
| Método | Rota | Auth | Descrição |
|---|---|---|---|
| POST | `/api/nonconformities` | sessão | cria NC (código sequencial por unidade+sistema) |
| PATCH | `/api/nonconformities/{id}` | sessão | edita NC (unidade travada) |
| POST | `/api/nonconformities/bulk-status` | sessão | `{ids[], status}` em lote |
| POST | `/api/reports` | sessão | cria relatório `{unitId, system, ncIds[], ...textos}` |
| PATCH | `/api/reports/{id}` | sessão | edita; `status:"enviado"` atualiza o RT da visita vinculada |
| POST | `/api/proposals` | sessão | cria guia `{scope, unitId?/client?, items[], ncStatus?}` |
| PATCH | `/api/proposals/{id}` | sessão | edita guia/itens; `ncStatus` move as NCs sem rebaixar aprovada/corrigida/fechada |

NC: `{unitId, visitId?, system (bombas|alarme), classification
(restritiva|nao-restritiva), status, title, description, impact?,
norms?, recommendation?, materials?, location?, owner?,
identifiedDate, dueDate?, correctedDate?, recurring, source?,
shutdownRequired, retestRequired}`. Relatório e guia seguem o
modelo em `docs/HANDOFF.md`; NCs de um relatório são sempre da mesma
unidade e do mesmo sistema (bombas × alarme nunca combinados).

### Usuários
| Método | Rota | Auth | Descrição |
|---|---|---|---|
| GET | `/api/users` | admin | lista usuários (sem hash) |
| POST | `/api/users` | admin | cria usuário `{name,email,password,isAdmin}` |
| DELETE | `/api/users/{id}` | admin | remove usuário |

## Integração recomendada hoje

1. **Leitura do estado**: `GET /api/export` (admin) — um JSON só, estável,
   com unidades, visitas, pendências, agenda, NCs, relatórios, propostas e configurações.
2. **Planilha/BI simples**: `GET /api/export?format=csv`.
3. **Escrita**: endpoints acima com sessão de um usuário de serviço.
4. Não dependa de campos internos dormentes (`collaborator_id`).
