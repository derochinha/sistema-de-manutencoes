"use client";

import { formatDate, fullAddress, lastVisitDate, visitedInMonth } from "@/lib/routes";
import type { Unit } from "@/lib/types";
import {
  RouteMapFigure,
  routeMapGroups,
  type PrintSede,
} from "./PrintRouteMap";

export type { PrintSede };

/**
 * Quadro imprimível: mapa à esquerda e checklist de visitas à direita.
 * O mapa é a imagem com ruas gerada dos tiles do OpenStreetMap
 * (lib/map.ts) quando ela já foi preparada; sem ela (Ctrl+P direto ou
 * tiles indisponíveis), cai no esquemático SVG projetando lat/lng.
 * Fica oculto na tela e só aparece na impressão (CSS @media print).
 * Unidades sem coordenadas aparecem apenas na checklist.
 */
export function PrintBoard({
  units,
  today,
  title,
  responsible,
  sede,
  clientLabel,
  mapImageUrl,
}: {
  units: Unit[];
  today: Date;
  title: string;
  responsible?: string;
  sede: PrintSede;
  clientLabel: (unit: Unit) => string;
  /** PNG do mapa com ruas (data URL) já gerado, ou null p/ esquemático. */
  mapImageUrl?: string | null;
}) {
  const groups = routeMapGroups(units);

  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const monthLabel = today.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  return (
    <section className="print-board" aria-hidden="true">
      <header className="pb-head">
        <h1>{title}</h1>
        <p>
          Mês: ____/____&nbsp;&nbsp; {responsible ?? "Responsável: ______________________"}
          &nbsp;&nbsp; ★{" "}
          {sede.label}: {sede.address}&nbsp;&nbsp;·&nbsp;&nbsp;Gerado em{" "}
          {formatDate(today.toISOString().slice(0, 10))} ({monthLabel})
        </p>
      </header>

      <div className="pb-body">
        <div className="pb-map">
          <RouteMapFigure groups={groups} sede={sede} mapImageUrl={mapImageUrl} />
        </div>

        <div className="pb-checklist">
          {groups.map((g) => (
            <div className="pb-group" key={g.group}>
              <div className="pb-group-head" style={{ background: g.color }}>
                <span>
                  {g.index + 1}. {g.group.toUpperCase()} · {clientLabel(g.units[0])}
                </span>
                {g.units[0]?.routeNote && <span className="pb-note">{g.units[0].routeNote}</span>}
              </div>
              {g.units.map((unit) => {
                const visited = visitedInMonth(unit, year, month);
                const last = lastVisitDate(unit);
                return (
                  <div className="pb-unit" key={unit.id}>
                    <span className={`pb-check${visited ? " done" : ""}`}>{visited ? "✓" : ""}</span>
                    <span className="pb-unit-main">
                      <strong>{unit.name}</strong>
                      <small>{fullAddress(unit)}</small>
                    </span>
                    <span className="pb-status">
                      {visited
                        ? `visitada ${formatDate(last)}`
                        : last
                          ? `última ${formatDate(last)}`
                          : "sem visita"}
                    </span>
                    <span className="pb-date">___/___</span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <footer className="pb-foot">
        Tempos = deslocamento médio estimado saindo e voltando para a sede, sem o tempo de
        atendimento.
        {mapImageUrl ? " Mapa: © OpenStreetMap contributors (openstreetmap.org/copyright)." : ""}
      </footer>
    </section>
  );
}
