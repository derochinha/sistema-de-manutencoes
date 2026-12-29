# Modelo de dados — Sistema de Manutenções

Atualizado em 2026-12-29. Fonte da verdade: `lib/db.ts` (schema +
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
| client | TEXT | `rede-a` ou `rede-b` |
| legal_name, cnpj | TEXT null | razão social/CNPJ quando conhecidos |
| address, city | TEXT | endereço da visita |
| route_group | TEXT | agrupamento de rota (uma ida) |
| route_note | TEXT null | ex.: tempo estimado ida/volta à sede |
| frequency_months | INTEGER | 1 = mensal, 3 = trimestral |
| service_type | TEXT null | termos completos (ver HANDOFF) |
| service_minutes | INTEGER null | tempo real de atendimento; null = estimativa |
| best_time | TEXT null | melhor horário; null = alterna |
| contact_name, contact_phone | TEXT null | contato no local |
| notes | TEXT null | observações de gestão |
| active | BOOLEAN | inativas somem das listas |
| sort_order | INTEGER | ordem das paradas na rota |
| lat, lng | DOUBLE null | coordenadas p/ mapa impresso |
| created_at | TIMESTAMPTZ | |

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
```

Índices: `agenda_items(planned_date)`, `visits(unit_id, visit_date DESC)`,
`pendencies(unit_id, status)`.

## Migrações e seed (idempotentes)

Não há ferramenta de migração: `ensureDb()` em `lib/db.ts` roda uma vez
por processo, sob advisory lock, e garante tudo com
`CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`:

1. Cria as tabelas e índices que faltarem.
2. **Seed**: se `units` estiver vazia, insere os cadastros iniciais de
   `lib/seed.ts` (com `sort_order` = ordem da lista).
3. **Backfills** marcados em `app_meta` (rodam uma única vez): coordenadas
   por nome onde vazias; tipos de serviço onde vazios/labels antigos;
   planejamento inicial de janeiro/2027 (v2, primeira quinzena).

Regra para evoluir: toda mudança de schema entra como passo idempotente
novo em `ensureDb()`; nunca apague nem renomeie coluna com dados reais
sem migração explícita e backup/exportação antes.

## Exportação

`GET /api/export` (admin) devolve JSON com `units`, `visits`,
`pendencies`, `agendaItems`, `users` (sem `password_hash`) e
`settings.availableCollaborators`. `GET /api/export?format=csv` devolve
CSV das unidades. É o formato de integração/portabilidade — ver
`docs/API.md`.
