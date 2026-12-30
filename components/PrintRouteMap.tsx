"use client";

import { groupColor } from "@/lib/map";
import type { Unit } from "@/lib/types";

export interface PrintSede {
  label: string;
  address: string;
  lat: number;
  lng: number;
}

export interface RouteMapGroup {
  group: string;
  units: Unit[];
  color: string;
  index: number;
}

/**
 * Agrupa unidades para o mapa impresso. `order` (opcional) fixa a
 * numeração/cor de cada agrupamento — a agenda passa a ordem de todas
 * as unidades para o número bater com o quadro, mesmo imprimindo só
 * as unidades planejadas do mês.
 */
export function routeMapGroups(
  units: Unit[],
  order?: Map<string, number>,
): RouteMapGroup[] {
  const map = new Map<string, Unit[]>();
  for (const unit of units) {
    const list = map.get(unit.routeGroup) ?? [];
    list.push(unit);
    map.set(unit.routeGroup, list);
  }
  return [...map.entries()]
    .map(([group, groupUnits], fallbackIndex) => {
      const index = order?.get(group) ?? fallbackIndex;
      return { group, units: groupUnits, color: groupColor(index), index };
    })
    .sort((a, b) => a.index - b.index);
}

/**
 * Figura do mapa de rotas para impressão: imagem com ruas gerada dos
 * tiles do OpenStreetMap (lib/map.ts) quando preparada; sem ela
 * (Ctrl+P direto ou tiles indisponíveis), esquemático SVG projetando
 * lat/lng. Usada no quadro mapa/checklist e na primeira página da
 * impressão da agenda mensal. Unidades sem coordenadas não aparecem
 * no mapa (continuam nas listas/legenda de quem chama).
 */
export function RouteMapFigure({
  groups,
  sede,
  mapImageUrl,
}: {
  groups: RouteMapGroup[];
  sede: PrintSede;
  /** PNG do mapa com ruas (data URL) já gerado, ou null p/ esquemático. */
  mapImageUrl?: string | null;
}) {
  const located = groups.flatMap((g) =>
    g.units.filter((u) => u.lat !== null && u.lng !== null),
  );
  const points = [
    ...located.map((u) => ({ lat: u.lat as number, lng: u.lng as number })),
    { lat: sede.lat, lng: sede.lng },
  ];

  // Projeção simples: x = lng * cos(lat média), y = -lat, ajustada à caixa.
  const W = 780;
  const H = 1040;
  const PAD = 56;
  const meanLat =
    points.reduce((acc, p) => acc + p.lat, 0) / Math.max(points.length, 1);
  const kx = Math.cos((meanLat * Math.PI) / 180);
  const raw = points.map((p) => ({ x: p.lng * kx, y: -p.lat }));
  const minX = Math.min(...raw.map((p) => p.x));
  const maxX = Math.max(...raw.map((p) => p.x));
  const minY = Math.min(...raw.map((p) => p.y));
  const maxY = Math.max(...raw.map((p) => p.y));
  const scale = Math.min(
    (W - PAD * 2) / Math.max(maxX - minX, 0.001),
    (H - PAD * 2) / Math.max(maxY - minY, 0.001),
  );
  const offX = (W - (maxX - minX) * scale) / 2;
  const offY = (H - (maxY - minY) * scale) / 2;
  const project = (lat: number, lng: number) => ({
    x: offX + (lng * kx - minX) * scale,
    y: offY + (-lat - minY) * scale,
  });
  const sedePos = project(sede.lat, sede.lng);

  return (
    <>
      {mapImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={mapImageUrl} alt="Mapa das rotas com ruas (OpenStreetMap)" />
      ) : (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width={W}
          height={H}
          role="img"
          aria-label="Mapa esquemático das rotas"
        >
          <rect x={0} y={0} width={W} height={H} fill="#f4f6f4" />
          {groups.map((g) => {
            const pts = g.units
              .filter((u) => u.lat !== null && u.lng !== null)
              .map((u) => project(u.lat as number, u.lng as number));
            if (pts.length < 2) return null;
            return (
              <polyline
                key={`line-${g.group}`}
                points={pts
                  .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                  .join(" ")}
                fill="none"
                stroke={g.color}
                strokeWidth={3.5}
                strokeLinejoin="round"
                opacity={0.85}
              />
            );
          })}
          {groups.map((g) =>
            g.units
              .filter((u) => u.lat !== null && u.lng !== null)
              .map((u) => {
                const p = project(u.lat as number, u.lng as number);
                const flip = p.x > W - 210;
                return (
                  <g key={u.id}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={13}
                      fill={g.color}
                      stroke="#fff"
                      strokeWidth={3}
                    />
                    <text
                      x={p.x}
                      y={p.y + 5}
                      textAnchor="middle"
                      fontSize={14}
                      fontWeight={700}
                      fill="#fff"
                    >
                      {g.index + 1}
                    </text>
                    <text
                      x={flip ? p.x - 17 : p.x + 17}
                      y={p.y + 5}
                      textAnchor={flip ? "end" : "start"}
                      fontSize={15}
                      fontWeight={600}
                      fill="#111"
                      stroke="#fff"
                      strokeWidth={3.5}
                      paintOrder="stroke"
                    >
                      {u.name}
                    </text>
                  </g>
                );
              }),
          )}
          <g>
            <circle
              cx={sedePos.x}
              cy={sedePos.y}
              r={16}
              fill="#111"
              stroke="#fff"
              strokeWidth={3}
            />
            <text
              x={sedePos.x}
              y={sedePos.y + 6}
              textAnchor="middle"
              fontSize={17}
              fill="#ffd600"
            >
              ★
            </text>
            <text
              x={sedePos.x - 20}
              y={sedePos.y - 14}
              textAnchor="end"
              fontSize={15}
              fontWeight={700}
              fill="#111"
              stroke="#fff"
              strokeWidth={3.5}
              paintOrder="stroke"
            >
              {sede.label.toUpperCase()}
            </text>
          </g>
        </svg>
      )}
      <p className="pb-map-note">
        {mapImageUrl
          ? "Mapa com ruas: © OpenStreetMap contributors. Números = agrupamentos; ★ = sede."
          : "Mapa esquemático a partir das coordenadas cadastradas (sem escala de ruas). Imprima pelo botão da tela para gerar o mapa com ruas."}
      </p>
    </>
  );
}
