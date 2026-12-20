import React, { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ModalDialog } from '../../components/ModalDialog';
import { PaginationControls } from '../../components/PaginationControls';
import { useAegis } from '../../context/AegisContext';
import type { ServiceType, Station } from '../../types/aegis';
import {
  getAvailabilityBadgeClass,
  getDensityCellClass,
  getServiceBadgeClass,
  gridToLatLng,
} from '../../utils/badges';
import { canManageStations } from '../../utils/rbac';
import { AppIcon } from '../../components/AppIcon';

export function StationsPage() {
  const { stations, units, incidents, currentUser, settings, saveStation, deleteStation } = useAegis();
  const canEditStations = canManageStations(currentUser.role);
  const [searchQuery, setSearchQuery] = useState('');
  const [serviceFilter, setServiceFilter] = useState<'ALL' | ServiceType>('ALL');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Active' | 'Inactive'>('ALL');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<Station | null>(null);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [service, setService] = useState<ServiceType>('FIRE');
  const [zone, setZone] = useState('');
  const [address, setAddress] = useState('');
  const [contact, setContact] = useState('');
  const [operationalStatus, setOperationalStatus] = useState<'Active' | 'Inactive'>('Active');
  const [capacityTotal, setCapacityTotal] = useState(10);
  const [capacityUsed, setCapacityUsed] = useState(4);
  const [capacityUnit, setCapacityUnit] = useState('bays');
  const [latStr, setLatStr] = useState('');
  const [lngStr, setLngStr] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Station | null>(null);

  const zones = Array.from(new Set(stations.map((s) => s.zone)));
  const activeStationsCount = stations.filter((s) => (s.operationalStatus ?? 'Active') === 'Active').length;

  const filtered = stations.filter((s) => {
    if (serviceFilter !== 'ALL' && s.service !== serviceFilter) return false;
    if (zoneFilter !== 'ALL' && s.zone !== zoneFilter) return false;
    const stStatus = s.operationalStatus ?? 'Active';
    if (statusFilter !== 'ALL' && stStatus !== statusFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.zone.toLowerCase().includes(q) ||
      (s.address?.toLowerCase().includes(q) ?? false) ||
      s.service.toLowerCase().includes(q)
    );
  });

  const PAGE_SIZE = 8;
  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function openModal(s?: Station) {
    if (s) {
      const fallback = gridToLatLng(s.mapX, s.mapY);
      setEditingId(s.id);
      setName(s.name);
      setService(s.service);
      setZone(s.zone);
      setAddress(s.address ?? '');
      setContact(s.contact);
      setOperationalStatus(s.operationalStatus ?? 'Active');
      setCapacityTotal(s.capacityTotal);
      setCapacityUsed(s.capacityUsed);
      setCapacityUnit(s.capacityUnit);
      setLatStr(String(s.latitude ?? fallback.lat));
      setLngStr(String(s.longitude ?? fallback.lng));
    } else {
      setEditingId(undefined);
      setName('');
      setService('FIRE');
      setZone('');
      setAddress('');
      setContact('+1 (555) 204-0000');
      setOperationalStatus('Active');
      setCapacityTotal(10);
      setCapacityUsed(3);
      setCapacityUnit('bays');
      setLatStr('');
      setLngStr('');
    }
    setFormOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const parsedLat = latStr.trim() ? Number(latStr) : undefined;
    const parsedLng = lngStr.trim() ? Number(lngStr) : undefined;
    saveStation({
      id: editingId,
      name: name.trim(),
      service,
      zone: zone.trim(),
      address: address.trim() || undefined,
      contact: contact.trim(),
      operationalStatus,
      capacityTotal: Math.max(1, capacityTotal),
      capacityUsed: Math.min(capacityUsed, capacityTotal),
      capacityUnit,
      latitude: parsedLat !== undefined && Number.isFinite(parsedLat) ? parsedLat : undefined,
      longitude: parsedLng !== undefined && Number.isFinite(parsedLng) ? parsedLng : undefined,
    });
    setFormOpen(false);
  }

  const cellPad = getDensityCellClass(settings.density);

  return (
    <AppShell
      title="Stations Directory"
      quickActionLabel={canEditStations ? 'Add station' : undefined}
      onQuickAction={canEditStations ? () => openModal() : undefined}
    >
      {/* Station Overview Summary Strip */}
      <section aria-label="Stations Overview" className="cmd-stagger grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <article className="cmd-card border border-outline rounded p-gutter-lg">
          <p className="font-title text-title-md text-on-surface-variant">Total Stations</p>
          <p className="font-display text-display-lg text-on-surface tabular-nums mt-1">{stations.length}</p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            {activeStationsCount} Active · {stations.length - activeStationsCount} Inactive
          </p>
        </article>
        <article className="cmd-card border border-outline rounded p-gutter-lg">
          <p className="font-title text-title-md text-on-surface-variant">Stations by Service</p>
          <p className="font-label tabular-nums text-mono-md text-on-surface mt-2">
            POL:{stations.filter((s) => s.service === 'POLICE').length} · FIR:{stations.filter((s) => s.service === 'FIRE').length} · HOS:{stations.filter((s) => s.service === 'HOSPITAL').length} · CG:{stations.filter((s) => s.service === 'COAST_GUARD').length}
          </p>
        </article>
        <article className="cmd-card border border-outline rounded p-gutter-lg">
          <p className="font-title text-title-md text-on-surface-variant">Assigned Units</p>
          <p className="font-display text-display-lg text-hospital tabular-nums mt-1">
            {units.filter((u) => u.availability === 'Available').length}/{units.length}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">Ready at bases vs total</p>
        </article>
        <article className="cmd-card border border-outline rounded p-gutter-lg">
          <p className="font-title text-title-md text-on-surface-variant">Dispatched Units</p>
          <p className="font-display text-display-lg text-warning tabular-nums mt-1">
            {units.filter((u) => u.availability === 'Busy').length}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">Currently deployed from stations</p>
        </article>
      </section>

      {/* Multi-Agency Operational Readiness Cards */}
      <section aria-label="Agency Readiness" className="cmd-stagger grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
        {(
          [
            { service: 'POLICE', title: 'Police Command', icon: 'local_police', barColor: 'bg-police', borderAccent: 'border-t-police' },
            { service: 'FIRE', title: 'Fire & Rescue', icon: 'local_fire_department', barColor: 'bg-fire', borderAccent: 'border-t-fire' },
            { service: 'HOSPITAL', title: 'Ambulance / EMS', icon: 'local_hospital', barColor: 'bg-hospital', borderAccent: 'border-t-hospital' },
            { service: 'COAST_GUARD', title: 'Coast Guard', icon: 'anchor', barColor: 'bg-coastguard', borderAccent: 'border-t-coastguard' },
          ] as const
        ).map((ag) => {
          const svcStations = stations.filter((s) => s.service === ag.service);
          const svcUnits = units.filter((u) => u.service === ag.service);
          const readyUnits = svcUnits.filter((u) => u.availability === 'Available').length;
          const activeSvcIncidents = incidents.filter(
            (i) => !i.archived && i.status !== 'Resolved' && i.service === ag.service
          ).length;
          const usedCap = svcStations.reduce((sum, s) => sum + s.capacityUsed, 0);
          const totalCap = svcStations.reduce((sum, s) => sum + s.capacityTotal, 0);
          const loadPct = totalCap > 0 ? Math.round((usedCap / totalCap) * 100) : 0;

          return (
            <article
              key={ag.service}
              className={`cmd-card border border-outline border-t-2 ${ag.borderAccent} rounded p-gutter-md flex flex-col gap-2.5`}
            >
              <header className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AppIcon name={ag.icon} className="text-[18px] text-on-surface" />
                  <h2 className="font-title text-title-md text-on-surface">{ag.title}</h2>
                </div>
                <span className="font-label tabular-nums text-[11px] text-on-surface-variant">
                  {svcStations.length} post{svcStations.length === 1 ? '' : 's'}
                </span>
              </header>
              <div className="flex items-center justify-between text-body-sm">
                <span className="text-on-surface-variant">
                  Active Alerts: <strong className="text-on-surface tabular-nums">{activeSvcIncidents}</strong>
                </span>
                <span className="text-on-surface-variant">
                  Ready Units: <strong className="text-hospital tabular-nums">{readyUnits}/{svcUnits.length}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-surface-container-lowest overflow-hidden">
                  <div className={`h-full rounded-full ${ag.barColor}`} style={{ width: `${loadPct}%` }} />
                </div>
                <span className="font-label tabular-nums text-[11px] text-on-surface-variant">
                  {loadPct}% load
                </span>
              </div>
            </article>
          );
        })}
      </section>

      <section className="cmd-card border border-outline rounded flex flex-col overflow-hidden">
        <header className="p-gutter-lg border-b border-outline flex flex-col xl:flex-row xl:items-center justify-between gap-gutter-md">
          <div>
            <h2 className="font-title text-title-lg text-on-surface">
              Operational Facilities &amp; Capacity
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Police precincts, trauma hospitals, firehouses, and coast guard bases.
            </p>
          </div>
          <div role="search" className="flex flex-wrap items-center gap-gutter-sm">
            <select
              aria-label="Filter stations by service"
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
              aria-label="Filter stations by zone"
              value={zoneFilter}
              onChange={(e) => {
                setZoneFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm max-w-[165px]"
            >
              <option value="ALL">All Zones</option>
              {zones.map((z) => (
                <option key={z} value={z}>{z}</option>
              ))}
            </select>
            <select
              aria-label="Filter stations by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'ALL' | 'Active' | 'Inactive');
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
            <div className="relative flex items-center">
              <label htmlFor="station-search" className="visually-hidden">
                Search stations
              </label>
              <AppIcon name="search" className="absolute left-3 text-on-surface-variant text-[18px] pointer-events-none" />
              <input
                id="station-search"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search station, address, zone..."
                className="w-full sm:w-48 pl-9 pr-3 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </div>

            {canEditStations && (
              <button
                type="button"
                onClick={() => openModal()}
                className="inline-flex items-center gap-gutter-sm px-gutter-md py-1.5 rounded-sm bg-primary text-on-primary hover:bg-fire hover:text-on-fire font-label text-label-lg cursor-pointer"
              >
                <AppIcon name="add_business" className="text-[18px]" />
                Add Station
              </button>
            )}
          </div>
        </header>

        <div tabIndex={0} role="region" aria-labelledby="stations-caption" className="table-wrapper responsive-table">
          <table className="w-full text-left">
            <caption id="stations-caption" className="visually-hidden">
              Emergency stations and capacity overview
            </caption>
            <thead className="bg-surface-container-low border-b border-outline">
              <tr>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Station Name
                </th>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Service Type
                </th>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  District / Zone
                </th>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Contact Details
                </th>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Capacity
                </th>
                <th scope="col" className="px-gutter-md py-3 text-right text-on-surface-variant uppercase font-label text-label-sm">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline">
              {paginated.map((s) => {
                const pct = Math.round((s.capacityUsed / s.capacityTotal) * 100);
                const stationUnits = units.filter((u) => u.stationName === s.name);
                const stStatus = s.operationalStatus ?? 'Active';
                return (
                  <tr key={s.id} className="hover:bg-surface-container-high transition-colors duration-state-change">
                    <td data-label="Station Name" className={cellPad}>
                      <p className="font-title text-title-md text-on-surface">{s.name}</p>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        {s.address ?? s.zone} · {stationUnits.length} unit(s)
                      </p>
                    </td>
                    <td data-label="Service Type" className={cellPad}>
                      <div className="flex flex-col items-start gap-1">
                        <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${getServiceBadgeClass(s.service)}`}>
                          {s.service}
                        </span>
                        <span className={`font-label text-[11px] ${stStatus === 'Active' ? 'text-hospital' : 'text-fire'}`}>
                          {stStatus}
                        </span>
                      </div>
                    </td>
                    <td data-label="District / Zone" className={`${cellPad} font-body text-body-sm text-on-surface-variant`}>
                      {s.zone}
                    </td>
                    <td data-label="Contact" className={`${cellPad} font-label tabular-nums text-mono-sm text-on-surface-variant`}>
                      {s.contact}
                    </td>
                    <td data-label="Capacity" className={cellPad}>
                      <div className="flex items-center gap-2.5 min-w-[140px]">
                        <div className="flex-1 h-2 rounded-full bg-surface-container-lowest overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 85 ? 'bg-fire' : pct >= 65 ? 'bg-warning' : 'bg-hospital'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-label tabular-nums text-mono-sm text-on-surface">
                          {pct}% ({s.capacityUsed}/{s.capacityTotal} {s.capacityUnit})
                        </span>
                      </div>
                    </td>
                    <td data-label="Actions" className={`${cellPad} text-right`}>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(s)}
                          aria-label={`View details for ${s.name}`}
                          className="p-1.5 rounded-sm bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface cursor-pointer"
                        >
                          <AppIcon name="info" className="text-[16px]" />
                        </button>
                        {canEditStations ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openModal(s)}
                              aria-label={`Edit ${s.name}`}
                              className="p-1.5 rounded-sm bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface cursor-pointer"
                            >
                              <AppIcon name="edit" className="text-[16px]" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(s)}
                              aria-label={`Delete ${s.name}`}
                              className="p-1.5 rounded-sm bg-surface-container-low text-fire border border-outline-variant hover:bg-fire-container hover:text-on-fire-container cursor-pointer"
                            >
                              <AppIcon name="delete" className="text-[16px]" />
                            </button>
                          </>
                        ) : (
                          <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
                            Read-only
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <PaginationControls
          page={safePage}
          pageSize={PAGE_SIZE}
          totalItems={filtered.length}
          itemLabel="stations"
          onPageChange={setPage}
        />
      </section>

      <ModalDialog open={formOpen} onClose={() => setFormOpen(false)} titleId="stn-modal-title" size="lg">
        <header className="flex items-start justify-between p-gutter-lg border-b border-outline">
          <h2 id="stn-modal-title" className="font-title text-title-lg text-on-surface">
            Create / Edit Station
          </h2>
          <button
            type="button"
            onClick={() => setFormOpen(false)}
            aria-label="Close dialog"
            className="p-1.5 rounded-sm text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
          >
            <AppIcon name="close" className="text-[18px]" />
          </button>
        </header>
        <form onSubmit={handleSave} className="p-gutter-lg flex flex-col gap-gutter-md">
          <label htmlFor="stn-name" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Station Name</span>
            <input
              id="stn-name"
              required
              autoFocus
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Northside Fire Station 9"
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="stn-type" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Service Type</span>
              <select
                id="stn-type"
                value={service}
                onChange={(e) => setService(e.target.value as ServiceType)}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              >
                <option value="POLICE">POLICE</option>
                <option value="FIRE">FIRE</option>
                <option value="HOSPITAL">HOSPITAL</option>
                <option value="COAST_GUARD">COAST_GUARD</option>
              </select>
            </label>
            <label htmlFor="stn-cap" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Total Capacity</span>
              <input
                id="stn-cap"
                type="number"
                min={1}
                value={capacityTotal}
                onChange={(e) => setCapacityTotal(Number(e.target.value) || 1)}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-md focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="stn-zone" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">District / Zone</span>
              <input
                id="stn-zone"
                required
                type="text"
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                placeholder="e.g., Zone E · North Ridge"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
            <label htmlFor="stn-contact" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Contact Details</span>
              <input
                id="stn-contact"
                required
                type="tel"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="+1 (555) 204-0000"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="stn-address" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Street / Pier Address</span>
              <input
                id="stn-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g., 88 Embarcadero Pier Way"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
            <label htmlFor="stn-opstatus" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Operational Status</span>
              <select
                id="stn-opstatus"
                value={operationalStatus}
                onChange={(e) => setOperationalStatus(e.target.value as 'Active' | 'Inactive')}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="stn-lat" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Latitude (Optional)</span>
              <input
                id="stn-lat"
                type="number"
                step="any"
                value={latStr}
                onChange={(e) => setLatStr(e.target.value)}
                placeholder="e.g., 6.9271"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
            <label htmlFor="stn-lng" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Longitude (Optional)</span>
              <input
                id="stn-lng"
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
              onClick={() => setFormOpen(false)}
              className="px-gutter-md py-gutter-sm rounded-sm bg-surface-container-high text-on-surface border border-outline-variant cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-gutter-md py-gutter-sm rounded-sm bg-primary text-on-primary hover:bg-fire cursor-pointer"
            >
              Save Station
            </button>
          </footer>
        </form>
      </ModalDialog>

      <ModalDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        titleId="del-stn-title"
        describedBy="del-stn-body"
        variant="alert"
      >
        <header className="p-gutter-lg border-b border-outline flex items-center gap-gutter-sm">
          <AppIcon name="warning" className="text-fire text-[22px]" />
          <h2 id="del-stn-title" className="font-title text-title-lg text-on-surface">
            Remove Station?
          </h2>
        </header>
        <div id="del-stn-body" className="p-gutter-lg">
          <p className="font-body text-body-md text-on-surface-variant">
            Remove {deleteTarget?.name} from the stations directory?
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
              if (deleteTarget) deleteStation(deleteTarget.id);
              setDeleteTarget(null);
            }}
            className="px-gutter-md py-gutter-sm rounded-sm bg-primary text-on-primary hover:bg-fire cursor-pointer"
          >
            Confirm Delete
          </button>
        </footer>
      </ModalDialog>

      {/* Station Detail View Modal */}
      <ModalDialog
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        titleId="stn-detail-title"
        size="lg"
      >
        {detailTarget && (() => {
          const stnUnits = units.filter((u) => u.stationName === detailTarget.name);
          const readyCount = stnUnits.filter((u) => u.availability === 'Available').length;
          return (
            <>
              <header className="flex items-start justify-between p-gutter-lg border-b border-outline">
                <div>
                  <h2 id="stn-detail-title" className="font-title text-title-lg text-on-surface">
                    {detailTarget.name}
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                    {detailTarget.id} · {detailTarget.zone}{detailTarget.address ? ` · ${detailTarget.address}` : ''}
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
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                  <div className="p-3 rounded-sm bg-surface-container-low border border-outline">
                    <p className="font-label text-label-sm text-on-surface-variant">Service &amp; Status</p>
                    <p className="font-title text-title-md text-on-surface mt-1">
                      {detailTarget.service} · {detailTarget.operationalStatus ?? 'Active'}
                    </p>
                  </div>
                  <div className="p-3 rounded-sm bg-surface-container-low border border-outline">
                    <p className="font-label text-label-sm text-on-surface-variant">Facility Capacity</p>
                    <p className="font-label tabular-nums text-mono-md text-on-surface mt-1">
                      {detailTarget.capacityUsed}/{detailTarget.capacityTotal} {detailTarget.capacityUnit}
                    </p>
                  </div>
                  <div className="p-3 rounded-sm bg-surface-container-low border border-outline">
                    <p className="font-label text-label-sm text-on-surface-variant">Contact</p>
                    <p className="font-label tabular-nums text-mono-sm text-on-surface mt-1">{detailTarget.contact}</p>
                  </div>
                </div>
                <div>
                  <p className="font-label text-label-sm text-on-surface-variant uppercase mb-2">
                    Associated Response Units ({readyCount} ready / {stnUnits.length} total)
                  </p>
                  {stnUnits.length === 0 ? (
                    <p className="font-body text-body-sm text-on-surface-variant">No response units currently based here.</p>
                  ) : (
                    <ul className="flex flex-col gap-2 max-h-48 overflow-y-auto">
                      {stnUnits.map((u) => (
                        <li key={u.code} className="flex items-center justify-between p-2.5 rounded-sm bg-surface-container-low border border-outline">
                          <div>
                            <p className="font-label tabular-nums text-mono-sm text-on-surface">{u.code} · {u.vehicle}</p>
                            <p className="font-body text-body-sm text-on-surface-variant">{u.team}</p>
                          </div>
                          <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${getAvailabilityBadgeClass(u.availability)}`}>
                            {u.availability}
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
