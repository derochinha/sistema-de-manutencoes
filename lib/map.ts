import { isDue, nextDueDate, visitedInMonth } from "./routes";
import type { Unit } from "./types";

/**
 * Mapa das unidades: Leaflet + tiles OpenStreetMap na tela e imagem
 * gerada a partir dos mesmos tiles para a folha impressa.
 *
 * Por que não Google Maps embutido: o mapa do Google com vários
 * marcadores exige chave de API com faturamento habilitado. O
 * OpenStreetMap é gratuito e sem chave; os botões "Rota" continuam
 * abrindo o Google Maps, como antes.
 */

/** Cores dos agrupamentos (mesmas no mapa da tela, no print e na legenda). */
export const GROUP_COLORS = [
  "#d32f2f", "#7b1fa2", "#1565c0", "#2e7d32",
  "#ef6c00", "#00838f", "#6d4c41", "#c2185b",
  "#455a64", "#827717", "#4e342e", "#283593",
];

export function groupColor(index: number): string {
  return GROUP_COLORS[index % GROUP_COLORS.length];
}

/** Agrupamentos na ordem em que aparecem no cadastro (numeração estável). */
export function groupOrder(units: Unit[]): Map<string, number> {
  const order = new Map<string, number>();
  for (const unit of units) {
    if (!order.has(unit.routeGroup)) order.set(unit.routeGroup, order.size);
  }
  return order;
}

export type UnitMapStatus = "visitada" | "vencida" | "pendente";

export function unitMapStatus(unit: Unit, today: Date): UnitMapStatus {
  if (visitedInMonth(unit, today.getFullYear(), today.getMonth() + 1)) return "visitada";
  const due = nextDueDate(unit);
  const todayIso = today.toISOString().slice(0, 10);
  if ((due !== null && due < todayIso) || isDue(unit, today)) {
    return due !== null && due < todayIso ? "vencida" : "pendente";
  }
  return "pendente";
}

export const STATUS_SYMBOL: Record<UnitMapStatus, string> = {
  visitada: "✓",
  vencida: "▲",
  pendente: "○",
};

export const STATUS_LABEL: Record<UnitMapStatus, string> = {
  visitada: "visitada neste mês",
  vencida: "vencida",
  pendente: "a visitar",
};

export interface MapPoint {
  lat: number;
  lng: number;
}

/* ------------------------------------------------------------------ */
/* Imagem do mapa para impressão (tiles OSM montados em canvas)        */
/* ------------------------------------------------------------------ */

const TILE_SIZE = 256;

function lngToWorldX(lng: number, zoom: number): number {
  return ((lng + 180) / 360) * TILE_SIZE * 2 ** zoom;
}

function latToWorldY(lat: number, zoom: number): number {
  const rad = (lat * Math.PI) / 180;
  return (
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
    TILE_SIZE *
    2 ** zoom
  );
}

function loadTile(zoom: number, x: number, y: number): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => reject(new Error("tile timeout")), 9000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error("tile error"));
    };
    img.src = `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`;
  });
}

export interface PrintMapUnit {
  unit: Unit;
  groupIndex: number;
}

/**
 * Gera a imagem do mapa com ruas para a folha do quadro: baixa a grade
 * de tiles do OpenStreetMap que cobre as unidades + sede, desenha em
 * canvas (linhas por agrupamento, marcadores numerados, sede com ★ e
 * nomes) e devolve um data URL PNG. Lança erro se os tiles falharem
 * (sem internet), para quem chama cair no mapa esquemático.
 */
export async function generatePrintMapImage(
  located: PrintMapUnit[],
  sede: MapPoint & { label: string },
): Promise<string> {
  const points: MapPoint[] = [
    ...located.map(({ unit }) => ({ lat: unit.lat as number, lng: unit.lng as number })),
    sede,
  ];
  if (!points.length) throw new Error("sem coordenadas");

  // Zoom: o maior em que a área caiba em ~1600px (resolução boa p/ A3
  // sem baixar tiles demais — uma grade típica aqui tem ~40 tiles).
  let zoom = 15;
  let minX = 0;
  let maxX = 0;
  let minY = 0;
  let maxY = 0;
  for (; zoom >= 10; zoom--) {
    const xs = points.map((p) => lngToWorldX(p.lng, zoom));
    const ys = points.map((p) => latToWorldY(p.lat, zoom));
    minX = Math.min(...xs);
    maxX = Math.max(...xs);
    minY = Math.min(...ys);
    maxY = Math.max(...ys);
    if (maxX - minX <= 1450 && maxY - minY <= 1450) break;
  }

  const PAD = 90;
  const width = Math.ceil(maxX - minX) + PAD * 2;
  const height = Math.ceil(maxY - minY) + PAD * 2;
  const originX = minX - PAD;
  const originY = minY - PAD;
  const project = (p: MapPoint) => ({
    x: lngToWorldX(p.lng, zoom) - originX,
    y: latToWorldY(p.lat, zoom) - originY,
  });

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas indisponível");
  ctx.fillStyle = "#e8ece7";
  ctx.fillRect(0, 0, width, height);

  const tileMinX = Math.floor(originX / TILE_SIZE);
  const tileMaxX = Math.floor((originX + width) / TILE_SIZE);
  const tileMinY = Math.floor(originY / TILE_SIZE);
  const tileMaxY = Math.floor((originY + height) / TILE_SIZE);
  const jobs: Promise<boolean>[] = [];
  for (let tx = tileMinX; tx <= tileMaxX; tx++) {
    for (let ty = tileMinY; ty <= tileMaxY; ty++) {
      jobs.push(
        loadTile(zoom, tx, ty)
          .then((img) => {
            ctx.drawImage(img, tx * TILE_SIZE - originX, ty * TILE_SIZE - originY);
            return true;
          })
          .catch(() => false),
      );
    }
  }
  const results = await Promise.all(jobs);
  const failed = results.filter((ok) => !ok).length;
  if (failed > Math.max(2, results.length * 0.25)) {
    throw new Error("tiles do OpenStreetMap indisponíveis");
  }

  // Linhas ligando as paradas de cada agrupamento, na ordem cadastrada.
  const byGroup = new Map<number, PrintMapUnit[]>();
  for (const item of located) {
    const list = byGroup.get(item.groupIndex) ?? [];
    list.push(item);
    byGroup.set(item.groupIndex, list);
  }
  for (const [index, items] of byGroup) {
    if (items.length < 2) continue;
    const pts = items.map(({ unit }) =>
      project({ lat: unit.lat as number, lng: unit.lng as number }),
    );
    for (const [stroke, lineWidth] of [
      ["rgba(255,255,255,0.9)", 9],
      [groupColor(index), 5],
    ] as const) {
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.stroke();
    }
  }

  const label = (text: string, x: number, y: number, align: CanvasTextAlign, bold = false) => {
    ctx.font = `${bold ? "700" : "600"} 25px system-ui, -apple-system, 'Segoe UI', Arial, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(255,255,255,0.92)";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = "#111";
    ctx.fillText(text, x, y);
  };

  for (const { unit, groupIndex } of located) {
    const p = project({ lat: unit.lat as number, lng: unit.lng as number });
    ctx.beginPath();
    ctx.arc(p.x, p.y, 21, 0, Math.PI * 2);
    ctx.fillStyle = groupColor(groupIndex);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#fff";
    ctx.stroke();
    ctx.font = "700 23px system-ui, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    ctx.fillText(String(groupIndex + 1), p.x, p.y + 1);
    const flip = p.x > width - 330;
    label(unit.name, flip ? p.x - 28 : p.x + 28, p.y, flip ? "right" : "left");
  }

  const sedePos = project(sede);
  ctx.beginPath();
  ctx.arc(sedePos.x, sedePos.y, 25, 0, Math.PI * 2);
  ctx.fillStyle = "#11161c";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#fff";
  ctx.stroke();
  ctx.font = "26px system-ui, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffd600";
  ctx.fillText("★", sedePos.x, sedePos.y + 1);
  label(sede.label.toUpperCase(), sedePos.x - 32, sedePos.y - 22, "right", true);

  // Atribuição exigida pela licença dos dados/tiles do OpenStreetMap.
  const attribution = "© OpenStreetMap contributors";
  ctx.font = "600 19px system-ui, Arial, sans-serif";
  const textWidth = ctx.measureText(attribution).width;
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillRect(width - textWidth - 18, height - 32, textWidth + 18, 32);
  ctx.fillStyle = "#333";
  ctx.textAlign = "right";
  ctx.fillText(attribution, width - 9, height - 15);

  return canvas.toDataURL("image/png");
}
