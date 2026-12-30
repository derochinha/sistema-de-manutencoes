"use client";

import { useEffect, useRef } from "react";
import {
  groupColor,
  STATUS_LABEL,
  STATUS_SYMBOL,
  unitMapStatus,
  type MapPoint,
} from "@/lib/map";
import { fullAddress, unitRouteUrl } from "@/lib/routes";
import type { Unit } from "@/lib/types";

/**
 * Mapa interativo das unidades (Leaflet + OpenStreetMap, sem chave de
 * API). Marcador = cor e número do agrupamento (mesma numeração do
 * quadro impresso) com símbolo do status do mês. O Leaflet só carrega
 * no navegador (import dinâmico), então o SSR/build não quebra.
 */
export function UnitsMap({
  units,
  groupIndex,
  sede,
  sedeLabel,
  today,
  onOpen,
}: {
  /** Unidades visíveis (filtro/busca já aplicados). */
  units: Unit[];
  /** Numeração estável dos agrupamentos (todas as unidades). */
  groupIndex: Map<string, number>;
  sede: MapPoint;
  sedeLabel: string;
  today: Date;
  onOpen: (unitId: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  const located = units.filter((u) => u.lat !== null && u.lng !== null);
  const missing = units.length - located.length;
  // Assinatura do conjunto visível: recria marcadores quando filtro,
  // busca ou status mudam, sem mexer no mapa a cada render.
  const signature = located
    .map((u) => `${u.id}:${u.lat},${u.lng}:${unitMapStatus(u, today)}`)
    .join("|");

  useEffect(() => {
    let cancelled = false;
    let map: import("leaflet").Map | null = null;

    async function init() {
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;

      map = L.map(containerRef.current, {
        scrollWheelZoom: true,
        attributionControl: true,
      });
      map.attributionControl.setPrefix(false);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      }).addTo(map);

      const bounds: [number, number][] = [[sede.lat, sede.lng]];

      const sedeIcon = L.divIcon({
        className: "unit-map-marker",
        html: `<span class="unit-map-pin unit-map-pin-sede" aria-hidden="true">★</span>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      });
      L.marker([sede.lat, sede.lng], { icon: sedeIcon, title: sedeLabel })
        .addTo(map)
        .bindPopup(() => {
          const el = document.createElement("div");
          el.className = "unit-map-popup";
          const title = document.createElement("strong");
          title.textContent = sedeLabel;
          el.append(title);
          return el;
        });

      for (const unit of located) {
        const index = groupIndex.get(unit.routeGroup) ?? 0;
        const status = unitMapStatus(unit, today);
        bounds.push([unit.lat as number, unit.lng as number]);
        const icon = L.divIcon({
          className: "unit-map-marker",
          html:
            `<span class="unit-map-pin" style="background:${groupColor(index)}">` +
            `${index + 1}<small>${STATUS_SYMBOL[status]}</small></span>`,
          iconSize: [36, 36],
          iconAnchor: [18, 18],
        });
        L.marker([unit.lat as number, unit.lng as number], {
          icon,
          title: unit.name,
        })
          .addTo(map)
          .bindPopup(() => {
            const el = document.createElement("div");
            el.className = "unit-map-popup";
            const title = document.createElement("strong");
            title.textContent = unit.name;
            const meta = document.createElement("div");
            meta.textContent =
              `${unit.routeGroup} · ${STATUS_SYMBOL[status]} ${STATUS_LABEL[status]}` +
              (unit.serviceType ? ` · ${unit.serviceType}` : "");
            const address = document.createElement("div");
            address.textContent = fullAddress(unit);
            const actions = document.createElement("div");
            actions.className = "unit-map-popup-actions";
            const open = document.createElement("button");
            open.type = "button";
            open.textContent = "Abrir detalhe";
            open.addEventListener("click", () => onOpenRef.current(unit.id));
            const route = document.createElement("a");
            route.href = unitRouteUrl(unit);
            route.target = "_blank";
            route.rel = "noreferrer";
            route.textContent = "➤ Rota no Google Maps";
            actions.append(open, route);
            el.append(title, meta, address, actions);
            return el;
          });
      }

      if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [28, 28] });
      } else {
        map.setView([sede.lat, sede.lng], 12);
      }
    }

    void init();
    return () => {
      cancelled = true;
      map?.remove();
    };
    // signature resume units/status; sede e groupIndex são estáveis.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  const visibleGroups = [...new Set(located.map((u) => u.routeGroup))];

  return (
    <section className="card" aria-label="Mapa das unidades">
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="m-0 min-w-0 text-[1.05rem] font-bold text-ink">Mapa das unidades</h2>
        <span className="badge badge-neutral">
          {located.length} no mapa{missing > 0 ? ` · ${missing} sem coordenadas` : ""}
        </span>
        <span className="text-[0.86rem] text-muted">
          ★ sede · ✓ visitada · ▲ vencida · ○ a visitar
        </span>
      </div>
      <div
        ref={containerRef}
        className="units-map h-[340px] w-full overflow-hidden rounded-lg border border-line bg-segmented-bg sm:h-[440px]"
        role="application"
        aria-label="Mapa interativo com as unidades e a sede"
      />
      {visibleGroups.length > 0 && (
        <ul className="m-0 mt-3 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-[0.86rem] text-muted">
          {visibleGroups.map((group) => {
            const index = groupIndex.get(group) ?? 0;
            return (
              <li key={group} className="flex items-center gap-1.5">
                <span
                  className="grid h-5 w-5 flex-none place-items-center rounded-full text-[0.72rem] font-bold text-white"
                  style={{ background: groupColor(index) }}
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                {group}
              </li>
            );
          })}
        </ul>
      )}
      {missing > 0 && (
        <p className="m-0 mt-2 text-[0.86rem] text-muted">
          {missing} unidade{missing > 1 ? "s" : ""} sem coordenadas cadastradas não
          aparece{missing > 1 ? "m" : ""} no mapa, mas segue{missing > 1 ? "m" : ""} na
          lista abaixo com o botão de rota.
        </p>
      )}
    </section>
  );
}
