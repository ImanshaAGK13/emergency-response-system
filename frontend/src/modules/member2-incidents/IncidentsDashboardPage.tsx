import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AppShell } from '../../components/AppShell';
import { CompactLiveMapWidget } from '../../components/CompactLiveMapWidget';
import { ModalDialog } from '../../components/ModalDialog';
import { AgencySplitBar, CapacityRing, MiniSparkline } from '../../components/TacticalCharts';
import { useAegis } from '../../context/AegisContext';
import type { Incident, IncidentLifecycle, ServiceType, Severity } from '../../types/aegis';
import {
  getAvailabilityBadgeClass,
  getDensityCellClass,
  getLifecycleBadgeClass,
  getServiceBadgeClass,
  getSeverityBadgeClass,
} from '../../utils/badges';
import { canArchiveIncidents, maskPatientName } from '../../utils/rbac';
import { AppIcon } from '../../components/AppIcon';

const SERVICE_TABS: Array<'ALL' | ServiceType> = [
  'ALL',
  'POLICE',
  'HOSPITAL',
  'FIRE',
  'COAST_GUARD',
];

export function IncidentsDashboardPage() {
  const {
    incidents,
    units,
    stations,
    dispatches,
    casualties,
    logs,
    sectors,
    settings,
    currentUser,
    saveIncident,
    addIncidentLog,
    archiveIncident,
    restoreIncident,
    deleteIncident,
  } = useAegis();
  const [searchParams, setSearchParams] = useSearchParams();

  const [serviceFilter, setServiceFilter] = useState<'ALL' | ServiceType>('ALL');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | Severity>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | IncidentLifecycle>('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [formOpen, setFormOpen] = useState(() => searchParams.get('new') === '1');
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [formTitle, setFormTitle] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formSector, setFormSector] = useState(() =>
    sectors[0]?.name ? `SECTOR ${sectors[0].code}` : 'SECTOR METRO-01'
  );
  const [formService, setFormService] = useState<ServiceType>('POLICE');
  const [formSeverity, setFormSeverity] = useState<Severity>('High');
  const [formStatus, setFormStatus] = useState<IncidentLifecycle>('Open');
  const [formCallerName, setFormCallerName] = useState('');
  const [formCallerPhone, setFormCallerPhone] = useState('');
  const [formLat, setFormLat] = useState('');
  const [formLng, setFormLng] = useState('');
  const [formSummary, setFormSummary] = useState('');
  const [formErrors, setFormErrors] = useState<{
    title?: string;
    location?: string;
    callerPhone?: string;
    latitude?: string;
    longitude?: string;
  }>({});
  const [page, setPage] = useState(1);

  const [drawerIncident, setDrawerIncident] = useState<Incident | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Incident | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<Incident | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Incident | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [actionSubmitting, setActionSubmitting] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const canArchive = canArchiveIncidents(currentUser.role);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const activeIncidents = incidents.filter((i) => !i.archived && i.status !== 'Resolved');
  const critCount = activeIncidents.filter((i) => i.severity === 'Critical').length;
  const highCount = activeIncidents.filter((i) => i.severity === 'High').length;
  const medCount = activeIncidents.filter((i) => i.severity === 'Medium').length;

  const availableUnits = units.filter((u) => u.availability === 'Available');
  const activeDispatches = dispatches.filter((d) => d.stage !== 'Completed');
  const avgEtaMin =
    activeDispatches.length > 0
      ? Math.max(
          3,
          Math.round(
            activeDispatches.reduce((sum, d) => sum + d.etaMinutes, 0) /
              activeDispatches.length
          )
        )
      : 5;
  const hospitalStations = stations.filter((s) => s.service === 'HOSPITAL');
  const freeHospitalBeds = hospitalStations.reduce(
    (sum, h) => sum + Math.max(0, h.capacityTotal - h.capacityUsed),
    0
  );
  const totalHospitalBeds = hospitalStations.reduce((sum, h) => sum + h.capacityTotal, 0);

  const filtered = incidents.filter((inc) => {
    if (!showArchived && inc.archived) return false;
    const svcMatch = serviceFilter === 'ALL' || inc.service === serviceFilter;
    const sevMatch = severityFilter === 'ALL' || inc.severity === severityFilter;
    const statusMatch = statusFilter === 'ALL' || inc.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const qMatch =
      !q ||
      inc.id.toLowerCase().includes(q) ||
      inc.title.toLowerCase().includes(q) ||
      inc.location.toLowerCase().includes(q) ||
      (inc.callerName?.toLowerCase().includes(q) ?? false);
    return svcMatch && sevMatch && statusMatch && qMatch;
  });

  const PAGE_SIZE = 8;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const potentialDuplicate =
    !editingId && (formLocation.trim().length >= 4 || formTitle.trim().length >= 5)
      ? incidents.find(
          (i) =>
            !i.archived &&
            i.status !== 'Resolved' &&
            ((formLocation.trim().length >= 4 &&
              i.location.toLowerCase().includes(formLocation.trim().toLowerCase())) ||
              (formTitle.trim().length >= 5 &&
                i.title.toLowerCase().includes(formTitle.trim().toLowerCase())))
        )
      : undefined;

  function openModal(inc?: Incident) {
    if (inc) {
      setEditingId(inc.id);
      setFormTitle(inc.title);
      setFormLocation(inc.location);
      setFormSector(inc.sectorId);
      setFormService(inc.service);
      setFormSeverity(inc.severity);
      setFormStatus(inc.status);
      setFormCallerName(inc.callerName ?? '');
      setFormCallerPhone(inc.callerPhone ?? '');
      setFormLat(inc.latitude !== undefined ? String(inc.latitude) : '');
      setFormLng(inc.longitude !== undefined ? String(inc.longitude) : '');
      setFormSummary(inc.summary);
    } else {
      setEditingId(undefined);
      setFormTitle('');
      setFormLocation('');
      setFormSector(sectors[0]?.name ? `SECTOR ${sectors[0].code}` : 'SECTOR METRO-01');
      setFormService('POLICE');
      setFormSeverity('High');
      setFormStatus('Open');
      setFormCallerName('');
      setFormCallerPhone('');
      setFormLat('');
      setFormLng('');
      setFormSummary('');
    }
    setFormErrors({});
    setFormOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const errors: typeof formErrors = {};
    const trimmedTitle = formTitle.trim();
    const trimmedLocation = formLocation.trim();
    const trimmedPhone = formCallerPhone.trim();
    const trimmedLat = formLat.trim();
    const trimmedLng = formLng.trim();

    if (!trimmedTitle) {
      errors.title = 'Description is required.';
    } else if (trimmedTitle.length < 3) {
      errors.title = 'Description must be at least 3 characters.';
    }

    if (!trimmedLocation) {
      errors.location = 'Location or coordinates are required.';
    } else if (trimmedLocation.length < 3) {
      errors.location = 'Location must be at least 3 characters.';
    }

    if (trimmedPhone && !/^[+\d\s\-().]{7,20}$/.test(trimmedPhone)) {
      errors.callerPhone = 'Enter a valid callback phone number (7–20 characters).';
    }

    let parsedLat: number | undefined;
    let parsedLng: number | undefined;

    if (trimmedLat && !trimmedLng) {
      errors.longitude = 'Longitude is required when latitude is provided.';
    } else if (!trimmedLat && trimmedLng) {
      errors.latitude = 'Latitude is required when longitude is provided.';
    }

    if (trimmedLat) {
      const n = Number(trimmedLat);
      if (!Number.isFinite(n) || n < -90 || n > 90) {
        errors.latitude = 'Latitude must be a number between -90 and 90.';
      } else {
        parsedLat = n;
      }
    }

    if (trimmedLng) {
      const n = Number(trimmedLng);
      if (!Number.isFinite(n) || n < -180 || n > 180) {
        errors.longitude = 'Longitude must be a number between -180 and 180.';
      } else {
        parsedLng = n;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    const saved = saveIncident({
      id: editingId,
      title: trimmedTitle,
      location: trimmedLocation,
      sectorId: formSector,
      service: formService,
      severity: formSeverity,
      status: formStatus,
      callerName: formCallerName.trim() || undefined,
      callerPhone: trimmedPhone || undefined,
      latitude: parsedLat,
      longitude: parsedLng,
      summary: formSummary.trim(),
    });
    setHighlightedId(saved.id);
    window.setTimeout(() => setHighlightedId((cur) => (cur === saved.id ? null : cur)), 2300);
    setFormOpen(false);
  }

  function handleToggleHold(inc: Incident) {
    const nextStatus: IncidentLifecycle = inc.status === 'On Hold' ? 'Open' : 'On Hold';
    saveIncident({
      id: inc.id,
      title: inc.title,
      location: inc.location,
      sectorId: inc.sectorId,
      service: inc.service,
      severity: inc.severity,
      status: nextStatus,
      callerName: inc.callerName,
      callerPhone: inc.callerPhone,
      latitude: inc.latitude,
      longitude: inc.longitude,
      summary: inc.summary,
    });
    addIncidentLog(
      inc.id,
      nextStatus === 'On Hold'
        ? `Incident ${inc.id} placed On Hold / Standby by operator.`
        : `Incident ${inc.id} resumed from Hold to active queue.`,
      'FIELD_NOTE',
      nextStatus === 'On Hold' ? 'WARNING' : 'INFO',
      inc.service
    );
    setHighlightedId(inc.id);
    window.setTimeout(() => setHighlightedId((cur) => (cur === inc.id ? null : cur)), 2300);
  }

  const cellPad = getDensityCellClass(settings.density);

  return (
    <AppShell
      title="Incidents Dashboard"
      quickActionLabel="Report new incident"
      onQuickAction={() => openModal()}
    >
      {/* 24/7 Emergency Readiness & Live Wait Strip */}
      <section
        aria-label="24/7 Dispatch Readiness"
        className="cmd-card border border-outline rounded px-gutter-lg py-3 flex flex-wrap items-center justify-between gap-gutter-md"
      >
        <div className="flex flex-wrap items-center gap-gutter-md">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-hospital-container/70 border border-hospital/40 font-label text-label-sm text-on-hospital-container">
            <span className="w-2 h-2 rounded-full bg-hospital" />
            24/7 Dispatch Active
          </span>
          <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
            Avg Response ETA: <strong className="text-on-surface">{avgEtaMin} min</strong>
          </span>
          <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
            ER Beds Open: <strong className="text-coastguard">{freeHospitalBeds}/{totalHospitalBeds}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="tel:+18005550119"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container-low border border-outline-variant hover:border-fire font-label tabular-nums text-mono-sm text-on-surface"
          >
            <AppIcon name="call" className="text-[16px] text-fire" />
            1-800-555-0119
          </a>
          <Link
            to="/portal"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary-container text-on-primary-container border border-fire/40 hover:bg-primary hover:text-on-primary font-label text-label-sm transition-colors duration-state-change"
          >
            <AppIcon name="support_agent" className="text-[16px]" />
            24/7 SOS Portal
          </Link>
        </div>
      </section>

      {/* Top KPI Summary Strip */}
      <section
        aria-label="Operational KPIs"
        className="cmd-stagger grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch"
      >
        <article className="cmd-card cmd-card-interactive border border-outline border-t-2 border-t-fire rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between">
            <h2 className="font-title text-title-md text-on-surface-variant">
              Active Incidents
            </h2>
            <AppIcon name="emergency" className="text-fire text-[20px]" />
          </header>
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="font-display text-display-lg text-on-surface tabular-nums">
                {activeIncidents.length}
              </p>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">
                {critCount} Critical · {highCount} High · {medCount} Medium
              </p>
            </div>
            <MiniSparkline values={[3, 4, 4, 5, 6, Math.max(2, activeIncidents.length)]} color="#EF4444" />
          </div>
          <AgencySplitBar
            segments={[
              { label: 'POLICE', count: activeIncidents.filter((i) => i.service === 'POLICE').length, color: '#E4E4E7' },
              { label: 'FIRE', count: activeIncidents.filter((i) => i.service === 'FIRE').length, color: '#EF4444' },
              { label: 'HOSPITAL', count: activeIncidents.filter((i) => i.service === 'HOSPITAL').length, color: '#10B981' },
              { label: 'COAST_GUARD', count: activeIncidents.filter((i) => i.service === 'COAST_GUARD').length, color: '#14B8A6' },
            ]}
          />
        </article>

        <article className="cmd-card cmd-card-interactive border border-outline border-t-2 border-t-hospital rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between">
            <h2 className="font-title text-title-md text-on-surface-variant">
              Available Units
            </h2>
            <AppIcon name="local_shipping" className="text-hospital text-[20px]" />
          </header>
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="font-display text-display-lg text-on-surface tabular-nums">
                {availableUnits.length}
              </p>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">
                {availableUnits.filter((u) => u.service === 'HOSPITAL').length} EMS ·{' '}
                {availableUnits.filter((u) => u.service === 'FIRE').length} Fire ·{' '}
                {availableUnits.filter((u) => u.service === 'COAST_GUARD').length} Coast Guard
              </p>
            </div>
            <CapacityRing used={availableUnits.length} total={Math.max(1, units.length)} color="#10B981" />
          </div>
        </article>

        <article className="cmd-card cmd-card-interactive border border-outline border-t-2 border-t-warning rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between">
            <h2 className="font-title text-title-md text-on-surface-variant">
              Active Dispatches
            </h2>
            <AppIcon name="hub" className="text-warning text-[20px]" />
          </header>
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="font-display text-display-lg text-on-surface tabular-nums">
                {activeDispatches.length}
              </p>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">
                {activeDispatches.filter((d) => d.stage === 'On Scene').length} On Scene ·{' '}
                {activeDispatches.filter((d) => d.stage === 'En Route').length} En Route ·{' '}
                {activeDispatches.filter((d) => d.stage === 'Assigned' || d.stage === 'Accepted').length} Queued
              </p>
            </div>
            <MiniSparkline values={[2, 3, 5, 4, 4, Math.max(1, activeDispatches.length)]} color="#F59E0B" />
          </div>
        </article>

        <article className="cmd-card cmd-card-interactive border border-outline border-t-2 border-t-coastguard rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between">
            <h2 className="font-title text-title-md text-on-surface-variant">
              Casualties
            </h2>
            <AppIcon name="medical_services" className="text-coastguard text-[20px]" />
          </header>
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="font-display text-display-lg text-on-surface tabular-nums">
                {casualties.length}
              </p>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">
                {casualties.filter((c) => c.triage === 'Critical').length} Critical ·{' '}
                {casualties.filter((c) => c.triage === 'Moderate').length} Moderate ·{' '}
                {casualties.filter((c) => c.triage === 'Minor').length} Minor
              </p>
            </div>
            <MiniSparkline values={[2, 3, 4, 4, 5, Math.max(1, casualties.length)]} color="#14B8A6" />
          </div>
        </article>
      </section>

      {/* Main Table + Compact Map Widget Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
        <section className="xl:col-span-9 cmd-card border border-outline rounded flex flex-col overflow-hidden min-w-0">
          <div role="search" className="p-gutter-lg border-b border-outline flex flex-col xl:flex-row xl:items-center justify-between gap-gutter-md">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter incidents by service">
              {SERVICE_TABS.map((svc) => {
                const active = serviceFilter === svc;
                return (
                  <button
                    key={svc}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setServiceFilter(svc);
                      setPage(1);
                    }}
                    className={`px-3.5 py-1.5 rounded-full font-label text-label-md cursor-pointer transition-colors duration-state-change ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface border border-outline-variant'
                    }`}
                  >
                    {svc === 'ALL' ? 'All' : svc}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm">
              <label htmlFor="severity-filter" className="visually-hidden">
                Filter by severity
              </label>
              <select
                id="severity-filter"
                value={severityFilter}
                onChange={(e) => {
                  setSeverityFilter(e.target.value as 'ALL' | Severity);
                  setPage(1);
                }}
                className="px-3 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              >
                <option value="ALL">All Severities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>

              <label htmlFor="status-filter" className="visually-hidden">
                Filter by status
              </label>
              <select
                id="status-filter"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'ALL' | IncidentLifecycle);
                  setPage(1);
                }}
                className="px-3 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              >
                <option value="ALL">All Statuses</option>
                <option value="Open">Open</option>
                <option value="On Hold">On Hold</option>
                <option value="Dispatched">Dispatched</option>
                <option value="On Scene">On Scene</option>
                <option value="Resolved">Resolved</option>
              </select>

              <div className="relative flex items-center">
                <label htmlFor="incident-search" className="visually-hidden">
                  Search incidents
                </label>
                <AppIcon name="search" className="absolute left-3 text-on-surface-variant text-[18px] pointer-events-none" />
                <input
                  id="incident-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search ID, title, or location..."
                  className="w-full sm:w-56 pl-9 pr-3 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
                />
              </div>

              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-label-sm text-on-surface-variant cursor-pointer">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => {
                    setShowArchived(e.target.checked);
                    setPage(1);
                  }}
                  className="rounded-sm bg-surface-container-lowest border-outline-variant text-fire focus:ring-fire"
                />
                <span>Archived</span>
              </label>

              <button
                type="button"
                onClick={() => openModal()}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-1.5 rounded-full bg-primary text-on-primary hover:bg-fire hover:text-on-fire transition-colors duration-state-change cursor-pointer"
              >
                <AppIcon name="add_alert" className="text-[18px]" />
                <span className="font-label text-label-lg">Report Incident</span>
              </button>
            </div>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="incidents-table-caption"
            className="table-wrapper responsive-table"
          >
            <table className="w-full text-left">
              <caption id="incidents-table-caption" className="visually-hidden">
                Active and resolved emergency incidents
              </caption>
              <thead className="bg-surface-container-low border-b border-outline">
                <tr>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase tracking-wider font-label text-label-sm">
                    Incident ID
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase tracking-wider font-label text-label-sm">
                    Description &amp; Location
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase tracking-wider font-label text-label-sm">
                    Service
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase tracking-wider font-label text-label-sm">
                    Severity
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase tracking-wider font-label text-label-sm">
                    Lifecycle
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-right text-on-surface-variant uppercase tracking-wider font-label text-label-sm">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {paginated.map((inc) => (
                  <tr
                    key={inc.id}
                    onClick={() => setDrawerIncident(inc)}
                    className={`hover:bg-surface-container-high transition-colors duration-state-change cursor-pointer ${
                      highlightedId === inc.id ? 'cmd-new-highlight' : ''
                    }`}
                  >
                    <td data-label="Incident ID" className={cellPad}>
                      <span className="font-label tabular-nums text-mono-md text-on-surface">
                        {inc.id}
                      </span>
                    </td>
                    <td data-label="Description" className={cellPad}>
                      <p className="font-title text-title-md text-on-surface">{inc.title}</p>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        {inc.location} · {inc.reportedAt}
                      </p>
                    </td>
                    <td data-label="Service" className={cellPad}>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${getServiceBadgeClass(
                          inc.service
                        )}`}
                      >
                        {inc.service}
                      </span>
                    </td>
                    <td data-label="Severity" className={cellPad}>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${getSeverityBadgeClass(
                          inc.severity
                        )}`}
                      >
                        {inc.severity}
                      </span>
                    </td>
                    <td data-label="Lifecycle" className={cellPad}>
                      <div className="flex flex-col items-start gap-1">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${getLifecycleBadgeClass(
                            inc.status
                          )}`}
                        >
                          {inc.status}
                        </span>
                        {!inc.archived &&
                          inc.status !== 'Resolved' &&
                          !dispatches.some(
                            (d) => d.incidentId === inc.id && d.stage !== 'Completed'
                          ) && (
                            <span className="font-label tabular-nums text-[11px] text-warning">
                              Needs Unit
                            </span>
                          )}
                      </div>
                    </td>
                    <td
                      data-label="Actions"
                      className={`${cellPad} text-right`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end flex-wrap gap-1.5">
                        {!inc.archived && inc.status !== 'Resolved' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleHold(inc)}
                              aria-label={
                                inc.status === 'On Hold'
                                  ? `Resume ${inc.id} from hold`
                                  : `Place ${inc.id} on hold`
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-label text-label-sm cursor-pointer transition-colors ${
                                inc.status === 'On Hold'
                                  ? 'bg-warning-container text-on-warning-container border-warning/40 hover:opacity-90'
                                  : 'bg-surface-container-low text-on-surface-variant border-outline-variant hover:border-warning hover:text-warning'
                              }`}
                            >
                              <AppIcon
                                name={inc.status === 'On Hold' ? 'play_circle' : 'pause_circle'}
                                className="text-[14px]"
                              />
                              <span>{inc.status === 'On Hold' ? 'Resume' : 'Hold'}</span>
                            </button>
                            <Link
                              to={`/dispatch?incidentId=${inc.id}`}
                              aria-label={`Dispatch unit to ${inc.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary text-on-primary hover:bg-fire font-label text-label-sm transition-colors"
                            >
                              <AppIcon name="send" className="text-[13px]" />
                              <span>Dispatch</span>
                            </Link>
                          </>
                        )}
                        <Link
                          to={`/incidents/${inc.id}`}
                          aria-label={`Open full detail for ${inc.id}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface hover:border-outline-variant"
                        >
                          <AppIcon name="open_in_new" className="text-[16px]" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => openModal(inc)}
                          aria-label={`Edit ${inc.id}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface cursor-pointer"
                        >
                          <AppIcon name="edit" className="text-[16px]" />
                        </button>
                        {inc.archived ? (
                          canArchive && (
                            <button
                              type="button"
                              onClick={() => setRestoreTarget(inc)}
                              aria-label={`Restore ${inc.id}`}
                              className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-surface-container-low text-hospital border border-outline-variant hover:bg-hospital-container hover:text-on-hospital-container cursor-pointer"
                            >
                              <AppIcon name="restore_from_trash" className="text-[16px]" />
                            </button>
                          )
                        ) : (
                          canArchive && (
                            <>
                              <button
                                type="button"
                                onClick={() => setArchiveTarget(inc)}
                                aria-label={`Archive ${inc.id}`}
                                className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-surface-container-low text-warning border border-outline-variant hover:bg-warning-container hover:text-on-warning-container cursor-pointer"
                              >
                                <AppIcon name="archive" className="text-[16px]" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget(inc);
                                }}
                                aria-label={`Delete ${inc.id}`}
                                className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-surface-container-low text-fire border border-outline-variant hover:bg-fire-container hover:text-on-fire-container cursor-pointer"
                              >
                                <AppIcon name="delete" className="text-[16px]" />
                              </button>
                            </>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filtered.length === 0 && (
            <div className="p-gutter-xl text-center">
              <AppIcon name="inbox" className="text-on-surface-variant text-[32px] mb-2" />
              <p className="font-title text-title-md text-on-surface">
                No incidents match this filter
              </p>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">
                Try switching service tabs, severity filter, or clearing your search query.
              </p>
              <button
                type="button"
                onClick={() => {
                  setServiceFilter('ALL');
                  setSeverityFilter('ALL');
                  setStatusFilter('ALL');
                  setSearchQuery('');
                  setShowArchived(false);
                  setPage(1);
                }}
                className="mt-3 px-4 py-1.5 rounded-full bg-surface-container-high border border-outline-variant hover:border-fire font-label text-label-sm text-on-surface cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          )}

          {filtered.length > 0 && (
            <div className="px-gutter-lg py-3 border-t border-outline flex flex-wrap items-center justify-between gap-2">
              <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
                Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} incidents
              </span>
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant hover:border-fire disabled:opacity-40 font-label text-label-sm text-on-surface cursor-pointer"
                >
                  Previous
                </button>
                <span className="px-2 font-label tabular-nums text-mono-sm text-on-surface">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant hover:border-fire disabled:opacity-40 font-label text-label-sm text-on-surface cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>

        <div className="xl:col-span-3 flex flex-col gap-gutter-md">
          <CompactLiveMapWidget />

          {/* Live Unit Readiness Rail */}
          <section
            aria-label="Unit Readiness"
            className="cmd-card border border-outline rounded p-gutter-md flex flex-col gap-3"
          >
            <header className="flex items-center justify-between gap-2 pb-2 border-b border-outline">
              <div className="flex items-center gap-2">
                <AppIcon name="local_shipping" className="text-[17px] text-hospital" />
                <h2 className="font-title text-title-md text-on-surface">Unit Readiness</h2>
              </div>
              <Link
                to="/units"
                className="font-label text-label-sm text-on-primary-container hover:underline"
              >
                Manage Fleet →
              </Link>
            </header>
            <ul className="flex flex-col gap-2">
              {units.slice(0, 5).map((u) => {
                const svcIcon =
                  u.service === 'HOSPITAL'
                    ? 'ambulance'
                    : u.service === 'FIRE'
                    ? 'fire_truck'
                    : u.service === 'COAST_GUARD'
                    ? 'directions_boat'
                    : 'local_police';
                const unitTone =
                  u.service === 'HOSPITAL'
                    ? 'text-hospital'
                    : u.service === 'FIRE'
                    ? 'text-fire'
                    : u.service === 'COAST_GUARD'
                    ? 'text-coastguard'
                    : 'text-police';
                return (
                  <li
                    key={u.code}
                    className="flex items-center justify-between gap-2 p-2 rounded-sm bg-surface-container-low border border-outline"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <AppIcon name={svcIcon} className={`text-[16px] shrink-0 ${unitTone}`} />
                      <div className="min-w-0">
                        <p className="font-label tabular-nums text-mono-sm text-on-surface truncate">
                          {u.code.replace('UNIT-', '')}
                        </p>
                        <p className="font-body text-[11px] text-on-surface-variant truncate">
                          {u.team}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full font-label text-[11px] shrink-0 ${getAvailabilityBadgeClass(
                        u.availability
                      )}`}
                    >
                      {u.availability}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Recent Activity Feed */}
          <section
            aria-label="Recent Activity"
            className="cmd-card border border-outline rounded p-gutter-md flex flex-col gap-3"
          >
            <header className="flex items-center justify-between gap-2 pb-2 border-b border-outline">
              <div className="flex items-center gap-2">
                <AppIcon name="timeline" className="text-[17px] text-coastguard" />
                <h2 className="font-title text-title-md text-on-surface">Recent Activity</h2>
              </div>
              <Link
                to="/logs"
                className="font-label text-label-sm text-on-primary-container hover:underline"
              >
                View All →
              </Link>
            </header>
            <ul className="flex flex-col gap-2">
              {logs.slice(0, 4).map((l) => (
                <li
                  key={l.id}
                  className="p-2 rounded-sm bg-surface-container-low border border-outline flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label tabular-nums text-[11px] text-on-surface">
                      {l.incidentId}
                    </span>
                    <span className="font-label tabular-nums text-[11px] text-on-surface-variant">
                      {l.timestamp}
                    </span>
                  </div>
                  <p className="font-body text-[12px] text-on-surface-variant line-clamp-2">
                    {l.message}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {/* Create / Edit Incident Modal */}
      <ModalDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        titleId="inc-modal-title"
        size="lg"
      >
        <header className="flex items-start justify-between gap-gutter-md p-gutter-lg border-b border-outline">
          <div>
            <h2 id="inc-modal-title" className="font-title text-title-lg text-on-surface">
              {editingId ? `Edit Incident · ${editingId}` : 'Report New Incident'}
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant mt-1">
              Log or update an emergency incident in the simulation queue.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFormOpen(false)}
            aria-label="Close dialog"
            className="p-1.5 rounded-sm text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface cursor-pointer"
          >
            <AppIcon name="close" className="text-[18px]" />
          </button>
        </header>
        <form onSubmit={handleSave} noValidate className="p-gutter-lg flex flex-col gap-gutter-md">
          <label htmlFor="new-inc-name" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Description</span>
            <input
              id="new-inc-name"
              name="title"
              required
              autoFocus
              type="text"
              aria-invalid={Boolean(formErrors.title)}
              value={formTitle}
              onChange={(e) => {
                setFormTitle(e.target.value);
                if (formErrors.title) setFormErrors((prev) => ({ ...prev, title: undefined }));
              }}
              placeholder="e.g., High-Rise Elevator Entrapment"
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
            />
            {formErrors.title && (
              <span role="alert" className="font-body text-body-sm text-fire">
                {formErrors.title}
              </span>
            )}
          </label>
          <label htmlFor="new-inc-loc" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">
              Location / Coordinates
            </span>
            <input
              id="new-inc-loc"
              name="location"
              required
              type="text"
              aria-invalid={Boolean(formErrors.location)}
              value={formLocation}
              onChange={(e) => {
                setFormLocation(e.target.value);
                if (formErrors.location) setFormErrors((prev) => ({ ...prev, location: undefined }));
              }}
              placeholder="e.g., 880 Commerce Tower"
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
            />
            {formErrors.location && (
              <span role="alert" className="font-body text-body-sm text-fire">
                {formErrors.location}
              </span>
            )}
          </label>
          {potentialDuplicate && (
            <div
              role="status"
              className="p-3 rounded-sm bg-warning-container/40 border border-warning/40 flex items-start gap-2.5"
            >
              <AppIcon name="content_copy" className="text-warning text-[18px] shrink-0" />
              <p className="font-body text-body-sm text-on-surface">
                Possible duplicate active incident:{' '}
                <span className="font-label tabular-nums">{potentialDuplicate.id}</span> ({potentialDuplicate.title} at {potentialDuplicate.location}).
              </p>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="new-inc-caller" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Caller / Reporter Name
              </span>
              <input
                id="new-inc-caller"
                name="callerName"
                type="text"
                autoComplete="name"
                value={formCallerName}
                onChange={(e) => setFormCallerName(e.target.value)}
                placeholder="e.g., Alex Morgan"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
            <label htmlFor="new-inc-phone" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Callback Phone
              </span>
              <input
                id="new-inc-phone"
                name="callerPhone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                aria-invalid={Boolean(formErrors.callerPhone)}
                value={formCallerPhone}
                onChange={(e) => {
                  setFormCallerPhone(e.target.value);
                  if (formErrors.callerPhone) {
                    setFormErrors((prev) => ({ ...prev, callerPhone: undefined }));
                  }
                }}
                placeholder="e.g., +1 555-0194"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-label tabular-nums text-mono-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
              {formErrors.callerPhone && (
                <span role="alert" className="font-body text-body-sm text-fire">
                  {formErrors.callerPhone}
                </span>
              )}
            </label>
          </div>
          <label htmlFor="new-inc-sector" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Operational Sector</span>
            <select
              id="new-inc-sector"
              value={formSector}
              onChange={(e) => setFormSector(e.target.value)}
              className="w-full px-2.5 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
            >
              {sectors.map((s) => {
                const val = `SECTOR ${s.code}`;
                return (
                  <option key={s.id} value={val}>
                    {val} — {s.name}
                  </option>
                );
              })}
              {!sectors.some((s) => `SECTOR ${s.code}` === formSector) && (
                <option value={formSector}>{formSector}</option>
              )}
            </select>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
            <label htmlFor="new-inc-service" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Service Type</span>
              <select
                id="new-inc-service"
                value={formService}
                onChange={(e) => setFormService(e.target.value as ServiceType)}
                className="w-full px-2.5 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              >
                <option value="POLICE">POLICE</option>
                <option value="FIRE">FIRE</option>
                <option value="HOSPITAL">HOSPITAL</option>
                <option value="COAST_GUARD">COAST_GUARD</option>
              </select>
            </label>
            <label htmlFor="new-inc-severity" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Severity</span>
              <select
                id="new-inc-severity"
                value={formSeverity}
                onChange={(e) => setFormSeverity(e.target.value as Severity)}
                className="w-full px-2.5 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </label>
            <label htmlFor="new-inc-status" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Status</span>
              <select
                id="new-inc-status"
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as IncidentLifecycle)}
                className="w-full px-2.5 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              >
                <option value="Open">Open</option>
                <option value="On Hold">On Hold</option>
                <option value="Dispatched">Dispatched</option>
                <option value="On Scene">On Scene</option>
                <option value="Resolved">Resolved</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="new-inc-lat" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Latitude (Optional)</span>
              <input
                id="new-inc-lat"
                type="number"
                step="any"
                aria-invalid={Boolean(formErrors.latitude)}
                value={formLat}
                onChange={(e) => {
                  setFormLat(e.target.value);
                  if (formErrors.latitude) {
                    setFormErrors((prev) => ({ ...prev, latitude: undefined }));
                  }
                }}
                placeholder="e.g., 6.9271"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-label tabular-nums text-mono-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
              {formErrors.latitude && (
                <span role="alert" className="font-body text-body-sm text-fire">
                  {formErrors.latitude}
                </span>
              )}
            </label>
            <label htmlFor="new-inc-lng" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Longitude (Optional)</span>
              <input
                id="new-inc-lng"
                type="number"
                step="any"
                aria-invalid={Boolean(formErrors.longitude)}
                value={formLng}
                onChange={(e) => {
                  setFormLng(e.target.value);
                  if (formErrors.longitude) {
                    setFormErrors((prev) => ({ ...prev, longitude: undefined }));
                  }
                }}
                placeholder="e.g., 79.8612"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-label tabular-nums text-mono-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
              {formErrors.longitude && (
                <span role="alert" className="font-body text-body-sm text-fire">
                  {formErrors.longitude}
                </span>
              )}
            </label>
          </div>
          <label htmlFor="new-inc-summary" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">
              Operational Brief
            </span>
            <textarea
              id="new-inc-summary"
              rows={2}
              value={formSummary}
              onChange={(e) => setFormSummary(e.target.value)}
              placeholder="Optional scene details, hazards, or access notes..."
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
            />
          </label>
          <footer className="flex items-center justify-end gap-gutter-sm pt-gutter-md border-t border-outline mt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-gutter-md py-gutter-sm rounded-sm bg-surface-container-high text-on-surface border border-outline-variant cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-gutter-md py-gutter-sm rounded-sm bg-primary text-on-primary hover:bg-fire hover:text-on-fire cursor-pointer"
            >
              Save Incident
            </button>
          </footer>
        </form>
      </ModalDialog>

      {/* Incident Quick Detail Slide-Over Drawer */}
      <ModalDialog
        open={Boolean(drawerIncident)}
        onClose={() => setDrawerIncident(null)}
        titleId="drawer-inc-id"
        variant="drawer"
      >
        {drawerIncident && (
          <>
            <header className="p-gutter-lg border-b border-outline flex items-start justify-between gap-gutter-md bg-surface-container-low">
              <div>
                <span id="drawer-inc-id" className="font-label tabular-nums text-mono-md text-fire">
                  {drawerIncident.id}
                </span>
                <h2 className="font-title text-title-lg text-on-surface mt-1">
                  {drawerIncident.title}
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                  {drawerIncident.location}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerIncident(null)}
                aria-label="Close detail drawer"
                className="p-1.5 rounded-sm text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
              >
                <AppIcon name="close" className="text-[20px]" />
              </button>
            </header>

            <div className="p-gutter-lg flex flex-col gap-gutter-lg">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                <div className="p-3 rounded-sm bg-surface-container-low border border-outline">
                  <p className="font-label text-label-sm text-on-surface-variant">Service</p>
                  <p className="font-title text-title-md text-on-surface mt-1">
                    {drawerIncident.service}
                  </p>
                </div>
                <div className="p-3 rounded-sm bg-surface-container-low border border-outline">
                  <p className="font-label text-label-sm text-on-surface-variant">Severity</p>
                  <p className="font-title text-title-md text-fire mt-1">
                    {drawerIncident.severity}
                  </p>
                </div>
                <div className="p-3 rounded-sm bg-surface-container-low border border-outline">
                  <p className="font-label text-label-sm text-on-surface-variant">Lifecycle</p>
                  <p className="font-title text-title-md text-hospital mt-1">
                    {drawerIncident.status}
                  </p>
                </div>
              </div>

              <section className="flex flex-col gap-2">
                <h3 className="font-title text-title-md text-on-surface">
                  Assigned Dispatches
                </h3>
                {dispatches.filter((d) => d.incidentId === drawerIncident.id).length === 0 ? (
                  <p className="font-body text-body-sm text-on-surface-variant">
                    No units currently assigned.
                  </p>
                ) : (
                  dispatches
                    .filter((d) => d.incidentId === drawerIncident.id)
                    .map((d) => (
                      <div
                        key={d.id}
                        className="p-3 rounded-sm bg-surface-container-low border border-outline flex items-center justify-between"
                      >
                        <div>
                          <p className="font-label tabular-nums text-mono-md text-on-surface">{d.unitCode}</p>
                          <p className="font-body text-body-sm text-on-surface-variant">
                            {d.assignedTime}
                          </p>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-hospital-container text-on-hospital-container font-label text-label-sm">
                          {d.stage}
                        </span>
                      </div>
                    ))
                )}
              </section>

              <section className="flex flex-col gap-2">
                <h3 className="font-title text-title-md text-on-surface">
                  Linked Casualties
                </h3>
                {casualties.filter((c) => c.incidentId === drawerIncident.id).length === 0 ? (
                  <p className="font-body text-body-sm text-on-surface-variant">
                    No casualties logged for this incident.
                  </p>
                ) : (
                  casualties
                    .filter((c) => c.incidentId === drawerIncident.id)
                    .map((c) => (
                      <div
                        key={c.id}
                        className="p-3 rounded-sm bg-surface-container-low border border-outline flex items-center justify-between"
                      >
                        <div>
                          <p className="font-title text-title-md text-on-surface">
                            {maskPatientName(c.patientName, currentUser.role)} (Age {c.age})
                          </p>
                          <p className="font-body text-body-sm text-on-surface-variant">
                            {c.hospital} · {c.careStatus}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${getSeverityBadgeClass(
                            c.triage === 'Critical'
                              ? 'Critical'
                              : c.triage === 'Moderate'
                              ? 'High'
                              : 'Low'
                          )}`}
                        >
                          {c.triage}
                        </span>
                      </div>
                    ))
                )}
              </section>

              <section className="flex flex-col gap-2">
                <h3 className="font-title text-title-md text-on-surface">
                  Live Log Entries
                </h3>
                <ul className="border-l border-outline ml-2 pl-4 flex flex-col gap-3">
                  {logs
                    .filter((l) => l.incidentId === drawerIncident.id)
                    .map((l) => (
                      <li key={l.id}>
                        <p className="font-label tabular-nums text-mono-sm text-on-surface-variant">
                          {l.timestamp}
                        </p>
                        <p className="font-body text-body-sm text-on-surface">{l.message}</p>
                      </li>
                    ))}
                </ul>
              </section>

              <div className="pt-gutter-md border-t border-outline flex flex-wrap gap-gutter-sm">
                <Link
                  to={`/dispatch?incidentId=${drawerIncident.id}`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-primary text-on-primary hover:bg-fire font-label text-label-md"
                >
                  <AppIcon name="send" className="text-[17px]" />
                  Dispatch Unit
                </Link>
                {drawerIncident.status !== 'Resolved' && (
                  <button
                    type="button"
                    onClick={() => {
                      saveIncident({
                        id: drawerIncident.id,
                        title: drawerIncident.title,
                        location: drawerIncident.location,
                        sectorId: drawerIncident.sectorId,
                        service: drawerIncident.service,
                        severity: drawerIncident.severity,
                        status: 'Resolved',
                        callerName: drawerIncident.callerName,
                        callerPhone: drawerIncident.callerPhone,
                        latitude: drawerIncident.latitude,
                        longitude: drawerIncident.longitude,
                        summary: drawerIncident.summary,
                      });
                      setDrawerIncident(null);
                    }}
                    className="px-4 py-2.5 rounded-full bg-hospital-container text-on-hospital-container border border-hospital/40 hover:bg-hospital hover:text-on-hospital font-label text-label-md cursor-pointer transition-colors"
                  >
                    Resolve
                  </button>
                )}
                <Link
                  to={`/incidents/${drawerIncident.id}`}
                  className="px-4 py-2.5 rounded-full bg-surface-container-high text-on-surface border border-outline-variant hover:border-fire font-label text-label-md inline-flex items-center justify-center"
                >
                  Full Detail
                </Link>
                {canArchive &&
                  (drawerIncident.archived ? (
                    <button
                      type="button"
                      onClick={() => setRestoreTarget(drawerIncident)}
                      className="px-4 py-2.5 rounded-full bg-hospital-container text-on-hospital-container border border-hospital/40 hover:bg-hospital hover:text-on-hospital font-label text-label-md cursor-pointer transition-colors"
                    >
                      Restore
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setArchiveTarget(drawerIncident)}
                        className="px-4 py-2.5 rounded-full bg-surface-container-high text-warning border border-outline-variant hover:border-warning font-label text-label-md cursor-pointer transition-colors"
                      >
                        Archive
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget(drawerIncident);
                        }}
                        className="px-4 py-2.5 rounded-full bg-surface-container-high text-fire border border-outline-variant hover:border-fire font-label text-label-md cursor-pointer transition-colors"
                      >
                        Delete
                      </button>
                    </>
                  ))}
              </div>
            </div>
          </>
        )}
      </ModalDialog>

      {/* Archive Confirmation AlertDialog */}
      <ModalDialog
        open={Boolean(archiveTarget)}
        onClose={() => {
          if (!actionSubmitting) setArchiveTarget(null);
        }}
        titleId="del-inc-title"
        describedBy="del-inc-body"
        variant="alert"
      >
        <header className="p-gutter-lg border-b border-outline flex items-center gap-gutter-sm">
          <AppIcon name="archive" className="text-warning text-[22px]" />
          <h2 id="del-inc-title" className="font-title text-title-lg text-on-surface">
            Archive Incident Record
          </h2>
        </header>
        <div className="p-gutter-lg">
          <p id="del-inc-body" className="font-body text-body-md text-on-surface-variant">
            Move <strong className="text-on-surface">{archiveTarget?.id}</strong> ({archiveTarget?.title}) to archive? Linked dispatches, casualties, and audit logs will be preserved and can be restored anytime.
          </p>
        </div>
        <footer className="flex items-center justify-end gap-gutter-sm p-gutter-lg border-t border-outline bg-surface-container-low">
          <button
            type="button"
            autoFocus
            disabled={actionSubmitting}
            onClick={() => setArchiveTarget(null)}
            className="px-gutter-md py-gutter-sm rounded-sm bg-surface-container-high text-on-surface border border-outline-variant disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={actionSubmitting}
            onClick={() => {
              if (!archiveTarget) return;
              setActionSubmitting(true);
              try {
                const res = archiveIncident(archiveTarget.id);
                if (res.ok && drawerIncident?.id === archiveTarget.id) {
                  setDrawerIncident(null);
                }
                setArchiveTarget(null);
              } finally {
                setActionSubmitting(false);
              }
            }}
            className="px-gutter-md py-gutter-sm rounded-sm bg-primary text-on-primary hover:bg-fire hover:text-on-fire disabled:opacity-50 cursor-pointer"
          >
            {actionSubmitting ? 'Archiving...' : 'Confirm Archive'}
          </button>
        </footer>
      </ModalDialog>

      {/* Restore Confirmation AlertDialog */}
      <ModalDialog
        open={Boolean(restoreTarget)}
        onClose={() => {
          if (!actionSubmitting) setRestoreTarget(null);
        }}
        titleId="restore-inc-title"
        describedBy="restore-inc-body"
        variant="alert"
      >
        <header className="p-gutter-lg border-b border-outline flex items-center gap-gutter-sm">
          <AppIcon name="restore_from_trash" className="text-hospital text-[22px]" />
          <h2 id="restore-inc-title" className="font-title text-title-lg text-on-surface">
            Restore Incident Record
          </h2>
        </header>
        <div className="p-gutter-lg">
          <p id="restore-inc-body" className="font-body text-body-md text-on-surface-variant">
            Restore <strong className="text-on-surface">{restoreTarget?.id}</strong> ({restoreTarget?.title}) back to the active operational queue?
          </p>
        </div>
        <footer className="flex items-center justify-end gap-gutter-sm p-gutter-lg border-t border-outline bg-surface-container-low">
          <button
            type="button"
            autoFocus
            disabled={actionSubmitting}
            onClick={() => setRestoreTarget(null)}
            className="px-gutter-md py-gutter-sm rounded-sm bg-surface-container-high text-on-surface border border-outline-variant disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={actionSubmitting}
            onClick={() => {
              if (!restoreTarget) return;
              setActionSubmitting(true);
              try {
                const res = restoreIncident(restoreTarget.id);
                if (res.ok && drawerIncident?.id === restoreTarget.id) {
                  setDrawerIncident(null);
                }
                setRestoreTarget(null);
              } finally {
                setActionSubmitting(false);
              }
            }}
            className="px-gutter-md py-gutter-sm rounded-sm bg-hospital text-on-hospital hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {actionSubmitting ? 'Restoring...' : 'Confirm Restore'}
          </button>
        </footer>
      </ModalDialog>

      {/* Permanent Delete AlertDialog */}
      <ModalDialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!actionSubmitting) {
            setDeleteError(null);
            setDeleteTarget(null);
          }
        }}
        titleId="perm-del-inc-title"
        describedBy="perm-del-inc-body"
        variant="alert"
      >
        <header className="p-gutter-lg border-b border-outline flex items-center gap-gutter-sm bg-fire-container/30">
          <AppIcon name="warning" className="text-fire text-[22px]" />
          <h2 id="perm-del-inc-title" className="font-title text-title-lg text-fire">
            Delete Incident Record?
          </h2>
        </header>
        <div className="p-gutter-lg flex flex-col gap-2">
          <p id="perm-del-inc-body" className="font-body text-body-md text-on-surface-variant">
            Permanently delete <strong className="text-on-surface">{deleteTarget?.id}</strong> ({deleteTarget?.title})?{' '}
            <strong className="text-fire">This action cannot be undone.</strong> Incidents with active dispatches cannot be deleted until resolved or cancelled.
          </p>
          {deleteError && (
            <span role="alert" className="font-body text-body-sm text-fire">
              {deleteError}
            </span>
          )}
        </div>
        <footer className="flex items-center justify-end gap-gutter-sm p-gutter-lg border-t border-outline bg-surface-container-low">
          <button
            type="button"
            autoFocus
            disabled={actionSubmitting}
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget(null);
            }}
            className="px-gutter-md py-gutter-sm rounded-sm bg-surface-container-high text-on-surface border border-outline-variant disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={actionSubmitting}
            onClick={() => {
              if (!deleteTarget) return;
              setActionSubmitting(true);
              try {
                const res = deleteIncident(deleteTarget.id);
                if (res.ok) {
                  if (drawerIncident?.id === deleteTarget.id) {
                    setDrawerIncident(null);
                  }
                  setDeleteError(null);
                  setDeleteTarget(null);
                } else {
                  setDeleteError(res.error ?? 'Unable to delete incident.');
                }
              } finally {
                setActionSubmitting(false);
              }
            }}
            className="px-gutter-md py-gutter-sm rounded-sm bg-fire text-on-fire hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {actionSubmitting ? 'Deleting...' : 'Confirm Delete'}
          </button>
        </footer>
      </ModalDialog>
    </AppShell>
  );
}
