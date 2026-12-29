import type { PoolClient } from "pg";
import type { ProposalInput } from "./nc-input";

/**
 * Salva o guia/proposta corretiva e seus itens. Quando `ncStatus`
 * vem informado (ex.: "em-proposta" ao gerar, "proposta-enviada" ao
 * enviar), aplica o status nas NCs dos itens — sem rebaixar NC já
 * aprovada/corrigida/fechada.
 */
export async function saveProposalInTx(
  client: PoolClient,
  data: ProposalInput,
  userId: number,
  existingId: number | null,
): Promise<{ id: number } | { error: string }> {
  if (data.unitId) {
    const unit = await client.query("SELECT id FROM units WHERE id = $1", [
      data.unitId,
    ]);
    if (!unit.rows.length) return { error: "Unidade não encontrada." };
  }
  const ncIds = data.items.map((item) => item.ncId);
  const valid = await client.query<{ id: number }>(
    "SELECT id FROM nonconformities WHERE id = ANY($1::int[])",
    [ncIds],
  );
  if (valid.rows.length !== new Set(ncIds).size) {
    return { error: "Há não conformidade inexistente selecionada." };
  }
  if (data.unitId) {
    const sameUnit = await client.query<{ id: number }>(
      "SELECT id FROM nonconformities WHERE id = ANY($1::int[]) AND unit_id = $2",
      [ncIds, data.unitId],
    );
    if (sameUnit.rows.length !== new Set(ncIds).size) {
      return { error: "Proposta por unidade só aceita NCs daquela unidade." };
    }
  }

  const params = [
    data.unitId,
    data.client,
    data.title,
    data.status,
    data.notes,
    data.laborPrice,
    data.materialsPrice,
    data.deadline,
  ];
  let id: number;
  if (existingId) {
    const rows = await client.query<{ id: number }>(
      `UPDATE corrective_proposals SET
         unit_id = $1, client = $2, title = $3, status = $4, notes = $5,
         labor_price = $6, materials_price = $7, deadline = $8,
         updated_at = now()
       WHERE id = $9
       RETURNING id`,
      [...params, existingId],
    );
    if (!rows.rows.length) return { error: "Proposta não encontrada." };
    id = rows.rows[0].id;
    await client.query("DELETE FROM proposal_items WHERE proposal_id = $1", [id]);
  } else {
    const rows = await client.query<{ id: number }>(
      `INSERT INTO corrective_proposals
         (unit_id, client, title, status, notes, labor_price,
          materials_price, deadline, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING id`,
      [...params, userId],
    );
    id = rows.rows[0].id;
  }

  for (const item of data.items) {
    await client.query(
      `INSERT INTO proposal_items
         (proposal_id, nc_id, sequence, scope, materials,
          shutdown_required, retest_required, labor_price,
          materials_price, deadline)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (proposal_id, nc_id) DO NOTHING`,
      [
        id,
        item.ncId,
        item.sequence,
        item.scope,
        item.materials,
        item.shutdownRequired,
        item.retestRequired,
        item.laborPrice,
        item.materialsPrice,
        item.deadline,
      ],
    );
  }

  if (data.ncStatus) {
    await client.query(
      `UPDATE nonconformities
          SET status = $1, updated_at = now()
        WHERE id = ANY($2::int[])
          AND status NOT IN ('aprovada', 'corrigida', 'fechada')`,
      [data.ncStatus, ncIds],
    );
  }
  return { id };
}
