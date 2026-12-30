"use client";

import { BrandMark } from "./BrandMark";
import {
  RouteMapFigure,
  routeMapGroups,
  type PrintSede,
} from "./PrintRouteMap";
import { ANNUAL_KIND_LABEL, type AnnualUnitPlan } from "@/lib/annual";
import { formatDate, MONTH_NAMES } from "@/lib/routes";
import type { Unit } from "@/lib/types";

const MONTHS_SHORT = [
  "jan", "fev", "mar", "abr", "mai", "jun",
  "jul", "ago", "set", "out", "nov", "dez",
];

function entryDateLabel(plan: AnnualUnitPlan, month: number): string {
  const entry = plan.entries[month - 1];
  if (entry.kind === "realizada" || entry.kind === "planejada") {
    return entry.dates.map((d) => formatDate(d).slice(0, 5)).join(", ");
  }
  if (entry.kind === "projetada" && entry.windowStart && entry.windowEnd) {
    return `${entry.windowStart.slice(8, 10)}–${entry.windowEnd.slice(8, 10)}/${String(month).padStart(2, "0")}`;
  }
  return "—";
}

/**
 * Folha imprimível do planejamento ANUAL (2026-12-30, pedido da
 * chefia para o cliente de portas corta-fogo): mapa de rotas do
 * filtro na primeira página e, a partir da segunda, o ano em
 * tabela. Filtrado (cliente/unidade), cada unidade ganha a tabela
 * detalhada mês × visita; geral, matriz unidade × mês compacta.
 * Oculta na tela; só aparece na impressão no modo "annual"
 * (portal direto no body, como as outras folhas A4).
 */
export function PrintAnnual({
  plans,
  year,
  today,
  title,
  filterLabel,
  detailed,
  responsible,
  sedeAddress,
  clientLabel,
  sede,
  mapImageUrl,
  groupOrder,
}: {
  plans: AnnualUnitPlan[];
  year: number;
  today: Date;
  title: string;
  /** Rótulo do filtro ativo (cliente/unidade), ou null = geral. */
  filterLabel: string | null;
  /** Tabela detalhada por unidade (filtro ativo) × matriz geral. */
  detailed: boolean;
  responsible?: string;
  sedeAddress: string;
  clientLabel: (unit: {
    client: Unit["client"];
    name?: string;
    linkedGroup?: string | null;
    linkedName?: string | null;
  }) => string;
  sede: PrintSede;
  mapImageUrl?: string | null;
  groupOrder?: Map<string, number>;
}) {
  const generatedAt = formatDate(
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`,
  );
  const mapGroups = routeMapGroups(
    plans.map((p) => p.unit),
    groupOrder,
  );
  const totalVisits = plans.reduce((sum, p) => sum + p.total, 0);

  return (
    <section className="print-annual" aria-hidden="true">
      {plans.length > 0 && (
        <section className="pp-map-page">
          <h2>
            Mapa de rotas — Planejamento anual de {year}
            {filterLabel ? ` · ${filterLabel}` : ""}
          </h2>
          <div className="pp-map-layout">
            <div className="pp-map-figure">
              <RouteMapFigure
                groups={mapGroups}
                sede={sede}
                mapImageUrl={mapImageUrl}
              />
            </div>
            <div className="pp-map-legend">
              {mapGroups.map((g) => (
                <div className="pp-legend-group" key={g.group}>
                  <p className="pp-legend-head" style={{ background: g.color }}>
                    {g.index + 1}. {g.group} · {clientLabel(g.units[0])}
                  </p>
                  <ul>
                    {g.units.map((unit) => (
                      <li key={unit.id}>
                        <strong>{unit.name}</strong>
                        <span>
                          {unit.lat === null || unit.lng === null
                            ? "sem coordenadas no mapa"
                            : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <p className="pp-legend-sede">
                ★ {sede.label}: {sede.address}
              </p>
            </div>
          </div>
        </section>
      )}

      <header className="pp-head">
        <h1>
          <BrandMark size={26} /> {title} — Planejamento anual de {year}
          {filterLabel ? ` · ${filterLabel}` : ""}
        </h1>
        <p>
          {responsible ? `${responsible} · ` : ""}
          Sede: {sedeAddress} · {plans.length} unidade
          {plans.length === 1 ? "" : "s"} · {totalVisits} visitas no ano ·
          Gerado em {generatedAt}
        </p>
        <p>
          ✓ realizada (visita confirmada) · ○ planejada (agenda mensal já
          gerada, data exata) · ◌ projetada (periodicidade, janela da
          primeira/segunda semana — a data exata sai no planejamento do
          mês) · — sem visita prevista no mês.
        </p>
      </header>

      {plans.length === 0 ? (
        <p className="pp-empty">
          Nenhuma unidade neste filtro para o planejamento anual de {year}.
        </p>
      ) : detailed ? (
        plans.map((plan) => (
          <section className="pa-unit" key={plan.unit.id}>
            <div className="pp-day-head">
              <span>
                {plan.unit.name} · {clientLabel(plan.unit)}
              </span>
              <span className="pp-day-load">
                {plan.unit.serviceType ?? "—"} ·{" "}
                {plan.unit.frequencyMonths <= 1
                  ? "mensal"
                  : `a cada ${plan.unit.frequencyMonths} meses`}{" "}
                · {plan.total} visitas em {year}
              </span>
            </div>
            <p className="pa-address">
              {plan.unit.address} · {plan.unit.city} · {plan.unit.routeGroup}
              {plan.unit.notes ? ` · Obs.: ${plan.unit.notes}` : ""}
            </p>
            <table className="pa-table">
              <thead>
                <tr>
                  <th>Mês</th>
                  <th>Data prevista / planejada</th>
                  <th>Tipo de serviço</th>
                  <th>Situação</th>
                  <th>Observações</th>
                </tr>
              </thead>
              <tbody>
                {plan.entries.map((entry) => (
                  <tr key={entry.month}>
                    <td className="pa-month">
                      {MONTH_NAMES[entry.month - 1]}
                    </td>
                    <td>
                      {entry.kind === "realizada" ||
                      entry.kind === "planejada"
                        ? entry.dates.map(formatDate).join(", ") +
                          (entry.period
                            ? ` · ${entry.period === "manha" ? "manhã" : "tarde"}`
                            : "")
                        : entry.kind === "projetada" &&
                            entry.windowStart &&
                            entry.windowEnd
                          ? `${formatDate(entry.windowStart)} a ${formatDate(entry.windowEnd)} (janela prevista)`
                          : "—"}
                    </td>
                    <td>{plan.unit.serviceType ?? "—"}</td>
                    <td className={`pa-kind pa-kind-${entry.kind}`}>
                      {ANNUAL_KIND_LABEL[entry.kind]}
                    </td>
                    <td className="pa-obs" />
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))
      ) : (
        <table className="pa-matrix">
          <thead>
            <tr>
              <th className="pa-matrix-unit">Unidade</th>
              {MONTHS_SHORT.map((name) => (
                <th key={name}>{name}</th>
              ))}
              <th>total</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((plan) => (
              <tr key={plan.unit.id}>
                <td className="pa-matrix-unit">
                  <strong>{plan.unit.name}</strong>
                  <small>
                    {clientLabel(plan.unit)} · {plan.unit.serviceType ?? "—"}
                  </small>
                </td>
                {plan.entries.map((entry) => (
                  <td
                    key={entry.month}
                    className={`pa-cell pa-kind-${entry.kind}`}
                  >
                    {entry.kind === "sem-visita"
                      ? "—"
                      : `${ANNUAL_KIND_LABEL[entry.kind].slice(0, 1)} ${entryDateLabel(plan, entry.month)}`}
                  </td>
                ))}
                <td className="pa-cell">
                  <strong>{plan.total}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <footer className="pp-foot">
        <p>
          As datas projetadas seguem a periodicidade de cada manutenção e
          a janela da primeira/segunda semana do mês, em horário
          comercial; o planejamento mensal detalhado (dia, período e
          equipe) é gerado mês a mês na agenda. A execução é registrada
          no Produttivo; esta folha é o planejamento e o controle de
          gestão.
        </p>
      </footer>
    </section>
  );
}
