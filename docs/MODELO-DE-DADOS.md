# Modelo de dados — Sistema de Manutenções

Atualizado em 2026-12-30. Fonte da verdade: `lib/db.ts` (schema +
migrações) e `lib/types.ts`.

## Tabelas

### `users`
| Coluna | Tipo | Notas |
|---|---|---|
| id | SERIAL PK | |
| name | TEXT | |
| email | TEXT UNIQUE | login |
| password_hash | TEXT | scrypt com salt — **nunca exportar** |
| is_admin | BOOLEAN | admin cria usuários e exporta dados |
| created_at | TIMESTAMPTZ | |

### `units` (manutenções cadastradas)
| Coluna | Tipo | Notas |
|---|---|---|
| id | SERIAL PK | |
| name | TEXT | ex.: nome da unidade/cliente |
| client | TEXT | `rede-a` ou `rede-b` (clientes de exemplo) |
| legal_name, cnpj | TEXT null | razão social/CNPJ quando conhecidos |
| address, city | TEXT | endereço da visita |
| route_group | TEXT | agrupamento de rota (uma ida) |
| route_note | TEXT null | ex.: tempo estimado ida/volta à sede |
| frequency_months | INTEGER | 1 = mensal, 3 = trimestral |
| service_type | TEXT null | termos completos (ver HANDOFF) |
| service_minutes | INTEGER null | tempo de atendimento cadastrado; null = média do tipo (2026-12-30: bombas+alarme 120, só alarme 60, só bombas 40; exclusivas 240 cadastrados) |
| best_time | TEXT null | melhor horário; null = alterna |
| contact_name, contact_phone | TEXT null | contato no local |
| notes | TEXT null | observações de gestão |
| active | BOOLEAN | inativas somem das listas |
| sort_order | INTEGER | ordem das paradas na rota |
| lat, lng | DOUBLE null | coordenadas p/ mapa impresso |
| heavy | BOOLEAN | unidade pesada (muitos dispositivos) |
| linked_group | TEXT null | entidade vinculada (2026-12-30): mesmo valor = visita única contabilizando para todos |
| min_technicians | INTEGER null | equipe mínima própria da unidade; null = regra do tipo |
| created_at | TIMESTAMPTZ | |

### `linked_entities` (entidade vinculada / visita única, 2026-12-30)
| Coluna | Tipo | Notas |
|---|---|---|
| group_key | TEXT PK | chave do vínculo (= `units.linked_group`) |
| name | TEXT | nome exibido da entidade |
| joint_minutes | INTEGER null | tempo conjunto da visita única; null = maior tempo individual |
| min_technicians | INTEGER null | equipe mínima da visita vinculada; null = 2 |

Configurável na tela (“Exceções e vínculos”) sem código; export
JSON inclui a tabela. Confirmar visita de uma unidade vinculada
contabiliza para todos os cadastros do grupo.

### `agenda_day_capacity` (técnicos por dia, 2026-12-30)
| Coluna | Tipo | Notas |
|---|---|---|
| planned_date | DATE PK | dia da agenda |
| technicians | INTEGER | técnicos disponíveis no dia (0–20); sem registro, vale o padrão do mês em `app_meta` |

### `visits` (confirmações de visita — espelho de gestão)
| Coluna | Tipo | Notas |
|---|---|---|
| id | SERIAL PK | |
| unit_id | FK units | ON DELETE CASCADE |
| visit_date | DATE | |
| notes | TEXT null | nota curta de gestão (não é registro de execução) |
| produttivo_ref | TEXT null | referência/link do relatório no Produttivo |
| rt_report_status | TEXT | `pendente` ou `enviado` |
| rt_report_due | DATE null | prazo do relatório do RT |
| rt_report_sent_at | TIMESTAMPTZ null | |
| created_by | FK users null | |
| created_at | TIMESTAMPTZ | |

### `pendencies`
| Coluna | Tipo | Notas |
|---|---|---|
| id | SERIAL PK | |
| unit_id | FK units | |
| visit_id | FK visits null | pendência pode nascer de uma visita |
| description | TEXT | |
| status | TEXT | `open` ou `resolved` |
| created_by | FK users null | |
| created_at, resolved_at | TIMESTAMPTZ | |

### `agenda_items` (planejamento mensal)
| Coluna | Tipo | Notas |
|---|---|---|
| id | SERIAL PK | |
| unit_id | FK units | |
| planned_date | DATE | automático só dias 1–15 úteis |
| period | TEXT | `manha` ou `tarde` |
| source | TEXT | `auto` (gerado) ou `manual` (criado/editado à mão; ao regenerar, o sistema pergunta se mantém ou descarta) |
| notes | TEXT null | |
| collaborator_id | FK collaborators null | **dormente** (ver abaixo) |
| created_by | FK users null | |
| created_at, updated_at | TIMESTAMPTZ | |

Status do item (planejada/concluída/atrasada) é **derivado** na leitura:
concluída se existe visita da unidade no mês; atrasada se a data passou
sem visita.

### `app_meta` (chave/valor)
- `agenda_available_collaborators`: capacidade da agenda (padrão 2).
- Marcadores de seed/backfill já executados (ex.:
  `agenda_seed_2027_01_v2`, `service_types_2026_12_28_v2`).

### `nonconformities` (não conformidades)
- `unit_id` (FK units), `visit_id` (FK visits, opcional).
- `code` (NC-01…; único por `unit_id`+`system`), `system`
  (`bombas|alarme` — relatórios sempre separados), `classification`
  (`restritiva|nao-restritiva`), `status` (`aberta|em-proposta|
  proposta-enviada|aprovada|corrigida|fechada|reaberta`).
- `title`, `description`, `impact`, `norms`, `recommendation`,
  `materials` (compra), `location` (onde), `owner` (quem, opcional).
- `identified_date`, `due_date` (prazo alvo), `corrected_date`,
  `recurring` (mantida da vistoria anterior), `source`,
  `shutdown_required`, `retest_required`.

### `technical_reports` + `report_ncs` (relatórios do RT)
- `unit_id`, `visit_id` opcional, `system`, `report_date`, `author`,
  `status` (`rascunho|enviado`), `sent_at`.
- Textos editáveis: `introduction`, `objective`, `norms`,
  `procedures`, `considerations`, `conclusion`, `classification`
  (classificação da situação), `certifications`.
- `report_ncs` liga o relatório às NCs incluídas (mesma unidade e
  sistema — validado na API). Marcar enviado atualiza o RT da visita.

### `corrective_proposals` + `proposal_items` (guia de proposta)
- Abrangência: `scope` (`unit|client`), `unit_id` ou `client`,
  `title`, `status` (`rascunho|em-proposta|enviada`), `notes`.
- Precificação em branco: `labor_price`, `materials_price`,
  `deadline` (texto) — nunca inventada.
- `proposal_items`: `nc_id` (opcional), `seq` (sequência sugerida),
  `title`, `scope_text` (o quê/como), `materials`, `unit_price`.

### `collaborators` (dormente)
Tabela antiga de colaboradores nomeados. A decisão atual é capacidade
**sem nomes**; a tabela e `agenda_items.collaborator_id` ficam no banco
sem uso na interface, para não destruir histórico. Não reative sem
decisão do responsável.

## Relações

```
users 1─N visits / pendencies / agenda_items (created_by)
units 1─N visits 1─N pendencies (visit_id opcional)
units 1─N pendencies
units 1─N agenda_items
units 1─N nonconformities (visit_id opcional)
units 1─N technical_reports N─N nonconformities (report_ncs)
corrective_proposals 1─N proposal_items N─1 nonconformities
```

Índices: `agenda_items(planned_date)`, `visits(unit_id, visit_date DESC)`,
`pendencies(unit_id, status)`, `nonconformities(unit_id, status)`,
`technical_reports(unit_id, report_date DESC)`.

## Migrações e seed (idempotentes)

Não há ferramenta de migração: `ensureDb()` em `lib/db.ts` roda uma vez
por processo, sob advisory lock, e garante tudo com
`CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`:

1. Cria as tabelas e índices que faltarem.
2. **Seed**: se `units` estiver vazia, insere os cadastros iniciais de
   `lib/seed.ts` (com `sort_order` = ordem da lista).
3. **Backfills** marcados em `app_meta` (rodam uma única vez): coordenadas
   por nome onde vazias; tipos de serviço onde vazios/labels antigos;
   planejamento de janeiro/2027 (v2–v6); NCs de exemplo fictícias
   (`nc_exemplo_v1`, `ON CONFLICT DO NOTHING`).

Regra para evoluir: toda mudança de schema entra como passo idempotente
novo em `ensureDb()`; nunca apague nem renomeie coluna com dados reais
sem migração explícita e backup/exportação antes.

## Exportação

`GET /api/export` (admin) devolve JSON com `units`, `visits`,
`pendencies`, `agendaItems`, `nonconformities`, `technicalReports`,
`reportNcs`, `correctiveProposals`, `proposalItems`, `users`
(sem `password_hash`) e
`settings.availableCollaborators`. `GET /api/export?format=csv` devolve
CSV das unidades. É o formato de integração/portabilidade — ver
`docs/API.md`.
