import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { TacticalLeafletMap, type TacticalMapSelection, type TacticalMapStyle } from '../components/TacticalLeafletMap';
import { useAegis } from '../context/AegisContext';
import type { ServiceType } from '../types/aegis';
import { getServiceBadgeClass } from '../utils/badges';
import { AppIcon } from '../components/AppIcon';

type SelectedEntity = TacticalMapSelection;

export function LiveMapPage() {
  const { incidents, units, stations, dispatches } = useAegis();

  const [serviceFilter, setServiceFilter] = useState<'ALL' | ServiceType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'BUSY'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showIncidents, setShowIncidents] = useState(true);
  const [showUnits, setShowUnits] = useState(true);
  const [showStations, setShowStations] = useState(true);
  const [showMarine, setShowMarine] = useState(true);
  const [mapStyle, setMapStyle] = useState<TacticalMapStyle>('street');
  const [zoomLevel, setZoomLevel] = useState(12);
  const [recenterSeq, setRecenterSeq] = useState(0);
  const [viewTarget, setViewTarget] = useState<{ center: [number, number]; zoom: number; seq: number }>({
    center: [6.9271, 79.8612],
    zoom: 12,
    seq: 0,
  });
  const [feedCollapsed, setFeedCollapsed] = useState(false);

  const activeIncidents = incidents.filter((i) => !i.archived && i.status !== 'Resolved');
  const defaultInc = activeIncidents[0] ?? incidents[0];
  const [selected, setSelected] = useState<SelectedEntity | null>(() =>
    defaultInc
      ? {
          kind: 'incident',
          id: defaultInc.id,
          title: defaultInc.title,
          location: `${defaultInc.sectorId} · ${defaultInc.location}`,
          badge: `${defaultInc.service} · ${defaultInc.severity}`,
          status: defaultInc.status,
          meta: `${dispatches.filter((d) => d.incidentId === defaultInc.id).length} Units Assigned`,
          notes: defaultInc.summary,
        }
      : null
  );

  const q = searchQuery.trim().toLowerCase();

  const visibleIncidents = showIncidents
    ? incidents.filter((inc) => {
        if (inc.archived || inc.status === 'Resolved') return false;
        if (serviceFilter !== 'ALL' && inc.service !== serviceFilter) return false;
        if (statusFilter === 'BUSY' && inc.status === 'Open') return false;
        if (q && !`${inc.id} ${inc.title} ${inc.location}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
    : [];

  const visibleUnits = showUnits
    ? units.filter((u) => {
        if (serviceFilter !== 'ALL' && u.service !== serviceFilter) return false;
        if (statusFilter === 'ACTIVE' && u.availability !== 'Available') return false;
        if (statusFilter === 'BUSY' && u.availability !== 'Busy') return false;
        if (q && !`${u.code} ${u.vehicle} ${u.stationName}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
    : [];

  const visibleStations = showStations
    ? stations.filter((s) => {
        if (serviceFilter !== 'ALL' && s.service !== serviceFilter) return false;
        if (q && !`${s.name} ${s.zone}`.toLowerCase().includes(q)) return false;
        return true;
      })
    : [];

  return (
    <AppShell title="Live Tactical Map">
      {/* Top Filter & Layer Bar */}
      <section className="bg-surface-container border border-outline rounded p-gutter-md flex flex-col gap-gutter-md">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Service Filters">
            {(['ALL', 'POLICE', 'HOSPITAL', 'FIRE', 'COAST_GUARD'] as const).map((svc) => {
              const active = serviceFilter === svc;
              return (
                <button
                  key={svc}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setServiceFilter(svc)}
                  className={`px-3 py-1.5 rounded-sm font-label text-label-sm cursor-pointer transition-colors duration-state-change ${
                    active
                      ? 'bg-primary-container text-on-primary-container border border-fire/40'
                      : 'bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface'
                  }`}
                >
                  {svc === 'ALL' ? 'All' : svc}
                </button>
              );
            })}
          </div>

          <div role="search" className="flex flex-wrap items-center gap-gutter-sm">
            <label htmlFor="map-status-filter" className="visually-hidden">
              Status Filter
            </label>
            <select
              id="map-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'BUSY')}
              className="px-3 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
            >
              <option value="ALL">Status: All</option>
              <option value="ACTIVE">Active / Available</option>
              <option value="BUSY">Busy / En Route</option>
            </select>

            <div className="relative min-w-48 flex-1 sm:flex-initial">
              <label htmlFor="map-search" className="visually-hidden">
                Search map entities
              </label>
              <AppIcon name="search" className="text-[16px] text-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="map-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, unit, sector..."
                className="w-full pl-8 pr-3 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </div>
          </div>
        </div>

        <div className="pt-gutter-sm border-t border-outline flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-md">
            <span className="font-label text-label-sm text-on-surface-variant uppercase">
              Layers:
            </span>
            <label className="inline-flex items-center gap-2 cursor-pointer font-label text-label-sm text-on-surface">
              <input
                type="checkbox"
                checked={showIncidents}
                onChange={(e) => setShowIncidents(e.target.checked)}
                className="rounded-sm bg-surface-container-lowest border-outline-variant text-primary focus:ring-fire"
              />
              <span>Incidents</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer font-label text-label-sm text-on-surface">
              <input
                type="checkbox"
                checked={showUnits}
                onChange={(e) => setShowUnits(e.target.checked)}
                className="rounded-sm bg-surface-container-lowest border-outline-variant text-hospital focus:ring-hospital"
              />
              <span>Response Units</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer font-label text-label-sm text-on-surface">
              <input
                type="checkbox"
                checked={showStations}
                onChange={(e) => setShowStations(e.target.checked)}
                className="rounded-sm bg-surface-container-lowest border-outline-variant text-police focus:ring-police"
              />
              <span>Stations</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer font-label text-label-sm text-on-surface">
              <input
                type="checkbox"
                checked={showMarine}
                onChange={(e) => setShowMarine(e.target.checked)}
                className="rounded-sm bg-surface-container-lowest border-outline-variant text-coastguard focus:ring-coastguard"
              />
              <span>Coastal / Marine Zones</span>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-full bg-surface-container-low border border-outline-variant p-0.5" role="group" aria-label="Region preset">
              <button
                type="button"
                onClick={() => {
                  setZoomLevel(12);
                  setViewTarget((v) => ({ center: [6.9271, 79.8612], zoom: 12, seq: v.seq + 1 }));
                }}
                className="px-2.5 py-1 rounded-full font-label text-[11px] text-on-surface hover:bg-surface-container-high cursor-pointer transition-colors"
              >
                Colombo
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoomLevel(8);
                  setViewTarget((v) => ({ center: [7.8731, 80.7718], zoom: 8, seq: v.seq + 1 }));
                }}
                className="px-2.5 py-1 rounded-full font-label text-[11px] text-on-surface hover:bg-surface-container-high cursor-pointer transition-colors"
              >
                All Sri Lanka
              </button>
            </div>
            <div className="inline-flex items-center rounded-full bg-surface-container-low border border-outline-variant p-0.5" role="group" aria-label="Map basemap layer">
              {(
                [
                  { id: 'street', label: 'Street Map' },
                  { id: 'satellite', label: 'Satellite' },
                  { id: 'tactical', label: 'Tactical' },
                ] as const
              ).map((layer) => (
                <button
                  key={layer.id}
                  type="button"
                  aria-pressed={mapStyle === layer.id}
                  onClick={() => setMapStyle(layer.id)}
                  className={`px-2.5 py-1 rounded-full font-label text-[11px] cursor-pointer transition-colors ${
                    mapStyle === layer.id
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {layer.label}
                </button>
              ))}
            </div>
            <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
              6.927° N, 79.861° E · Sri Lanka
            </span>
          </div>
        </div>
      </section>

      {/* Main Map + Inspector Grid */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md items-stretch">
        <div className="xl:col-span-8 bg-surface-container-lowest border border-outline rounded relative isolate z-0 overflow-hidden min-h-[480px] xl:min-h-[calc(100dvh-235px)] flex flex-col">
          <div className="relative flex-1 w-full min-h-[480px] xl:min-h-[calc(100dvh-235px)] overflow-hidden select-none">
            <TacticalLeafletMap
              incidents={visibleIncidents}
              units={visibleUnits}
              stations={visibleStations}
              dispatches={dispatches}
              allIncidents={incidents}
              showMarine={showMarine}
              mapStyle={mapStyle}
              zoomLevel={zoomLevel}
              recenterSeq={recenterSeq}
              viewTarget={viewTarget}
              selectedId={selected?.id}
              onSelectEntity={setSelected}
              onZoomChange={setZoomLevel}
            />

            <span className="absolute left-4 top-3 z-[450] font-label tabular-nums text-mono-sm text-on-surface bg-surface-container-low/95 px-2.5 py-1 rounded-sm border border-outline shadow-sm pointer-events-none">
              COLOMBO FORT · ZONE A
            </span>
            <span className="absolute right-4 top-3 z-[450] font-label tabular-nums text-mono-sm text-on-surface bg-surface-container-low/95 px-2.5 py-1 rounded-sm border border-outline shadow-sm pointer-events-none">
              BORELLA / KELANIYA · ZONE B
            </span>
            {showMarine && (
              <span className="absolute left-4 bottom-14 z-[450] font-label tabular-nums text-mono-sm text-on-coastguard-container bg-coastguard-container/95 px-2.5 py-1 rounded-sm border border-coastguard/40 shadow-sm pointer-events-none">
                COLOMBO HARBOR · MARINE ZONE
              </span>
            )}

            {/* Floating Tactical Map Legend */}
            <div className="absolute left-4 bottom-3 z-[450] hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-full bg-surface-container/90 backdrop-blur-md border border-outline-variant text-[11px] font-label text-on-surface-variant pointer-events-none shadow-lg">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-fire" />
                Critical
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-warning" />
                En Route
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-hospital" />
                On Scene
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-coastguard" />
                Marine Zone
              </span>
            </div>

            {/* Zoom & Center Controls */}
            <div className="absolute right-3 bottom-3 flex items-center gap-1 bg-surface-container/95 backdrop-blur-md border border-outline-variant rounded-full p-1 z-[450] shadow-lg">
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.min(18, z + 1))}
                aria-label="Zoom in"
                className="w-8 h-8 rounded-full hover:bg-surface-container-high text-on-surface flex items-center justify-center cursor-pointer"
              >
                <AppIcon name="add" className="text-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.max(7, z - 1))}
                aria-label="Zoom out"
                className="w-8 h-8 rounded-full hover:bg-surface-container-high text-on-surface flex items-center justify-center cursor-pointer"
              >
                <AppIcon name="remove" className="text-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoomLevel(12);
                  setRecenterSeq((s) => s + 1);
                }}
                className="px-3 h-8 rounded-full hover:bg-surface-container-high text-on-surface font-label text-label-sm cursor-pointer"
              >
                Recenter
              </button>
            </div>
          </div>
        </div>

        {/* Selected Entity Inspector Panel */}
        <aside className="xl:col-span-4 cmd-card border border-outline rounded p-gutter-lg flex flex-col justify-between gap-gutter-md">
          {selected ? (
            <>
              <div className="flex flex-col gap-gutter-md">
                <header className="pb-gutter-md border-b border-outline flex items-start justify-between gap-2">
                  <div>
                    <span className="font-label text-label-sm text-on-surface-variant uppercase">
                      Entity Inspector
                    </span>
                    <h2 className="font-label tabular-nums text-headline-md text-on-surface mt-1">
                      {selected.id}
                    </h2>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-fire-container text-on-fire-container border border-fire/40 font-label text-label-sm">
                    {selected.badge}
                  </span>
                </header>

                <div className="flex flex-col gap-1">
                  <h3 className="font-title text-title-lg text-on-surface">{selected.title}</h3>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {selected.location}
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-gutter-sm">
                  <div className="p-gutter-sm rounded-sm bg-surface-container-low border border-outline">
                    <dt className="font-label text-label-sm text-on-surface-variant">Status</dt>
                    <dd className="font-title text-title-md text-on-surface mt-0.5">
                      {selected.status}
                    </dd>
                  </div>
                  <div className="p-gutter-sm rounded-sm bg-surface-container-low border border-outline">
                    <dt className="font-label text-label-sm text-on-surface-variant">Telemetry</dt>
                    <dd className="font-label tabular-nums text-mono-md text-on-surface mt-0.5">
                      {selected.meta}
                    </dd>
                  </div>
                </dl>

                <p className="font-body text-body-sm text-on-surface-variant">{selected.notes}</p>
              </div>

              <div className="pt-gutter-md border-t border-outline flex flex-col sm:flex-row xl:flex-col gap-gutter-sm">
                <Link
                  to={
                    selected.kind === 'incident'
                      ? `/dispatch?incidentId=${selected.id}`
                      : '/dispatch'
                  }
                  className="w-full inline-flex items-center justify-center gap-2 px-gutter-md py-2.5 rounded-sm bg-primary text-on-primary hover:bg-fire hover:text-on-fire font-label text-label-lg transition-colors duration-state-change"
                >
                  <AppIcon name="send" className="text-[18px]" />
                  <span>Dispatch Unit</span>
                </Link>
                {selected.kind === 'incident' && (
                  <Link
                    to={`/incidents/${selected.id}`}
                    className="w-full inline-flex items-center justify-center gap-2 px-gutter-md py-2.5 rounded-sm bg-surface-container-high text-on-surface border border-outline-variant hover:border-fire font-label text-label-md transition-colors duration-state-change"
                  >
                    <AppIcon name="open_in_new" className="text-[18px]" />
                    <span>Open Incident Detail</span>
                  </Link>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-gutter-xl gap-2">
              <AppIcon name="radar" className="text-on-surface-variant text-[32px]" />
              <h2 className="font-title text-title-md text-on-surface">
                No Map Entity Selected
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Select any incident, response unit, or station marker on the map to inspect telemetry.
              </p>
            </div>
          )}
        </aside>
      </section>

      {/* Bottom Collapsible Live Feed Strip */}
      <section className="bg-surface-container border border-outline rounded">
        <header className="px-gutter-md py-gutter-sm border-b border-outline flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-fire" />
            <h2 className="font-title text-title-md text-on-surface">
              Synchronized Live Feed
            </h2>
            <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
              {dispatches.length} Active
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFeedCollapsed((c) => !c)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface font-label text-label-sm cursor-pointer"
          >
            <span>{feedCollapsed ? 'Expand' : 'Collapse'}</span>
          </button>
        </header>
        {!feedCollapsed && (
          <div className="p-gutter-md grid grid-cols-1 md:grid-cols-3 gap-gutter-sm">
            {incidents
              .filter((i) => !i.archived)
              .slice(0, 3)
              .map((inc) => (
              <Link
                key={inc.id}
                to={`/incidents/${inc.id}`}
                className="p-3 rounded-sm bg-surface-container-low border border-outline hover:border-fire transition-colors duration-state-change flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-label tabular-nums text-mono-sm text-on-surface">{inc.id}</p>
                  <p className="font-body text-body-sm text-on-surface-variant truncate">
                    {inc.title}
                  </p>
                </div>
                <span className={`px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${getServiceBadgeClass(inc.service)}`}>
                  {inc.service}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}
