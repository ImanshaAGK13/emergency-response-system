import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import type { DispatchRecord, Incident, ResponseUnit, Station } from '../types/aegis';
import { gridToLatLng } from '../utils/badges';
import { resolveTheme, subscribeThemeChanges, type ResolvedTheme } from '../utils/theme';

export type TacticalMapStyle = 'street' | 'satellite' | 'tactical';

export type TacticalMapSelection =
  | { kind: 'incident'; id: string; title: string; location: string; badge: string; status: string; meta: string; notes: string }
  | { kind: 'unit'; id: string; title: string; location: string; badge: string; status: string; meta: string; notes: string }
  | { kind: 'station'; id: string; title: string; location: string; badge: string; status: string; meta: string; notes: string };

interface TacticalLeafletMapProps {
  incidents: Incident[];
  units: ResponseUnit[];
  stations: Station[];
  dispatches: DispatchRecord[];
  allIncidents: Incident[];
  showMarine: boolean;
  mapStyle?: TacticalMapStyle;
  zoomLevel: number;
  recenterSeq: number;
  viewTarget?: { center: [number, number]; zoom: number; seq: number };
  selectedId?: string;
  onSelectEntity: (entity: TacticalMapSelection) => void;
  onZoomChange?: (leafletZoom: number) => void;
}

const DEFAULT_CENTER: [number, number] = [6.9271, 79.8612];
const DEFAULT_ZOOM = 12;

function getTileUrl(style: TacticalMapStyle, theme: ResolvedTheme): string {
  if (style === 'satellite') {
    return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  }
  if (style === 'tactical') {
    const cartoVariant = theme === 'light' ? 'light_all' : 'dark_all';
    return `https://{s}.basemaps.cartocdn.com/${cartoVariant}/{z}/{x}/{y}{r}.png`;
  }
  return 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const SVG_ICONS = {
  station: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/></svg>',
  FIRE: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>',
  HOSPITAL: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 10H6"/><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.28a1 1 0 0 0-.684-.948l-1.923-.641a1 1 0 0 1-.578-.502l-1.539-3.076A1 1 0 0 0 16.382 8H14"/><path d="M8 8v4"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>',
  COAST_GUARD: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.94 5.34 2.81 7.76"/><path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M12 10v4"/></svg>',
  POLICE: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/></svg>',
};

function getIncidentCoords(inc: Incident): [number, number] {
  if (typeof inc.latitude === 'number' && typeof inc.longitude === 'number') {
    return [inc.latitude, inc.longitude];
  }
  const { lat, lng } = gridToLatLng(inc.mapX, inc.mapY);
  return [lat, lng];
}

function getEntityCoords(entity: {
  mapX: number;
  mapY: number;
  latitude?: number;
  longitude?: number;
}): [number, number] {
  if (typeof entity.latitude === 'number' && typeof entity.longitude === 'number') {
    return [entity.latitude, entity.longitude];
  }
  const { lat, lng } = gridToLatLng(entity.mapX, entity.mapY);
  return [lat, lng];
}

// Offline vector fallback ONLY shown if external map tiles fail to load (Colombo / Sri Lanka West Coast)
const OFFLINE_LANDMASS_POLYGONS: Array<[number, number][]> = [
  [
    [6.995, 79.845],
    [6.995, 79.935],
    [6.845, 79.935],
    [6.845, 79.862],
    [6.890, 79.853],
    [6.935, 79.842],
    [6.968, 79.847],
  ],
];

const OFFLINE_ARTERIAL_ROADS: Array<[number, number][]> = [
  // Galle Road (A2) Coastal Spine
  [
    [6.935, 79.845],
    [6.912, 79.851],
    [6.882, 79.859],
    [6.848, 79.865],
  ],
  // Kandy Road / Peliyagoda - Maradana (A1)
  [
    [6.933, 79.846],
    [6.931, 79.866],
    [6.948, 79.884],
    [6.972, 79.908],
  ],
  // High Level Road / Borella Spine (A4)
  [
    [6.916, 79.861],
    [6.914, 79.878],
    [6.895, 79.898],
    [6.875, 79.920],
  ],
];

export function TacticalLeafletMap({
  incidents,
  units,
  stations,
  dispatches,
  allIncidents,
  showMarine,
  mapStyle = 'street',
  zoomLevel,
  recenterSeq,
  viewTarget,
  selectedId,
  onSelectEntity,
  onZoomChange,
}: TacticalLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectEntity);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => resolveTheme());
  const [tilesOffline, setTilesOffline] = useState(false);

  useEffect(() => {
    return subscribeThemeChanges(() => {
      setResolvedTheme(resolveTheme());
    });
  }, []);

  useEffect(() => {
    onSelectRef.current = onSelectEntity;
  }, [onSelectEntity]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: false,
      attributionControl: false,
    });

    const tileLayer = L.tileLayer(getTileUrl(mapStyle, resolveTheme()), {
      maxZoom: 19,
      minZoom: 7,
      crossOrigin: true,
    }).addTo(map);

    tileLayer.on('tileload', () => setTilesOffline(false));
    tileLayer.on('tileerror', () => setTilesOffline(true));

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    tileLayerRef.current = tileLayer;
    layerGroupRef.current = group;

    map.on('zoomend', () => {
      onZoomChange?.(map.getZoom());
    });

    // Recalculate dimensions after page entrance animation / container resize
    const timer = window.setTimeout(() => map.invalidateSize(), 260);
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => map.invalidateSize());
      ro.observe(el);
    }

    return () => {
      window.clearTimeout(timer);
      ro?.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onZoomChange]);

  useEffect(() => {
    const tileLayer = tileLayerRef.current;
    if (!tileLayer) return;
    setTilesOffline(false);
    tileLayer.setUrl(getTileUrl(mapStyle, resolvedTheme));
  }, [mapStyle, resolvedTheme]);

  // Sync external zoom controls cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (map.getZoom() !== zoomLevel) {
      map.setZoom(zoomLevel, { animate: true });
    }
  }, [zoomLevel]);

  // Recenter when triggered
  useEffect(() => {
    const map = mapRef.current;
    if (!map || recenterSeq === 0) return;
    map.setView(DEFAULT_CENTER, DEFAULT_ZOOM, { animate: true });
  }, [recenterSeq]);

  // Fly to explicit view presets (Colombo vs All Sri Lanka)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !viewTarget || viewTarget.seq === 0) return;
    map.flyTo(viewTarget.center, viewTarget.zoom, { duration: 0.55 });
  }, [viewTarget]);

  // Render marine zone, dispatch route lines, stations, units, and incidents (and offline fallback if needed)
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (tilesOffline) {
      const isLight = resolvedTheme === 'light';
      OFFLINE_LANDMASS_POLYGONS.forEach((poly) => {
        L.polygon(poly, {
          color: isLight ? '#CBD5E1' : '#27272A',
          weight: 1,
          opacity: 0.85,
          fillColor: isLight ? '#E2E8F0' : '#121318',
          fillOpacity: 0.65,
          interactive: false,
        }).addTo(group);
      });
      OFFLINE_ARTERIAL_ROADS.forEach((road) => {
        L.polyline(road, {
          color: isLight ? '#94A3B8' : '#3F3F46',
          weight: 1.5,
          opacity: 0.65,
          interactive: false,
        }).addTo(group);
      });
    }

    if (showMarine) {
      L.polygon(
        [
          [6.985, 79.790],
          [6.985, 79.845],
          [6.935, 79.841],
          [6.880, 79.851],
          [6.845, 79.858],
          [6.845, 79.790],
        ],
        {
          color: '#0D9488',
          weight: 2,
          opacity: 0.75,
          dashArray: '6 5',
          fillColor: '#14B8A6',
          fillOpacity: 0.14,
          interactive: false,
        }
      ).addTo(group);
    }

    // Active dispatch vectors
    dispatches
      .filter((d) => d.stage !== 'Completed')
      .forEach((d) => {
        const unit = units.find((u) => u.code === d.unitCode);
        const inc = allIncidents.find((i) => !i.archived && i.id === d.incidentId);
        if (!unit || !inc) return;
        const unitPos = getEntityCoords(unit);
        const incCoords = getIncidentCoords(inc);
        L.polyline([unitPos, incCoords], {
          color: d.stage === 'On Scene' ? '#059669' : '#D97706',
          weight: 3,
          dashArray: '7 5',
          opacity: 0.9,
          interactive: false,
        }).addTo(group);
      });

    // Stations
    stations.forEach((s) => {
      const [lat, lng] = getEntityCoords(s);
      const isSelected = selectedId === s.id;
      const shortName = escapeHtml(s.name.split(' - ')[0]);
      const icon = L.divIcon({
        className: 'aegis-leaflet-marker',
        iconSize: [0, 0],
        html: `<button type="button" style="transform:translate(-50%,-50%)" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container/95 text-on-surface border ${
          isSelected ? 'border-primary ring-2 ring-primary/40' : 'border-outline-variant'
        } hover:border-primary cursor-pointer shadow-md whitespace-nowrap">${SVG_ICONS.station}<span class="font-label text-label-sm">${shortName}</span></button>`,
      });
      const marker = L.marker([lat, lng], { icon });
      marker.on('click', () => {
        mapRef.current?.flyTo([lat, lng], Math.max(mapRef.current.getZoom(), 14), { duration: 0.45 });
        onSelectRef.current({
          kind: 'station',
          id: s.id,
          title: s.name,
          location: s.zone,
          badge: s.service,
          status: `${s.capacityUsed}/${s.capacityTotal} ${s.capacityUnit}`,
          meta: s.contact,
          notes: `Facility operating at ${Math.round((s.capacityUsed / s.capacityTotal) * 100)}% capacity.`,
        });
      });
      marker.addTo(group);
    });

    // Units
    units.forEach((u) => {
      const [lat, lng] = getEntityCoords(u);
      const isSelected = selectedId === u.code;
      const svgIcon = SVG_ICONS[u.service];
      const label = escapeHtml(u.code.replace('UNIT-', ''));
      const icon = L.divIcon({
        className: 'aegis-leaflet-marker',
        iconSize: [0, 0],
        html: `<button type="button" style="transform:translate(-50%,-50%)" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container/95 text-on-surface border ${
          isSelected ? 'border-fire ring-2 ring-fire/40' : 'border-outline-variant'
        } hover:border-fire cursor-pointer shadow-md whitespace-nowrap">${svgIcon}<span class="font-label tabular-nums text-mono-sm">${label}</span></button>`,
      });
      const marker = L.marker([lat, lng], { icon });
      marker.on('click', () => {
        mapRef.current?.flyTo([lat, lng], Math.max(mapRef.current.getZoom(), 14), { duration: 0.45 });
        onSelectRef.current({
          kind: 'unit',
          id: u.code,
          title: `${u.vehicle} · ${u.team}`,
          location: u.stationName,
          badge: `${u.service} · ${u.availability}`,
          status: u.availability,
          meta: u.team,
          notes: `Assigned station: ${u.stationName}. Currently ${u.availability.toLowerCase()}.`,
        });
      });
      marker.addTo(group);
    });

    // Incidents
    incidents.forEach((inc) => {
      const coords = getIncidentCoords(inc);
      const isSelected = selectedId === inc.id;
      const shortId = escapeHtml(inc.id.replace('INC-2026-', 'INC-'));
      const pillClass =
        inc.severity === 'Critical'
          ? 'bg-primary text-on-primary border-on-primary/50'
          : inc.service === 'COAST_GUARD'
          ? 'bg-coastguard-container text-on-coastguard-container border-coastguard'
          : 'bg-warning-container text-on-warning-container border-warning';
      const dotHtml =
        inc.severity === 'Critical'
          ? '<span class="relative flex h-2 w-2"><span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-on-primary opacity-75"></span><span class="relative inline-flex rounded-full h-2 w-2 bg-on-primary"></span></span>'
          : '<span class="w-2 h-2 rounded-full bg-current"></span>';

      const icon = L.divIcon({
        className: 'aegis-leaflet-marker',
        iconSize: [0, 0],
        html: `<button type="button" style="transform:translate(-50%,-50%)" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${pillClass} ${
          isSelected ? 'ring-2 ring-primary' : ''
        } cursor-pointer shadow-lg whitespace-nowrap">${dotHtml}<span class="font-label tabular-nums text-mono-sm">${shortId}</span></button>`,
      });
      const marker = L.marker(coords, { icon, zIndexOffset: 200 });
      marker.on('click', () => {
        mapRef.current?.flyTo(coords, Math.max(mapRef.current.getZoom(), 14), { duration: 0.45 });
        const linkedDispatches = allIncidents.length
          ? dispatches.filter((d) => d.incidentId === inc.id).length
          : 0;
        onSelectRef.current({
          kind: 'incident',
          id: inc.id,
          title: inc.title,
          location: `${inc.sectorId} · ${inc.location} (${coords[0].toFixed(4)}°, ${coords[1].toFixed(4)}°)`,
          badge: `${inc.service} · ${inc.severity}`,
          status: inc.status,
          meta: `${linkedDispatches} Units Assigned`,
          notes: inc.summary,
        });
      });
      marker.addTo(group);
    });
  }, [incidents, units, stations, dispatches, allIncidents, showMarine, selectedId, resolvedTheme, tilesOffline]);

  return (
    <div
      ref={containerRef}
      aria-label="Interactive real street and tactical GIS map"
      className="w-full h-full min-h-[480px] bg-surface-container-lowest"
    />
  );
}
