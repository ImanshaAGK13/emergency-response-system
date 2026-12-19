import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Link, useNavigate } from 'react-router-dom';
import { useAegis } from '../context/AegisContext';
import { gridToLatLng } from '../utils/badges';
import { AppIcon } from './AppIcon';

export function CompactLiveMapWidget() {
  const { incidents, units, dispatches, wsLive } = useAegis();
  const navigate = useNavigate();
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  const activeIncidents = incidents.filter((i) => !i.archived && i.status !== 'Resolved');
  const leadIncident = activeIncidents[0];
  const leadCoords = leadIncident
    ? leadIncident.latitude !== undefined && leadIncident.longitude !== undefined
      ? { lat: leadIncident.latitude, lng: leadIncident.longitude }
      : gridToLatLng(leadIncident.mapX, leadIncident.mapY)
    : { lat: 6.9271, lng: 79.8612 };

  useEffect(() => {
    const el = mapElRef.current;
    if (!el || mapRef.current) return;

    let map: L.Map;
    try {
      map = L.map(el, {
        center: [leadCoords.lat, leadCoords.lng],
        zoom: 12,
        zoomControl: false,
        attributionControl: false,
      });

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        minZoom: 7,
      }).addTo(map);

      const group = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerRef.current = group;

      const timer = window.setTimeout(() => map.invalidateSize(), 240);
      return () => {
        window.clearTimeout(timer);
        map.remove();
        mapRef.current = null;
        layerRef.current = null;
      };
    } catch {
      return undefined;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;
    group.clearLayers();

    dispatches
      .filter((d) => d.stage !== 'Completed')
      .slice(0, 6)
      .forEach((d) => {
        const unit = units.find((u) => u.code === d.unitCode);
        const inc = activeIncidents.find((i) => i.id === d.incidentId);
        if (!unit || !inc) return;
        const uPos =
          unit.latitude !== undefined && unit.longitude !== undefined
            ? { lat: unit.latitude, lng: unit.longitude }
            : gridToLatLng(unit.mapX, unit.mapY);
        const iPos =
          inc.latitude !== undefined && inc.longitude !== undefined
            ? { lat: inc.latitude, lng: inc.longitude }
            : gridToLatLng(inc.mapX, inc.mapY);
        L.polyline(
          [
            [uPos.lat, uPos.lng],
            [iPos.lat, iPos.lng],
          ],
          {
            color: d.stage === 'On Scene' ? '#059669' : '#D97706',
            weight: 2.5,
            dashArray: '5 4',
            opacity: 0.9,
            interactive: false,
          }
        ).addTo(group);
      });

    activeIncidents.slice(0, 6).forEach((inc) => {
      const pos =
        inc.latitude !== undefined && inc.longitude !== undefined
          ? { lat: inc.latitude, lng: inc.longitude }
          : gridToLatLng(inc.mapX, inc.mapY);
      const shortId = inc.id.replace('INC-2026-', 'INC-');
      const pillTone =
        inc.severity === 'Critical'
          ? 'bg-primary text-on-primary border-on-primary/50'
          : inc.service === 'COAST_GUARD'
          ? 'bg-coastguard-container text-on-coastguard-container border-coastguard'
          : 'bg-warning-container text-on-warning-container border-warning';

      const icon = L.divIcon({
        className: 'aegis-leaflet-marker',
        iconSize: [0, 0],
        html: `<button type="button" style="transform:translate(-50%,-50%)" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${pillTone} font-label tabular-nums text-[11px] shadow-md cursor-pointer whitespace-nowrap"><span class="w-1.5 h-1.5 rounded-full bg-current"></span>${shortId}</button>`,
      });
      const marker = L.marker([pos.lat, pos.lng], { icon });
      marker.on('click', () => navigate(`/incidents/${inc.id}`));
      marker.addTo(group);
    });
  }, [activeIncidents, dispatches, navigate, units]);

  return (
    <section
      aria-label="Tactical Sector Mini-Map"
      className="w-full cmd-card border border-outline rounded overflow-hidden flex flex-col"
    >
      <header className="px-gutter-md py-3 bg-surface-container-low border-b border-outline flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AppIcon name="my_location" className="text-[18px] text-fire" />
          <h2 className="font-title text-title-md text-on-surface">
            Live Sector Mini-Map
          </h2>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-label text-label-sm ${
            wsLive
              ? 'bg-hospital-container text-on-hospital-container'
              : 'bg-fire-container text-on-fire-container'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${wsLive ? 'bg-hospital' : 'bg-fire'}`}
          />
          <span>{wsLive ? 'WS Live' : 'Offline'}</span>
        </span>
      </header>

      <div className="relative isolate z-0 h-56 m-3 rounded-md border border-outline/80 bg-surface-container-lowest overflow-hidden">
        <div
          ref={mapElRef}
          aria-label="Interactive mini street map"
          className="w-full h-full"
        />
      </div>

      <footer className="px-gutter-md py-3 bg-surface-container-low border-t border-outline flex items-center justify-between gap-2">
        <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
          {leadCoords.lat.toFixed(3)}°N, {Math.abs(leadCoords.lng).toFixed(3)}°E · {activeIncidents.length} Active
        </span>
        <Link
          to="/map"
          className="font-label text-label-sm text-on-primary-container hover:underline"
        >
          Open Full Map →
        </Link>
      </footer>
    </section>
  );
}
