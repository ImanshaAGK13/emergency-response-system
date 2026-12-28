import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../../components/AppShell';
import { ModalDialog } from '../../components/ModalDialog';
import { useAegis } from '../../context/AegisContext';
import type { IncidentLifecycle, ServiceType, Severity } from '../../types/aegis';
import {
  getLifecycleBadgeClass,
  getServiceBadgeClass,
  getSeverityBadgeClass,
  getStageBadgeClass,
  getTriageBadgeClass,
} from '../../utils/badges';
import { canArchiveIncidents, maskPatientName } from '../../utils/rbac';
import { AppIcon } from '../../components/AppIcon';

type DetailTab = 'dispatches' | 'casualties' | 'logs';

export function IncidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    incidents,
    dispatches,
    casualties,
    logs,
    sectors,
    currentUser,
    saveIncident,
    addIncidentLog,
    archiveIncident,
    restoreIncident,
    deleteIncident,
  } = useAegis();
  const [activeTab, setActiveTab] = useState<DetailTab>('dispatches');
  const [logNote, setLogNote] = useState('');
  const [logError, setLogError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editSector, setEditSector] = useState('');
  const [editService, setEditService] = useState<ServiceType>('POLICE');
  const [editSeverity, setEditSeverity] = useState<Severity>('High');
  const [editStatus, setEditStatus] = useState<IncidentLifecycle>('Open');
  const [editLat, setEditLat] = useState('');
  const [editLng, setEditLng] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editErrors, setEditErrors] = useState<{
    title?: string;
    location?: string;
    latitude?: string;
    longitude?: string;
  }>({});

  const [archiveOpen, setArchiveOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [actionSubmitting, setActionSubmitting] = useState(false);

  const canArchive = canArchiveIncidents(currentUser.role);

  const incident = incidents.find((i) => i.id === id);

  if (!incident) {
    return (
      <AppShell title="Incident Detail">
        <section className="bg-surface-container border border-outline rounded p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
          <AppIcon name="search_off" className="text-fire text-[36px]" />
          <h2 className="font-headline text-headline-md text-on-surface">
            Incident Record Not Found
          </h2>
          <p className="font-body text-body-md text-on-surface-variant max-w-md">
            No incident matching <span className="font-label tabular-nums">{id}</span> exists in the command queue.
          </p>
          <Link
            to="/incidents"
            className="px-gutter-md py-2 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-label-lg"
          >
            Back to Incidents
          </Link>
        </section>
      </AppShell>
    );
  }

  const incDispatches = dispatches.filter((d) => d.incidentId === incident.id);
  const incCasualties = casualties.filter((c) => c.incidentId === incident.id);
  const incLogs = logs.filter((l) => l.incidentId === incident.id);

  function openEditModal() {
    if (!incident) return;
    setEditTitle(incident.title);
    setEditLocation(incident.location);
    setEditSector(incident.sectorId);
    setEditService(incident.service);
    setEditSeverity(incident.severity);
    setEditStatus(incident.status);
    setEditLat(incident.latitude !== undefined ? String(incident.latitude) : '');
    setEditLng(incident.longitude !== undefined ? String(incident.longitude) : '');
    setEditSummary(incident.summary);
    setEditErrors({});
    setEditOpen(true);
  }

  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!incident) return;
    const errors: typeof editErrors = {};
    const trimmedTitle = editTitle.trim();
    const trimmedLocation = editLocation.trim();
    const trimmedLat = editLat.trim();
    const trimmedLng = editLng.trim();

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
      setEditErrors(errors);
      return;
    }

    saveIncident({
      id: incident.id,
      title: trimmedTitle,
      location: trimmedLocation,
      sectorId: editSector,
      service: editService,
      severity: editSeverity,
      status: editStatus,
      callerName: incident.callerName,
      callerPhone: incident.callerPhone,
      latitude: parsedLat,
      longitude: parsedLng,
      summary: editSummary.trim(),
    });
    setEditOpen(false);
  }

  function handleQuickStatus(nextStatus: IncidentLifecycle) {
    if (!incident) return;
    saveIncident({
      id: incident.id,
      title: incident.title,
      location: incident.location,
      sectorId: incident.sectorId,
      service: incident.service,
      severity: incident.severity,
      status: nextStatus,
      callerName: incident.callerName,
      callerPhone: incident.callerPhone,
      latitude: incident.latitude,
      longitude: incident.longitude,
      summary: incident.summary,
    });
  }

  return (
    <AppShell title="Incident Detail">
      <div className="flex items-center gap-2 text-body-sm text-on-surface-variant">
        <Link to="/incidents" className="hover:text-on-surface">
          Incidents
        </Link>
        <span>/</span>
        <span className="font-label tabular-nums text-mono-sm text-on-surface">{incident.id}</span>
      </div>

      {/* Incident Header Card */}
      <section className="bg-surface-container border border-outline rounded p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-label tabular-nums text-mono-md text-on-surface">
                {incident.id}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${getServiceBadgeClass(
                  incident.service
                )}`}
              >
                {incident.service}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${getSeverityBadgeClass(
                  incident.severity
                )}`}
              >
                {incident.severity}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${getLifecycleBadgeClass(
                  incident.status
                )}`}
              >
                {incident.status}
              </span>
            </div>

            <h2 className="font-headline text-headline-lg text-on-surface">
              {incident.title}
            </h2>

            <div className="flex flex-wrap items-center gap-gutter-md text-body-sm text-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="location_on" className="text-[16px]" />
                {incident.sectorId} · {incident.location}
              </span>
              {incident.latitude !== undefined && incident.longitude !== undefined && (
                <span className="inline-flex items-center gap-1.5 font-label tabular-nums text-mono-sm">
                  <AppIcon name="explore" className="text-[16px]" />
                  {incident.latitude.toFixed(4)}, {incident.longitude.toFixed(4)}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 font-label tabular-nums text-mono-sm">
                <AppIcon name="schedule" className="text-[16px]" />
                Reported {incident.reportedAt}
              </span>
              {(incident.callerName || incident.callerPhone) && (
                <span className="inline-flex items-center gap-1.5 font-label tabular-nums text-mono-sm">
                  <AppIcon name="call" className="text-[16px]" />
                  {incident.callerName ?? 'Caller'}
                  {incident.callerPhone ? ` (${incident.callerPhone})` : ''}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
            <Link
              to={`/dispatch?incidentId=${incident.id}`}
              className="inline-flex items-center gap-2 px-gutter-md py-2 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-label-lg"
            >
              <AppIcon name="send" className="text-[18px]" />
              Assign Unit
            </Link>
            <button
              type="button"
              onClick={openEditModal}
              className="inline-flex items-center gap-2 px-gutter-md py-2 rounded-sm bg-surface-container-high text-on-surface border border-outline-variant hover:border-fire font-label text-label-md cursor-pointer"
            >
              <AppIcon name="edit" className="text-[18px]" />
              Edit Incident
            </button>
            {!incident.archived && incident.status !== 'Resolved' && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickStatus(incident.status === 'On Hold' ? 'Open' : 'On Hold')
                  }
                  className="inline-flex items-center gap-2 px-gutter-md py-2 rounded-sm bg-surface-container-high text-on-surface border border-outline-variant hover:border-warning font-label text-label-md cursor-pointer"
                >
                  <AppIcon
                    name={incident.status === 'On Hold' ? 'play_circle' : 'pause_circle'}
                    className="text-[18px]"
                  />
                  {incident.status === 'On Hold' ? 'Resume' : 'Hold'}
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickStatus('Resolved')}
                  className="inline-flex items-center gap-2 px-gutter-md py-2 rounded-sm bg-hospital-container text-on-hospital-container border border-hospital/40 hover:bg-hospital hover:text-on-hospital font-label text-label-md cursor-pointer"
                >
                  <AppIcon name="check_circle" className="text-[18px]" />
                  Resolve
                </button>
              </>
            )}
            {canArchive &&
              (incident.archived ? (
                <button
                  type="button"
                  onClick={() => setRestoreOpen(true)}
                  className="inline-flex items-center gap-2 px-gutter-md py-2 rounded-sm bg-hospital-container text-on-hospital-container border border-hospital/40 hover:bg-hospital hover:text-on-hospital font-label text-label-md cursor-pointer"
                >
                  <AppIcon name="restore_from_trash" className="text-[18px]" />
                  Restore
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setArchiveOpen(true)}
                    className="inline-flex items-center gap-2 px-gutter-md py-2 rounded-sm bg-surface-container-high text-warning border border-outline-variant hover:border-warning font-label text-label-md cursor-pointer"
                  >
                    <AppIcon name="archive" className="text-[18px]" />
                    Archive
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-gutter-md py-2 rounded-sm bg-surface-container-high text-fire border border-outline-variant hover:border-fire font-label text-label-md cursor-pointer"
                  >
                    <AppIcon name="delete" className="text-[18px]" />
                    Delete
                  </button>
                </>
              ))}
            <Link
              to="/map"
              className="inline-flex items-center gap-2 px-gutter-md py-2 rounded-sm bg-surface-container-high text-on-surface border border-outline-variant hover:border-fire font-label text-label-md"
            >
              <AppIcon name="my_location" className="text-[18px]" />
              View on Map
            </Link>
          </div>
        </div>

        <p className="font-body text-body-md text-on-surface-variant border-t border-outline pt-gutter-md">
          {incident.summary}
        </p>
      </section>

      {/* Tabs + Content */}
      <section className="bg-surface-container border border-outline rounded overflow-hidden flex flex-col">
        <div
          role="tablist"
          aria-label="Incident related records"
          className="px-gutter-lg pt-gutter-md border-b border-outline flex flex-wrap gap-gutter-sm bg-surface-container-low"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'dispatches'}
            onClick={() => setActiveTab('dispatches')}
            className={`px-gutter-md py-2.5 font-label text-label-lg border-b-2 transition-colors duration-state-change cursor-pointer ${
              activeTab === 'dispatches'
                ? 'border-fire text-on-surface'
                : 'border-transparent text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Assigned Dispatches{' '}
            <span className="ml-1 px-2 py-0.5 rounded-full bg-surface-container-highest font-label tabular-nums text-mono-sm">
              {incDispatches.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'casualties'}
            onClick={() => setActiveTab('casualties')}
            className={`px-gutter-md py-2.5 font-label text-label-lg border-b-2 transition-colors duration-state-change cursor-pointer ${
              activeTab === 'casualties'
                ? 'border-fire text-on-surface'
                : 'border-transparent text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Linked Casualties{' '}
            <span className="ml-1 px-2 py-0.5 rounded-full bg-surface-container-highest font-label tabular-nums text-mono-sm">
              {incCasualties.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'logs'}
            onClick={() => setActiveTab('logs')}
            className={`px-gutter-md py-2.5 font-label text-label-lg border-b-2 transition-colors duration-state-change cursor-pointer ${
              activeTab === 'logs'
                ? 'border-fire text-on-surface'
                : 'border-transparent text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Incident Timeline Logs{' '}
            <span className="ml-1 px-2 py-0.5 rounded-full bg-surface-container-highest font-label tabular-nums text-mono-sm">
              {incLogs.length}
            </span>
          </button>
        </div>

        {activeTab === 'dispatches' && (
          <div className="flex flex-col">
            <div className="px-gutter-lg py-3 border-b border-outline flex items-center justify-between bg-surface-container-low">
              <span className="font-body text-body-sm text-on-surface-variant">
                Units assigned to {incident.id}
              </span>
              <Link
                to={`/dispatch?incidentId=${incident.id}`}
                className="font-label text-label-sm text-on-primary-container hover:underline"
              >
                Open Dispatch Console →
              </Link>
            </div>
            <div className="table-wrapper responsive-table">
            <table className="w-full text-left">
              <caption className="visually-hidden">Assigned dispatches for {incident.id}</caption>
              <thead className="bg-surface-container-low border-b border-outline">
                <tr>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                    Dispatch ID
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                    Unit Code
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                    Service Type
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                    Assigned Time
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                    ETA
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                    Stage
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {incDispatches.map((d) => (
                  <tr key={d.id} className="hover:bg-surface-container-high">
                    <td data-label="Dispatch ID" className="px-gutter-md py-3.5 font-label tabular-nums text-mono-md">
                      {d.id}
                    </td>
                    <td data-label="Unit Code" className="px-gutter-md py-3.5 font-label tabular-nums text-mono-md">
                      {d.unitCode}
                    </td>
                    <td data-label="Service Type" className="px-gutter-md py-3.5">
                      <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${getServiceBadgeClass(d.service)}`}>
                        {d.service}
                      </span>
                    </td>
                    <td data-label="Assigned Time" className="px-gutter-md py-3.5 font-label tabular-nums text-mono-sm text-on-surface-variant">
                      {d.assignedTime}
                    </td>
                    <td data-label="ETA" className="px-gutter-md py-3.5 font-label tabular-nums text-mono-md">
                      {d.etaMinutes === 0 ? 'Arrived' : `${d.etaMinutes} min`}
                    </td>
                    <td data-label="Stage" className="px-gutter-md py-3.5">
                      <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${getStageBadgeClass(d.stage)}`}>
                        {d.stage}
                      </span>
                    </td>
                  </tr>
                ))}
                {incDispatches.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-gutter-lg py-gutter-xl text-center text-body-sm text-on-surface-variant">
                      No dispatches currently assigned to {incident.id}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            </div>
          </div>
        )}

        {activeTab === 'casualties' && (
          <div className="flex flex-col">
            <div className="px-gutter-lg py-3 border-b border-outline flex items-center justify-between bg-surface-container-low">
              <span className="font-body text-body-sm text-on-surface-variant">
                Casualty records linked to {incident.id}
              </span>
              <Link
                to={`/casualties?incidentId=${incident.id}`}
                className="font-label text-label-sm text-on-primary-container hover:underline"
              >
                Manage Casualties →
              </Link>
            </div>
            <div className="table-wrapper responsive-table">
            <table className="w-full text-left">
              <caption className="visually-hidden">Linked casualties for {incident.id}</caption>
              <thead className="bg-surface-container-low border-b border-outline">
                <tr>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                    Case ID
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                    Patient / Age
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                    Triage Level
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                    Injury Summary
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                    Hospital / Care Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {incCasualties.map((c) => (
                  <tr key={c.id} className="hover:bg-surface-container-high">
                    <td data-label="Case ID" className="px-gutter-md py-3.5 font-label tabular-nums text-mono-md">
                      {c.id}
                    </td>
                    <td data-label="Patient / Age" className="px-gutter-md py-3.5 font-title text-title-md">
                      {maskPatientName(c.patientName, currentUser.role)} ({c.age})
                    </td>
                    <td data-label="Triage Level" className="px-gutter-md py-3.5">
                      <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${getTriageBadgeClass(c.triage)}`}>
                        {c.triage}
                      </span>
                    </td>
                    <td data-label="Injury Summary" className="px-gutter-md py-3.5 text-body-sm text-on-surface-variant">
                      {c.injurySummary}
                    </td>
                    <td data-label="Hospital / Care Status" className="px-gutter-md py-3.5 text-body-sm">
                      {c.hospital} · {c.careStatus}
                    </td>
                  </tr>
                ))}
                {incCasualties.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-gutter-lg py-gutter-xl text-center text-body-sm text-on-surface-variant">
                      No casualties linked to {incident.id}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            </div>
          </div>
        )}

        {activeTab === 'logs' && (
          <div className="p-gutter-lg flex flex-col gap-gutter-lg">
            <div className="flex items-center justify-between">
              <span className="font-body text-body-sm text-on-surface-variant">
                Timeline entries for {incident.id}
              </span>
              <Link
                to="/logs"
                className="font-label text-label-sm text-on-primary-container hover:underline"
              >
                View All Logs →
              </Link>
            </div>
            <form
              noValidate
              onSubmit={(e: React.FormEvent) => {
                e.preventDefault();
                if (!logNote.trim()) {
                  setLogError('Log entry message cannot be empty.');
                  return;
                }
                const res = addIncidentLog(incident.id, logNote);
                if (res.ok) {
                  setLogNote('');
                  setLogError(null);
                } else {
                  setLogError(res.error ?? 'Failed to add log entry.');
                }
              }}
              className="flex flex-col gap-2 pb-gutter-md border-b border-outline"
            >
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
                <label htmlFor="incident-log-note" className="visually-hidden">
                  Add operational timeline note
                </label>
                <input
                  id="incident-log-note"
                  type="text"
                  required
                  aria-invalid={Boolean(logError)}
                  value={logNote}
                  onChange={(e) => {
                    setLogNote(e.target.value);
                    if (logError) setLogError(null);
                  }}
                  placeholder="Log field radio update, command escalation, or situational note..."
                  className="flex-1 px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-label-md cursor-pointer shrink-0"
                >
                  Append Log
                </button>
              </div>
              {logError && (
                <span role="alert" className="font-body text-body-sm text-fire">
                  {logError}
                </span>
              )}
            </form>

            {incLogs.length === 0 ? (
              <p className="text-body-sm text-on-surface-variant">
                No timeline entries logged yet for {incident.id}.
              </p>
            ) : (
              <ul className="border-l border-outline ml-2 pl-4 flex flex-col gap-4">
                {incLogs.map((l) => (
                  <li key={l.id}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
                        {l.timestamp}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-surface-container-high font-label text-label-sm text-on-surface">
                        {l.role}
                      </span>
                      <span className="font-body text-body-sm text-on-surface-variant">
                        {l.actor}
                      </span>
                    </div>
                    <p className="font-body text-body-md text-on-surface mt-1">{l.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Edit Incident Modal */}
      <ModalDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        titleId="detail-edit-title"
        size="lg"
      >
        <header className="flex items-start justify-between gap-gutter-md p-gutter-lg border-b border-outline">
          <div>
            <h2 id="detail-edit-title" className="font-title text-title-lg text-on-surface">
              Edit Incident · {incident.id}
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant mt-1">
              Update description, location, coordinates, severity, or lifecycle status.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditOpen(false)}
            aria-label="Close edit dialog"
            className="p-1.5 rounded-sm text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface cursor-pointer"
          >
            <AppIcon name="close" className="text-[18px]" />
          </button>
        </header>
        <form onSubmit={handleSaveEdit} noValidate className="p-gutter-lg flex flex-col gap-gutter-md">
          <label htmlFor="detail-edit-name" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Description</span>
            <input
              id="detail-edit-name"
              type="text"
              required
              aria-invalid={Boolean(editErrors.title)}
              value={editTitle}
              onChange={(e) => {
                setEditTitle(e.target.value);
                if (editErrors.title) setEditErrors((prev) => ({ ...prev, title: undefined }));
              }}
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
            />
            {editErrors.title && (
              <span role="alert" className="font-body text-body-sm text-fire">
                {editErrors.title}
              </span>
            )}
          </label>
          <label htmlFor="detail-edit-loc" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Location / Coordinates</span>
            <input
              id="detail-edit-loc"
              type="text"
              required
              aria-invalid={Boolean(editErrors.location)}
              value={editLocation}
              onChange={(e) => {
                setEditLocation(e.target.value);
                if (editErrors.location) setEditErrors((prev) => ({ ...prev, location: undefined }));
              }}
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
            />
            {editErrors.location && (
              <span role="alert" className="font-body text-body-sm text-fire">
                {editErrors.location}
              </span>
            )}
          </label>
          <label htmlFor="detail-edit-sector" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Operational Sector</span>
            <select
              id="detail-edit-sector"
              value={editSector}
              onChange={(e) => setEditSector(e.target.value)}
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
              {!sectors.some((s) => `SECTOR ${s.code}` === editSector) && (
                <option value={editSector}>{editSector}</option>
              )}
            </select>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
            <label htmlFor="detail-edit-service" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Service Type</span>
              <select
                id="detail-edit-service"
                value={editService}
                onChange={(e) => setEditService(e.target.value as ServiceType)}
                className="w-full px-2.5 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              >
                <option value="POLICE">POLICE</option>
                <option value="FIRE">FIRE</option>
                <option value="HOSPITAL">HOSPITAL</option>
                <option value="COAST_GUARD">COAST_GUARD</option>
              </select>
            </label>
            <label htmlFor="detail-edit-severity" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Severity</span>
              <select
                id="detail-edit-severity"
                value={editSeverity}
                onChange={(e) => setEditSeverity(e.target.value as Severity)}
                className="w-full px-2.5 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </label>
            <label htmlFor="detail-edit-status" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Status</span>
              <select
                id="detail-edit-status"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as IncidentLifecycle)}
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
            <label htmlFor="detail-edit-lat" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Latitude (Optional)</span>
              <input
                id="detail-edit-lat"
                type="number"
                step="any"
                aria-invalid={Boolean(editErrors.latitude)}
                value={editLat}
                onChange={(e) => {
                  setEditLat(e.target.value);
                  if (editErrors.latitude) setEditErrors((prev) => ({ ...prev, latitude: undefined }));
                }}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
              {editErrors.latitude && (
                <span role="alert" className="font-body text-body-sm text-fire">
                  {editErrors.latitude}
                </span>
              )}
            </label>
            <label htmlFor="detail-edit-lng" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Longitude (Optional)</span>
              <input
                id="detail-edit-lng"
                type="number"
                step="any"
                aria-invalid={Boolean(editErrors.longitude)}
                value={editLng}
                onChange={(e) => {
                  setEditLng(e.target.value);
                  if (editErrors.longitude) setEditErrors((prev) => ({ ...prev, longitude: undefined }));
                }}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
              {editErrors.longitude && (
                <span role="alert" className="font-body text-body-sm text-fire">
                  {editErrors.longitude}
                </span>
              )}
            </label>
          </div>
          <label htmlFor="detail-edit-summary" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Operational Brief</span>
            <textarea
              id="detail-edit-summary"
              rows={2}
              value={editSummary}
              onChange={(e) => setEditSummary(e.target.value)}
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
            />
          </label>
          <footer className="flex items-center justify-end gap-gutter-sm pt-gutter-md border-t border-outline mt-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="px-gutter-md py-gutter-sm rounded-sm bg-surface-container-high text-on-surface border border-outline-variant cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-gutter-md py-gutter-sm rounded-sm bg-primary text-on-primary hover:bg-fire hover:text-on-fire cursor-pointer"
            >
              Save Changes
            </button>
          </footer>
        </form>
      </ModalDialog>

      {/* Archive Confirmation Modal */}
      <ModalDialog
        open={archiveOpen}
        onClose={() => {
          if (!actionSubmitting) setArchiveOpen(false);
        }}
        titleId="detail-archive-title"
        describedBy="detail-archive-body"
        variant="alert"
      >
        <header className="p-gutter-lg border-b border-outline flex items-center gap-gutter-sm">
          <AppIcon name="archive" className="text-warning text-[22px]" />
          <h2 id="detail-archive-title" className="font-title text-title-lg text-on-surface">
            Archive Incident Record
          </h2>
        </header>
        <div className="p-gutter-lg">
          <p id="detail-archive-body" className="font-body text-body-md text-on-surface-variant">
            Move <strong className="text-on-surface">{incident.id}</strong> ({incident.title}) to archive? Linked dispatches, casualties, and audit logs will be preserved.
          </p>
        </div>
        <footer className="flex items-center justify-end gap-gutter-sm p-gutter-lg border-t border-outline bg-surface-container-low">
          <button
            type="button"
            autoFocus
            disabled={actionSubmitting}
            onClick={() => setArchiveOpen(false)}
            className="px-gutter-md py-gutter-sm rounded-sm bg-surface-container-high text-on-surface border border-outline-variant disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={actionSubmitting}
            onClick={() => {
              setActionSubmitting(true);
              try {
                archiveIncident(incident.id);
                setArchiveOpen(false);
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

      {/* Restore Confirmation Modal */}
      <ModalDialog
        open={restoreOpen}
        onClose={() => {
          if (!actionSubmitting) setRestoreOpen(false);
        }}
        titleId="detail-restore-title"
        describedBy="detail-restore-body"
        variant="alert"
      >
        <header className="p-gutter-lg border-b border-outline flex items-center gap-gutter-sm">
          <AppIcon name="restore_from_trash" className="text-hospital text-[22px]" />
          <h2 id="detail-restore-title" className="font-title text-title-lg text-on-surface">
            Restore Incident Record
          </h2>
        </header>
        <div className="p-gutter-lg">
          <p id="detail-restore-body" className="font-body text-body-md text-on-surface-variant">
            Restore <strong className="text-on-surface">{incident.id}</strong> ({incident.title}) back to the active operational queue?
          </p>
        </div>
        <footer className="flex items-center justify-end gap-gutter-sm p-gutter-lg border-t border-outline bg-surface-container-low">
          <button
            type="button"
            autoFocus
            disabled={actionSubmitting}
            onClick={() => setRestoreOpen(false)}
            className="px-gutter-md py-gutter-sm rounded-sm bg-surface-container-high text-on-surface border border-outline-variant disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={actionSubmitting}
            onClick={() => {
              setActionSubmitting(true);
              try {
                restoreIncident(incident.id);
                setRestoreOpen(false);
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

      {/* Delete Confirmation Modal */}
      <ModalDialog
        open={deleteOpen}
        onClose={() => {
          if (!actionSubmitting) {
            setDeleteError(null);
            setDeleteOpen(false);
          }
        }}
        titleId="detail-delete-title"
        describedBy="detail-delete-body"
        variant="alert"
      >
        <header className="p-gutter-lg border-b border-outline flex items-center gap-gutter-sm bg-fire-container/30">
          <AppIcon name="warning" className="text-fire text-[22px]" />
          <h2 id="detail-delete-title" className="font-title text-title-lg text-fire">
            Delete Incident Record?
          </h2>
        </header>
        <div className="p-gutter-lg flex flex-col gap-2">
          <p id="detail-delete-body" className="font-body text-body-md text-on-surface-variant">
            Permanently delete <strong className="text-on-surface">{incident.id}</strong> ({incident.title})?{' '}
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
              setDeleteOpen(false);
            }}
            className="px-gutter-md py-gutter-sm rounded-sm bg-surface-container-high text-on-surface border border-outline-variant disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={actionSubmitting}
            onClick={() => {
              setActionSubmitting(true);
              try {
                const res = deleteIncident(incident.id);
                if (res.ok) {
                  setDeleteOpen(false);
                  navigate('/incidents');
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
