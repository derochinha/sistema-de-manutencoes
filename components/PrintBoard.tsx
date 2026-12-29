"use client";

import { formatDate, fullAddress, lastVisitDate, visitedInMonth } from "@/lib/routes";
import type { Unit } from "@/lib/types";

export interface PrintSede {
  label: string;
  address: string;
  lat: number;
  lng: number;
}

const GROUP_COLORS = [
  "#d32f2f", "#7b1fa2", "#1565c0", "#2e7d32",
  "#ef6c00", "#00838f", "#6d4c41", "#c2185b",
  "#455a64", "#827717", "#4e342e", "#283593",
];

interface Group {
  group: string;
  units: Unit[];
  color: string;
  index: number;
}

/**
 * Quadro imprimível: mapa esquemático (SVG projetando lat/lng, sem tiles
 * externos) à esquerda e checklist de visitas à direita. Fica oculto na
 * tela e só aparece na impressão (ver CSS @media print em globals.css).
 * Unidades sem coordenadas aparecem apenas na checklist.
 */
export function PrintBoard({
  units,
  today,
  title,
  responsible,
  sede,
  clientLabel,
}: {
  units: Unit[];
  today: Date;
  title: string;
  responsible?: string;
  sede: PrintSede;
  clientLabel: (unit: Unit) => string;
}) {
  const map = new Map<string, Unit[]>();
  for (const unit of units) {
    const list = map.get(unit.routeGroup) ?? [];
    list.push(unit);
    map.set(unit.routeGroup, list);
  }
  const groups: Group[] = [...map.entries()].map(([group, groupUnits], index) => ({
    group,
    units: groupUnits,
    color: GROUP_COLORS[index % GROUP_COLORS.length],
    index,
  }));

  const located = units.filter((u) => u.lat !== null && u.lng !== null);
  const points = [
    ...located.map((u) => ({ lat: u.lat as number, lng: u.lng as number })),
    { lat: sede.lat, lng: sede.lng },
  ];

  // Projeção simples: x = lng * cos(lat média), y = -lat, ajustada à caixa.
  const W = 780;
  const H = 1040;
  const PAD = 56;
  const meanLat = points.reduce((acc, p) => acc + p.lat, 0) / Math.max(points.length, 1);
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
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Mapa esquemático das rotas">
            <rect x={0} y={0} width={W} height={H} fill="#f4f6f4" />
            {groups.map((g) => {
              const pts = g.units
                .filter((u) => u.lat !== null && u.lng !== null)
                .map((u) => project(u.lat as number, u.lng as number));
              if (pts.length < 2) return null;
              return (
                <polyline
                  key={`line-${g.group}`}
                  points={pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}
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
                      <circle cx={p.x} cy={p.y} r={13} fill={g.color} stroke="#fff" strokeWidth={3} />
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
              <circle cx={sedePos.x} cy={sedePos.y} r={16} fill="#111" stroke="#fff" strokeWidth={3} />
              <text x={sedePos.x} y={sedePos.y + 6} textAnchor="middle" fontSize={17} fill="#ffd600">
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
          <p className="pb-map-note">
            Mapa esquemático a partir das coordenadas cadastradas (sem escala de ruas).
          </p>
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
      </footer>
    </section>
  );
}
