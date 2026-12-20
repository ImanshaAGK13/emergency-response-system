import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '../../components/AppShell';
import { useAegis } from '../../context/AegisContext';
import {
  getLifecycleBadgeClass,
  getServiceBadgeClass,
  getSeverityBadgeClass,
  getStageBadgeClass,
  getTriageBadgeClass,
} from '../../utils/badges';
import { maskPatientName } from '../../utils/rbac';
import { AppIcon } from '../../components/AppIcon';

type DetailTab = 'dispatches' | 'casualties' | 'logs';

export function IncidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { incidents, dispatches, casualties, logs, currentUser, addIncidentLog } = useAegis();
  const [activeTab, setActiveTab] = useState<DetailTab>('dispatches');
  const [logNote, setLogNote] = useState('');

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
        )}

        {activeTab === 'casualties' && (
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
        )}

        {activeTab === 'logs' && (
          <div className="p-gutter-lg flex flex-col gap-gutter-lg">
            <form
              onSubmit={(e: React.FormEvent) => {
                e.preventDefault();
                const res = addIncidentLog(incident.id, logNote);
                if (res.ok) setLogNote('');
              }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm pb-gutter-md border-b border-outline"
            >
              <label htmlFor="incident-log-note" className="visually-hidden">
                Add operational timeline note
              </label>
              <input
                id="incident-log-note"
                type="text"
                required
                value={logNote}
                onChange={(e) => setLogNote(e.target.value)}
                placeholder="Log field radio update, command escalation, or situational note..."
                className="flex-1 px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-label-md cursor-pointer shrink-0"
              >
                Append Log
              </button>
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
    </AppShell>
  );
}
