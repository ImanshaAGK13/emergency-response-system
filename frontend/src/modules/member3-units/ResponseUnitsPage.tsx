import React, { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ModalDialog } from '../../components/ModalDialog';
import { PaginationControls } from '../../components/PaginationControls';
import { useAegis } from '../../context/AegisContext';
import type { ResponseUnit, ServiceType, UnitAvailability } from '../../types/aegis';
import {
  getAvailabilityBadgeClass,
  getDensityCellClass,
  getServiceBadgeClass,
  getStageBadgeClass,
  gridToLatLng,
} from '../../utils/badges';
import { canManageUnits } from '../../utils/rbac';
import { AppIcon } from '../../components/AppIcon';

const SERVICE_VEHICLES: Record<ServiceType, string[]> = {
  POLICE: ['PoliceCar'],
  HOSPITAL: ['Ambulance'],
  FIRE: ['FireTruck'],
  COAST_GUARD: ['RescueBoat'],
};

export function ResponseUnitsPage() {
  const { units, stations, dispatches, currentUser, settings, saveUnit, deleteUnit } = useAegis();
  const [availFilter, setAvailFilter] = useState<'ALL' | UnitAvailability>('ALL');
  const [serviceFilter, setServiceFilter] = useState<'ALL' | ServiceType>('ALL');
  const [vehicleFilter, setVehicleFilter] = useState<string>('ALL');
  const [stationFilter, setStationFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<ResponseUnit | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ResponseUnit | null>(null);
  const [editingCode, setEditingCode] = useState<string | undefined>(undefined);
  const [code, setCode] = useState('');
  const [callsign, setCallsign] = useState('');
  const [vehicle, setVehicle] = useState('Ambulance');
  const [team, setTeam] = useState('');
  const [service, setService] = useState<ServiceType>('HOSPITAL');
  const [availability, setAvailability] = useState<UnitAvailability>('Available');
  const [stationName, setStationName] = useState('');
  const [capabilitiesText, setCapabilitiesText] = useState('');
  const [latStr, setLatStr] = useState('');
  const [lngStr, setLngStr] = useState('');
  const [formError, setFormError] = useState('');

  const counts = {
    ALL: units.length,
    Available: units.filter((u) => u.availability === 'Available').length,
    Busy: units.filter((u) => u.availability === 'Busy').length,
    Maintenance: units.filter((u) => u.availability === 'Maintenance').length,
    Offline: units.filter((u) => u.availability === 'Offline').length,
  };

  const canCreateAny = canManageUnits(currentUser.role);

  const filtered = units.filter((u) => {
    const availMatch = availFilter === 'ALL' || u.availability === availFilter;
    const svcMatch = serviceFilter === 'ALL' || u.service === serviceFilter;
    const vehMatch = vehicleFilter === 'ALL' || u.vehicle === vehicleFilter;
    const stnMatch = stationFilter === 'ALL' || u.stationName === stationFilter;
    const q = searchQuery.trim().toLowerCase();
    const qMatch =
      !q ||
      u.code.toLowerCase().includes(q) ||
      (u.callsign?.toLowerCase().includes(q) ?? false) ||
      u.vehicle.toLowerCase().includes(q) ||
      u.stationName.toLowerCase().includes(q);
    return availMatch && svcMatch && vehMatch && stnMatch && qMatch;
  });

  const PAGE_SIZE = 8;
  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const matchingStationsForService = stations.filter((s) => s.service === service);

  function openModal(u?: ResponseUnit) {
    setFormError('');
    if (u) {
      const fallback = gridToLatLng(u.mapX, u.mapY);
      setEditingCode(u.code);
      setCode(u.code);
      setCallsign(u.callsign ?? '');
      setVehicle(u.vehicle);
      setTeam(u.team);
      setService(u.service);
      setAvailability(u.availability);
      setStationName(u.stationName);
      setCapabilitiesText((u.capabilities ?? []).join(', '));
      setLatStr(String(u.latitude ?? fallback.lat));
      setLngStr(String(u.longitude ?? fallback.lng));
    } else {
      const defaultSvc: ServiceType =
        currentUser.role === 'PoliceLead'
          ? 'POLICE'
          : currentUser.role === 'FireLead'
          ? 'FIRE'
          : currentUser.role === 'CoastGuardLead'
          ? 'COAST_GUARD'
          : 'HOSPITAL';
      setEditingCode(undefined);
      setCode('');
      setCallsign('');
      setService(defaultSvc);
      setVehicle(SERVICE_VEHICLES[defaultSvc][0]);
      setTeam('');
      setAvailability('Available');
      setStationName(stations.find((s) => s.service === defaultSvc)?.name ?? '');
      setCapabilitiesText('');
      setLatStr('');
      setLngStr('');
    }
    setModalOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    const parsedLat = latStr.trim() ? Number(latStr) : undefined;
    const parsedLng = lngStr.trim() ? Number(lngStr) : undefined;
    const res = saveUnit(
      {
        code: code.trim().toUpperCase(),
        callsign: callsign.trim() || undefined,
        vehicle,
        team: team.trim() || vehicle,
        service,
        availability,
        stationName: stationName.trim(),
        capabilities: capabilitiesText
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
        mapX: 30 + ((units.length * 14) % 50),
        mapY: 30 + ((units.length * 16) % 50),
        latitude: parsedLat !== undefined && Number.isFinite(parsedLat) ? parsedLat : undefined,
        longitude: parsedLng !== undefined && Number.isFinite(parsedLng) ? parsedLng : undefined,
      },
      editingCode
    );
    if (!res.ok) {
      setFormError(res.error ?? 'Failed to save unit.');
      return;
    }
    setModalOpen(false);
  }

  const cellPad = getDensityCellClass(settings.density);

  return (
    <AppShell
      title="Response Units"
      quickActionLabel={canCreateAny ? 'Add response unit' : undefined}
      onQuickAction={canCreateAny ? () => openModal() : undefined}
    >
      {/* Response Units Overview Strip */}
      <section aria-label="Fleet Overview" className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-gutter-md">
        <article className="cmd-card border border-outline rounded p-gutter-md">
          <p className="font-label text-label-sm text-on-surface-variant">Total Fleet</p>
          <p className="font-display text-display-md text-on-surface tabular-nums mt-1">{counts.ALL}</p>
        </article>
        <article className="cmd-card border border-outline rounded p-gutter-md">
          <p className="font-label text-label-sm text-on-surface-variant">Available</p>
          <p className="font-display text-display-md text-hospital tabular-nums mt-1">{counts.Available}</p>
        </article>
        <article className="cmd-card border border-outline rounded p-gutter-md">
          <p className="font-label text-label-sm text-on-surface-variant">Assigned / Busy</p>
          <p className="font-display text-display-md text-warning tabular-nums mt-1">{counts.Busy}</p>
        </article>
        <article className="cmd-card border border-outline rounded p-gutter-md">
          <p className="font-label text-label-sm text-on-surface-variant">Maintenance</p>
          <p className="font-display text-display-md text-fire tabular-nums mt-1">{counts.Maintenance}</p>
        </article>
        <article className="cmd-card border border-outline rounded p-gutter-md">
          <p className="font-label text-label-sm text-on-surface-variant">Offline</p>
          <p className="font-display text-display-md text-on-surface-variant tabular-nums mt-1">{counts.Offline}</p>
        </article>
        <article className="cmd-card border border-outline rounded p-gutter-md">
          <p className="font-label text-label-sm text-on-surface-variant">By Service</p>
          <p className="font-label tabular-nums text-mono-sm text-on-surface mt-1.5">
            P:{units.filter((u) => u.service === 'POLICE').length} · F:{units.filter((u) => u.service === 'FIRE').length} · H:{units.filter((u) => u.service === 'HOSPITAL').length} · C:{units.filter((u) => u.service === 'COAST_GUARD').length}
          </p>
        </article>
      </section>

      <section className="bg-surface-container border border-outline rounded flex flex-col overflow-hidden">
        <div role="search" className="p-gutter-lg border-b border-outline flex flex-col xl:flex-row xl:items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter units by availability">
            {(
              [
                ['ALL', `All (${counts.ALL})`],
                ['Available', `Available (${counts.Available})`],
                ['Busy', `Assigned (${counts.Busy})`],
                ['Maintenance', `Maintenance (${counts.Maintenance})`],
                ['Offline', `Offline (${counts.Offline})`],
              ] as const
            ).map(([key, label]) => {
              const active = availFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setAvailFilter(key);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-sm font-label text-label-md cursor-pointer transition-colors duration-state-change ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <select
              aria-label="Filter units by service"
              value={serviceFilter}
              onChange={(e) => {
                setServiceFilter(e.target.value as 'ALL' | ServiceType);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
            >
              <option value="ALL">All Services</option>
              <option value="POLICE">POLICE</option>
              <option value="FIRE">FIRE</option>
              <option value="HOSPITAL">HOSPITAL</option>
              <option value="COAST_GUARD">COAST_GUARD</option>
            </select>

            <select
              aria-label="Filter units by vehicle type"
              value={vehicleFilter}
              onChange={(e) => {
                setVehicleFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
            >
              <option value="ALL">All Unit Types</option>
              <option value="PoliceCar">PoliceCar</option>
              <option value="Ambulance">Ambulance</option>
              <option value="FireTruck">FireTruck</option>
              <option value="RescueBoat">RescueBoat</option>
            </select>

            <select
              aria-label="Filter units by station"
              value={stationFilter}
              onChange={(e) => {
                setStationFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm max-w-[180px]"
            >
              <option value="ALL">All Stations</option>
              {stations.map((s) => (
                <option key={s.id} value={s.name}>{s.name}</option>
              ))}
            </select>

            <div className="relative flex items-center">
              <label htmlFor="unit-search" className="visually-hidden">
                Search response units
              </label>
              <AppIcon name="search" className="absolute left-3 text-on-surface-variant text-[18px] pointer-events-none" />
              <input
                id="unit-search"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search unit code, callsign..."
                className="w-full sm:w-48 pl-9 pr-3 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </div>

            {canCreateAny && (
              <button
                type="button"
                onClick={() => openModal()}
                className="inline-flex items-center gap-gutter-sm px-gutter-md py-1.5 rounded-sm bg-primary text-on-primary hover:bg-fire hover:text-on-fire font-label text-label-lg cursor-pointer"
              >
                <AppIcon name="add" className="text-[18px]" />
                Add Unit
              </button>
            )}

            <div className="inline-flex items-center rounded-full bg-surface-container-low border border-outline-variant p-0.5" role="group" aria-label="Units view mode">
              <button
                type="button"
                aria-pressed={viewMode === 'table'}
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-label text-label-sm cursor-pointer transition-colors ${
                  viewMode === 'table'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <AppIcon name="table" className="text-[14px]" />
                <span>Table</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'cards'}
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-label text-label-sm cursor-pointer transition-colors ${
                  viewMode === 'cards'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <AppIcon name="kanban" className="text-[14px]" />
                <span>Cards</span>
              </button>
            </div>
          </div>
        </div>

        {viewMode === 'cards' ? (
          <div className="cmd-stagger p-gutter-lg grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
            {paginated.map((u) => {
              const canEditThis = canManageUnits(currentUser.role, u.service);
              const svcIcon =
                u.service === 'HOSPITAL'
                  ? 'ambulance'
                  : u.service === 'FIRE'
                  ? 'fire_truck'
                  : u.service === 'COAST_GUARD'
                  ? 'directions_boat'
                  : 'local_police';
              return (
                <article
                  key={u.code}
                  className="cmd-card cmd-card-interactive border border-outline rounded p-gutter-md flex flex-col justify-between gap-3"
                >
                  <header className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-sm bg-surface-container-high border border-outline-variant flex items-center justify-center shrink-0">
                        <AppIcon name={svcIcon} className="text-[18px] text-on-surface" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-label tabular-nums text-mono-md text-on-surface truncate">
                          {u.code}
                        </p>
                        <p className="font-body text-body-sm text-on-surface-variant truncate">
                          {u.vehicle} · {u.team}
                        </p>
                      </div>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm shrink-0 ${getAvailabilityBadgeClass(u.availability)}`}>
                      {u.availability === 'Busy' ? 'Assigned' : u.availability}
                    </span>
                  </header>

                  <div className="flex flex-col gap-1.5 text-body-sm">
                    <p className="text-on-surface-variant truncate">Station: <strong className="text-on-surface">{u.stationName}</strong></p>
                    {u.capabilities && u.capabilities.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {u.capabilities.map((cap) => (
                          <span
                            key={cap}
                            className="px-2 py-0.5 rounded-full bg-surface-container-lowest border border-outline text-[11px] font-label text-on-surface-variant"
                          >
                            {cap}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <footer className="pt-2 border-t border-outline flex items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded-full font-label text-[11px] ${getServiceBadgeClass(u.service)}`}>
                      {u.service}
                    </span>
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDetailTarget(u)}
                        aria-label={`View details for ${u.code}`}
                        className="p-1.5 rounded-sm bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface cursor-pointer"
                      >
                        <AppIcon name="info" className="text-[16px]" />
                      </button>
                      {canEditThis && (
                        <>
                          <button
                            type="button"
                            onClick={() => openModal(u)}
                            aria-label={`Edit ${u.code}`}
                            className="p-1.5 rounded-sm bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface cursor-pointer"
                          >
                            <AppIcon name="edit" className="text-[16px]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(u)}
                            aria-label={`Retire ${u.code}`}
                            className="p-1.5 rounded-sm bg-surface-container-low text-fire border border-outline-variant hover:bg-fire-container hover:text-on-fire-container cursor-pointer"
                          >
                            <AppIcon name="delete" className="text-[16px]" />
                          </button>
                        </>
                      )}
                    </div>
                  </footer>
                </article>
              );
            })}
          </div>
        ) : (
        <div tabIndex={0} role="region" aria-labelledby="units-caption" className="table-wrapper responsive-table">
          <table className="w-full text-left">
            <caption id="units-caption" className="visually-hidden">
              Emergency fleet response units directory
            </caption>
            <thead className="bg-surface-container-low border-b border-outline">
              <tr>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Unit Code
                </th>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Vehicle / Team
                </th>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Service Type
                </th>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Assigned Station
                </th>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Availability
                </th>
                <th scope="col" className="px-gutter-md py-3 text-right text-on-surface-variant uppercase font-label text-label-sm">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline">
              {paginated.map((u) => {
                const canEditThis = canManageUnits(currentUser.role, u.service);
                return (
                <tr key={u.code} className="hover:bg-surface-container-high transition-colors duration-state-change">
                  <td data-label="Unit Code" className={cellPad}>
                    <p className="font-label tabular-nums text-mono-md text-on-surface">{u.code}</p>
                    {u.callsign && (
                      <p className="font-label tabular-nums text-mono-sm text-on-surface-variant">{u.callsign}</p>
                    )}
                  </td>
                  <td data-label="Vehicle / Team" className={cellPad}>
                    <p className="font-title text-title-md text-on-surface">{u.vehicle}</p>
                    <p className="font-body text-body-sm text-on-surface-variant">{u.team}</p>
                  </td>
                  <td data-label="Service Type" className={cellPad}>
                    <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${getServiceBadgeClass(u.service)}`}>
                      {u.service}
                    </span>
                  </td>
                  <td data-label="Station" className={`${cellPad} font-body text-body-sm text-on-surface-variant`}>
                    {u.stationName}
                  </td>
                  <td data-label="Availability" className={cellPad}>
                    <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${getAvailabilityBadgeClass(u.availability)}`}>
                      {u.availability === 'Busy' ? 'Assigned (Busy)' : u.availability}
                    </span>
                  </td>
                  <td data-label="Actions" className={`${cellPad} text-right`}>
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDetailTarget(u)}
                        aria-label={`View details for ${u.code}`}
                        className="p-1.5 rounded-sm bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface cursor-pointer"
                      >
                        <AppIcon name="info" className="text-[16px]" />
                      </button>
                      {canEditThis && (
                        <>
                          <button
                            type="button"
                            onClick={() => openModal(u)}
                            aria-label={`Edit ${u.code}`}
                            className="p-1.5 rounded-sm bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface cursor-pointer"
                          >
                            <AppIcon name="edit" className="text-[16px]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(u)}
                            aria-label={`Retire ${u.code}`}
                            className="p-1.5 rounded-sm bg-surface-container-low text-fire border border-outline-variant hover:bg-fire-container hover:text-on-fire-container cursor-pointer"
                          >
                            <AppIcon name="delete" className="text-[16px]" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
        <PaginationControls
          page={safePage}
          pageSize={PAGE_SIZE}
          totalItems={filtered.length}
          itemLabel="response units"
          onPageChange={setPage}
        />
      </section>

      <ModalDialog open={modalOpen} onClose={() => setModalOpen(false)} titleId="unit-modal-title" size="lg">
        <header className="flex items-start justify-between p-gutter-lg border-b border-outline">
          <h2 id="unit-modal-title" className="font-title text-title-lg text-on-surface">
            Create / Edit Response Unit
          </h2>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            aria-label="Close dialog"
            className="p-1.5 rounded-sm text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
          >
            <AppIcon name="close" className="text-[18px]" />
          </button>
        </header>
        <form onSubmit={handleSave} className="p-gutter-lg flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="u-code" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Unit Code</span>
              <input
                id="u-code"
                required
                autoFocus
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="UNIT-AMB-14"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-md focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
            <label htmlFor="u-type" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Vehicle Type</span>
              <select
                id="u-type"
                value={vehicle}
                onChange={(e) => setVehicle(e.target.value)}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              >
                <option value="PoliceCar">PoliceCar</option>
                <option value="Ambulance">Ambulance</option>
                <option value="FireTruck">FireTruck</option>
                <option value="RescueBoat">RescueBoat</option>
              </select>
            </label>
          </div>

          <label htmlFor="u-team" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Callsign / Team</span>
            <input
              id="u-team"
              type="text"
              value={team}
              onChange={(e) => setTeam(e.target.value)}
              placeholder="e.g., ALS Medic 14"
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="u-svc" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Service Type</span>
              <select
                id="u-svc"
                value={service}
                onChange={(e) => {
                  const nextSvc = e.target.value as ServiceType;
                  setService(nextSvc);
                  setVehicle(SERVICE_VEHICLES[nextSvc][0]);
                  const firstStation = stations.find((s) => s.service === nextSvc)?.name;
                  if (firstStation) setStationName(firstStation);
                }}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              >
                <option value="POLICE">POLICE</option>
                <option value="FIRE">FIRE</option>
                <option value="HOSPITAL">HOSPITAL</option>
                <option value="COAST_GUARD">COAST_GUARD</option>
              </select>
            </label>
            <label htmlFor="u-avail" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Availability</span>
              <select
                id="u-avail"
                value={availability}
                onChange={(e) => setAvailability(e.target.value as UnitAvailability)}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              >
                <option value="Available">Available</option>
                <option value="Busy">Assigned (Busy)</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Offline">Offline</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="u-callsign" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Radio Callsign</span>
              <input
                id="u-callsign"
                type="text"
                value={callsign}
                onChange={(e) => setCallsign(e.target.value)}
                placeholder="e.g., STJUDE-M14"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
            <label htmlFor="u-capabilities" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Capabilities</span>
              <input
                id="u-capabilities"
                type="text"
                value={capabilitiesText}
                onChange={(e) => setCapabilitiesText(e.target.value)}
                placeholder="ALS Cardiac, Trauma, Hazmat"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
          </div>

          <label htmlFor="u-station" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Assigned Station (Filtered by {service})</span>
            <input
              id="u-station"
              required
              list="unit-stations"
              type="text"
              value={stationName}
              onChange={(e) => setStationName(e.target.value)}
              placeholder="St. Jude Trauma Center"
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
            />
            <datalist id="unit-stations">
              {matchingStationsForService.map((s) => (
                <option key={s.id} value={s.name} />
              ))}
            </datalist>
          </label>
          {formError && (
            <p role="alert" className="p-2.5 rounded-sm bg-fire-container border border-fire/40 font-body text-body-sm text-on-fire-container">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="u-lat" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Latitude (Optional)</span>
              <input
                id="u-lat"
                type="number"
                step="any"
                value={latStr}
                onChange={(e) => setLatStr(e.target.value)}
                placeholder="e.g., 6.9271"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
            <label htmlFor="u-lng" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Longitude (Optional)</span>
              <input
                id="u-lng"
                type="number"
                step="any"
                value={lngStr}
                onChange={(e) => setLngStr(e.target.value)}
                placeholder="e.g., 79.8612"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
          </div>

          <footer className="flex items-center justify-end gap-gutter-sm pt-gutter-md border-t border-outline">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-gutter-md py-gutter-sm rounded-sm bg-surface-container-high text-on-surface border border-outline-variant cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-gutter-md py-gutter-sm rounded-sm bg-primary text-on-primary hover:bg-fire cursor-pointer"
            >
              Save Unit
            </button>
          </footer>
        </form>
      </ModalDialog>

      <ModalDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        titleId="unit-delete-title"
        describedBy="unit-delete-body"
        variant="alert"
      >
        <header className="p-gutter-lg border-b border-outline flex items-center gap-gutter-sm">
          <AppIcon name="warning" className="text-fire text-[22px]" />
          <h2 id="unit-delete-title" className="font-title text-title-lg text-on-surface">
            Retire Response Unit?
          </h2>
        </header>
        <div id="unit-delete-body" className="p-gutter-lg">
          <p className="font-body text-body-md text-on-surface-variant">
            Remove unit <strong className="text-on-surface">{deleteTarget?.code}</strong> ({deleteTarget?.vehicle}) from the active fleet roster? Units currently Busy on an active dispatch cannot be retired.
          </p>
        </div>
        <footer className="flex items-center justify-end gap-gutter-sm p-gutter-lg border-t border-outline bg-surface-container-low">
          <button
            type="button"
            autoFocus
            onClick={() => setDeleteTarget(null)}
            className="px-gutter-md py-gutter-sm rounded-sm bg-surface-container-high text-on-surface border border-outline-variant cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (deleteTarget) deleteUnit(deleteTarget.code);
              setDeleteTarget(null);
            }}
            className="px-gutter-md py-gutter-sm rounded-sm bg-primary text-on-primary hover:bg-fire cursor-pointer"
          >
            Retire Unit
          </button>
        </footer>
      </ModalDialog>

      {/* Response Unit Detail View Modal */}
      <ModalDialog
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        titleId="unit-detail-title"
        size="lg"
      >
        {detailTarget && (() => {
          const unitHistory = dispatches.filter((d) => d.unitCode === detailTarget.code);
          const activeDsp = unitHistory.find((d) => d.stage !== 'Completed');
          return (
            <>
              <header className="flex items-start justify-between p-gutter-lg border-b border-outline">
                <div>
                  <h2 id="unit-detail-title" className="font-title text-title-lg text-on-surface">
                    {detailTarget.code} · {detailTarget.vehicle}
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                    {detailTarget.team}{detailTarget.callsign ? ` · Callsign ${detailTarget.callsign}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailTarget(null)}
                  aria-label="Close dialog"
                  className="p-1.5 rounded-sm text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
                >
                  <AppIcon name="close" className="text-[18px]" />
                </button>
              </header>
              <div className="p-gutter-lg flex flex-col gap-gutter-md">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <div className="p-3 rounded-sm bg-surface-container-low border border-outline">
                    <p className="font-label text-label-sm text-on-surface-variant">Assigned Station</p>
                    <p className="font-title text-title-md text-on-surface mt-1">{detailTarget.stationName}</p>
                  </div>
                  <div className="p-3 rounded-sm bg-surface-container-low border border-outline">
                    <p className="font-label text-label-sm text-on-surface-variant">Availability &amp; Service</p>
                    <p className="font-label text-label-md text-on-surface mt-1">
                      {detailTarget.availability} · {detailTarget.service}
                    </p>
                  </div>
                </div>
                <div className="p-3 rounded-sm bg-surface-container-low border border-outline">
                  <p className="font-label text-label-sm text-on-surface-variant">Operational Capabilities</p>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {(detailTarget.capabilities?.length ? detailTarget.capabilities : ['Standard Response']).map((cap) => (
                      <span key={cap} className="px-2 py-0.5 rounded-full bg-surface-container-highest border border-outline-variant font-label text-label-sm text-on-surface">
                        {cap}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="p-3 rounded-sm bg-surface-container-low border border-outline">
                  <p className="font-label text-label-sm text-on-surface-variant">Current Active Dispatch</p>
                  {activeDsp ? (
                    <p className="font-body text-body-sm text-on-surface mt-1">
                      {activeDsp.id} → {activeDsp.incidentId} ({activeDsp.location}) ·{' '}
                      <span className={`px-2 py-0.5 rounded-full font-label text-label-sm ${getStageBadgeClass(activeDsp.stage)}`}>
                        {activeDsp.stage}
                      </span>
                    </p>
                  ) : (
                    <p className="font-body text-body-sm text-on-surface-variant mt-1">No active mission assigned.</p>
                  )}
                </div>
                <div>
                  <p className="font-label text-label-sm text-on-surface-variant uppercase mb-2">
                    Assignment History ({unitHistory.length})
                  </p>
                  {unitHistory.length === 0 ? (
                    <p className="font-body text-body-sm text-on-surface-variant">No historical dispatches logged.</p>
                  ) : (
                    <ul className="flex flex-col gap-1.5 max-h-40 overflow-y-auto">
                      {unitHistory.map((d) => (
                        <li key={d.id} className="flex items-center justify-between p-2 rounded-sm bg-surface-container-low border border-outline text-body-sm">
                          <span className="font-label tabular-nums text-mono-sm text-on-surface">
                            {d.id} · {d.incidentId}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full font-label text-label-sm ${getStageBadgeClass(d.stage)}`}>
                            {d.stage}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </>
          );
        })()}
      </ModalDialog>
    </AppShell>
  );
}
