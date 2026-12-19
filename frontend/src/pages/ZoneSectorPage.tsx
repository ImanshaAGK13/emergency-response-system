import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { ModalDialog } from '../components/ModalDialog';
import { useAegis } from '../context/AegisContext';
import type { SectorZone, ServiceType, UnitAvailability } from '../types/aegis';
import { getAvailabilityBadgeClass, getServiceBadgeClass } from '../utils/badges';
import { canManageStations } from '../utils/rbac';
import { AppIcon } from '../components/AppIcon';

export function ZoneSectorPage() {
  const { sectors, incidents, units, currentUser, saveSector } = useAegis();
  const canEditSectors = canManageStations(currentUser.role);
  const [serviceFilter, setServiceFilter] = useState<'ALL' | ServiceType>('ALL');
  const [availFilter, setAvailFilter] = useState<'ALL' | UnitAvailability>('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [primaryService, setPrimaryService] = useState<ServiceType>('POLICE');
  const [status, setStatus] = useState<SectorZone['status']>('Clear');
  const [stationsText, setStationsText] = useState('');
  const [unitCodesText, setUnitCodesText] = useState('');

  function openSectorModal(sec?: SectorZone) {
    if (sec) {
      setEditingId(sec.id);
      setCode(sec.code);
      setName(sec.name);
      setPrimaryService(sec.primaryService);
      setStatus(sec.status);
      setStationsText(sec.nearbyStations.join(', '));
      setUnitCodesText(sec.unitCodes.join(', '));
    } else {
      setEditingId(undefined);
      setCode('');
      setName('');
      setPrimaryService('POLICE');
      setStatus('Clear');
      setStationsText('');
      setUnitCodesText('');
    }
    setModalOpen(true);
  }

  function handleSaveSector(e: React.FormEvent) {
    e.preventDefault();
    const res = saveSector({
      id: editingId,
      code: code.trim(),
      name: name.trim(),
      primaryService,
      status,
      nearbyStations: stationsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      unitCodes: unitCodesText
        .split(',')
        .map((u) => u.trim().toUpperCase())
        .filter(Boolean),
    });
    if (res.ok) setModalOpen(false);
  }

  const filteredSectors = sectors.filter((sec) => {
    if (serviceFilter !== 'ALL' && sec.primaryService !== serviceFilter) return false;
    if (availFilter !== 'ALL') {
      const hasMatchingUnit = sec.unitCodes.some((code) => {
        const u = units.find((unit) => unit.code === code);
        return u?.availability === availFilter;
      });
      if (!hasMatchingUnit) return false;
    }
    return true;
  });

  return (
    <AppShell
      title="Zone & Sector Overview"
      quickActionLabel={canEditSectors ? 'Add sector zone' : undefined}
      onQuickAction={canEditSectors ? () => openSectorModal() : undefined}
    >
      <div role="search" className="bg-surface-container border border-outline rounded p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter sectors by primary service">
          {(['ALL', 'POLICE', 'HOSPITAL', 'FIRE', 'COAST_GUARD'] as const).map((svc) => {
            const active = serviceFilter === svc;
            return (
              <button
                key={svc}
                type="button"
                aria-pressed={active}
                onClick={() => setServiceFilter(svc)}
                className={`px-3 py-1.5 rounded-sm font-label text-label-sm cursor-pointer ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface'
                }`}
              >
                {svc === 'ALL' ? 'All' : svc}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <label htmlFor="avail-filter" className="flex items-center gap-2">
            <span className="font-label text-label-sm text-on-surface-variant">
              Unit Availability:
            </span>
            <select
              id="avail-filter"
              value={availFilter}
              onChange={(e) => setAvailFilter(e.target.value as 'ALL' | UnitAvailability)}
              className="px-3 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
            >
              <option value="ALL">All Statuses</option>
              <option value="Available">Available</option>
              <option value="Busy">Busy</option>
              <option value="Maintenance">Maintenance</option>
            </select>
          </label>
          {canEditSectors && (
            <button
              type="button"
              onClick={() => openSectorModal()}
              className="inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-label-md cursor-pointer"
            >
              <AppIcon name="add" className="text-[16px]" />
              Add Sector
            </button>
          )}
        </div>
      </div>

      <section className="cmd-stagger grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
        {filteredSectors.map((sec) => {
          const secIncidents = incidents.filter(
            (i) => i.sectorId === sec.code && i.status !== 'Resolved'
          );
          const secUnits = sec.unitCodes
            .map((code) => units.find((u) => u.code === code))
            .filter((u): u is NonNullable<typeof u> => Boolean(u));
          const topAccent =
            sec.status === 'Active'
              ? 'border-t-fire'
              : sec.status === 'Advisory'
              ? 'border-t-warning'
              : 'border-t-hospital';

          return (
            <article
              key={sec.id}
              className={`cmd-card cmd-card-interactive border border-outline border-t-2 ${topAccent} rounded p-gutter-lg flex flex-col justify-between gap-gutter-md`}
            >
              <div className="flex flex-col gap-gutter-md">
                <header className="flex items-start justify-between gap-2 pb-gutter-sm border-b border-outline">
                  <div>
                    <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
                      {sec.code}
                    </span>
                    <h2 className="font-title text-title-lg text-on-surface mt-0.5">
                      {sec.name}
                    </h2>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                        sec.status === 'Active'
                          ? 'bg-fire-container text-on-fire-container'
                          : sec.status === 'Advisory'
                          ? 'bg-warning-container text-on-warning-container'
                          : 'bg-hospital-container text-on-hospital-container'
                      }`}
                    >
                      {sec.status === 'Active' && (
                        <span className="relative flex h-1.5 w-1.5">
                          <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-fire opacity-75" />
                          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-fire" />
                        </span>
                      )}
                      {sec.status === 'Active'
                        ? `${secIncidents.length || 1} Active`
                        : sec.status}
                    </span>
                    {canEditSectors && (
                      <button
                        type="button"
                        onClick={() => openSectorModal(sec)}
                        aria-label={`Edit sector ${sec.code}`}
                        className="p-1 rounded-sm bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface cursor-pointer"
                      >
                        <AppIcon name="edit" className="text-[15px]" />
                      </button>
                    )}
                  </div>
                </header>

                <div>
                  <p className="font-label text-label-sm text-on-surface-variant uppercase">
                    Active Incidents
                  </p>
                  {secIncidents.length === 0 ? (
                    <p className="font-body text-body-sm text-on-surface-variant mt-1">
                      No active emergencies in sector.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-1.5 mt-1.5">
                      {secIncidents.map((inc) => (
                        <Link
                          key={inc.id}
                          to={`/incidents/${inc.id}`}
                          className="flex items-center justify-between gap-2 p-2 rounded-sm bg-surface-container-low border border-outline hover:border-fire"
                        >
                          <span className="font-label tabular-nums text-mono-sm text-on-surface">
                            {inc.id}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-label text-label-sm ${getServiceBadgeClass(
                              inc.service
                            )}`}
                          >
                            {inc.service} · {inc.severity}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="font-label text-label-sm text-on-surface-variant uppercase">
                    Nearby Stations
                  </p>
                  <p className="font-body text-body-sm text-on-surface mt-1">
                    {sec.nearbyStations.join(' · ')}
                  </p>
                </div>
              </div>

              <div className="pt-gutter-sm border-t border-outline">
                <p className="font-label text-label-sm text-on-surface-variant uppercase mb-2">
                  Assigned &amp; Patrolling Units
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {secUnits.map((u) => (
                    <span
                      key={u.code}
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-sm font-label tabular-nums text-mono-sm ${getAvailabilityBadgeClass(
                        u.availability
                      )}`}
                    >
                      {u.code} · {u.availability}
                    </span>
                  ))}
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <ModalDialog open={modalOpen} onClose={() => setModalOpen(false)} titleId="sector-modal-title">
        <header className="flex items-start justify-between p-gutter-lg border-b border-outline">
          <h2 id="sector-modal-title" className="font-title text-title-lg text-on-surface">
            {editingId ? 'Edit Sector Zone' : 'Create Sector Zone'}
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
        <form onSubmit={handleSaveSector} className="p-gutter-lg flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="sec-code" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Sector Code</span>
              <input
                id="sec-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="SECTOR BAY-06"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-sm"
              />
            </label>
            <label htmlFor="sec-name" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Sector Name</span>
              <input
                id="sec-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Bayfront Transit Corridor"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="sec-svc" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Primary Agency</span>
              <select
                id="sec-svc"
                value={primaryService}
                onChange={(e) => setPrimaryService(e.target.value as ServiceType)}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
              >
                <option value="POLICE">POLICE</option>
                <option value="FIRE">FIRE</option>
                <option value="HOSPITAL">HOSPITAL</option>
                <option value="COAST_GUARD">COAST_GUARD</option>
              </select>
            </label>
            <label htmlFor="sec-status" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Operational Status</span>
              <select
                id="sec-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as SectorZone['status'])}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
              >
                <option value="Clear">Clear</option>
                <option value="Advisory">Advisory</option>
                <option value="Active">Active</option>
              </select>
            </label>
          </div>
          <label htmlFor="sec-stations" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Nearby Stations (comma separated)</span>
            <input
              id="sec-stations"
              value={stationsText}
              onChange={(e) => setStationsText(e.target.value)}
              placeholder="Central Precinct, St. Jude Trauma Center"
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
            />
          </label>
          <label htmlFor="sec-units" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Assigned Unit Codes (comma separated)</span>
            <input
              id="sec-units"
              value={unitCodesText}
              onChange={(e) => setUnitCodesText(e.target.value)}
              placeholder="UNIT-POL-12, UNIT-AMB-07"
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-sm"
            />
          </label>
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
              Save Sector
            </button>
          </footer>
        </form>
      </ModalDialog>
    </AppShell>
  );
}
