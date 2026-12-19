import { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { PaginationControls } from '../../components/PaginationControls';
import {
  CapacityRing,
  DonutBreakdownChart,
  HorizontalDistributionChart,
} from '../../components/TacticalCharts';
import { useAegis } from '../../context/AegisContext';
import type { ServiceType } from '../../types/aegis';
import { getDensityCellClass, getServiceBadgeClass, sanitizeCsvCell } from '../../utils/badges';
import { AppIcon } from '../../components/AppIcon';

type DateRangeKey = '24h' | '7d' | '30d' | 'all';

function isWithinRange(timestamp: string, createdAtIso: string | undefined, range: DateRangeKey): boolean {
  if (range === 'all') return true;
  const parsedMs = createdAtIso
    ? Date.parse(createdAtIso)
    : Date.parse(timestamp.replace(' ', 'T') + 'Z');
  if (Number.isNaN(parsedMs)) return true;
  const maxAgeHours = range === '24h' ? 24 : range === '7d' ? 24 * 7 : 24 * 30;
  return Date.now() - parsedMs <= maxAgeHours * 60 * 60 * 1000;
}

export function ReportsAuditPage() {
  const { audit, dispatches, incidents, advisories, settings, addToast } = useAegis();
  const [dateRange, setDateRange] = useState<DateRangeKey>('30d');
  const [serviceFilter, setServiceFilter] = useState<'ALL' | ServiceType>('ALL');
  const [page, setPage] = useState(1);

  const filtered = audit.filter((a) => {
    if (serviceFilter !== 'ALL' && a.service !== serviceFilter) return false;
    return isWithinRange(a.timestamp, a.createdAtIso, dateRange);
  });

  const PAGE_SIZE = 10;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const completedCount = dispatches.filter((d) => d.stage === 'Completed').length;
  const totalCount = dispatches.length;
  const completionPct =
    totalCount > 0 ? ((completedCount / totalCount) * 100).toFixed(1) : '0.0';
  const resolvedCount = incidents.filter((i) => i.status === 'Resolved').length;
  const activeIncidentCount = incidents.filter((i) => !i.archived && i.status !== 'Resolved').length;
  const avgEtaMin =
    dispatches.length > 0
      ? (dispatches.reduce((sum, d) => sum + d.etaMinutes, 0) / dispatches.length).toFixed(1)
      : '0.0';

  function handleExportCsv() {
    const header = 'ID,Timestamp (UTC),Action,Service,Actor,Role,Outcome\n';
    const rows = filtered
      .map((r) =>
        [
          sanitizeCsvCell(r.id),
          sanitizeCsvCell(r.timestamp),
          sanitizeCsvCell(r.action),
          sanitizeCsvCell(r.service),
          sanitizeCsvCell(r.actor),
          sanitizeCsvCell(r.role),
          sanitizeCsvCell(r.outcome),
        ].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aegis-audit-report-${dateRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addToast({
      title: 'Audit Report Exported',
      detail: `Exported ${filtered.length} sanitized records to CSV.`,
      tone: 'hospital',
    });
  }

  const cellPad = getDensityCellClass(settings.density);

  return (
    <AppShell title="Reports & Audit History">
      {/* Live Data-Driven KPI Cards */}
      <section className="cmd-stagger grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
        <article className="cmd-card cmd-card-interactive border border-outline border-t-2 border-t-warning rounded p-gutter-lg">
          <p className="font-title text-title-md text-on-surface-variant">Total Dispatches</p>
          <p className="font-display text-display-lg text-on-surface tabular-nums mt-2">
            {totalCount}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            Avg. dispatch ETA {avgEtaMin} min
          </p>
        </article>
        <article className="cmd-card cmd-card-interactive border border-outline border-t-2 border-t-hospital rounded p-gutter-lg flex items-center justify-between gap-2">
          <div>
            <p className="font-title text-title-md text-on-surface-variant">
              Completed Dispatches
            </p>
            <p className="font-display text-display-lg text-hospital tabular-nums mt-2">
              {completedCount}
            </p>
            <p className="font-body text-body-sm text-on-surface-variant mt-1">
              {completionPct}% completion rate
            </p>
          </div>
          <CapacityRing used={completedCount} total={Math.max(1, totalCount)} color="#10B981" size={48} />
        </article>
        <article className="cmd-card cmd-card-interactive border border-outline border-t-2 border-t-fire rounded p-gutter-lg">
          <p className="font-title text-title-md text-on-surface-variant">Resolved Incidents</p>
          <p className="font-display text-display-lg text-on-surface tabular-nums mt-2">
            {resolvedCount}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            {activeIncidentCount} active in queue
          </p>
        </article>
        <article className="cmd-card cmd-card-interactive border border-outline border-t-2 border-t-coastguard rounded p-gutter-lg">
          <p className="font-title text-title-md text-on-surface-variant">Active Advisories</p>
          <p className="font-display text-display-lg text-coastguard tabular-nums mt-2">
            {advisories.length}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            Harbor &amp; Transit alerts live
          </p>
        </article>
      </section>

      {/* Visual Operational Analytics Charts */}
      <section aria-label="Operational Analytics" className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
        <DonutBreakdownChart
          title="Incidents by Responding Agency"
          subtitle="Active & historical distribution across emergency services"
          centerValue={String(incidents.length)}
          centerLabel="Incidents"
          items={[
            { label: 'Fire & Hazmat', value: incidents.filter((i) => i.service === 'FIRE').length, color: '#EF4444' },
            { label: 'Hospital / EMS', value: incidents.filter((i) => i.service === 'HOSPITAL').length, color: '#10B981' },
            { label: 'Police', value: incidents.filter((i) => i.service === 'POLICE').length, color: '#E4E4E7' },
            { label: 'Coast Guard', value: incidents.filter((i) => i.service === 'COAST_GUARD').length, color: '#14B8A6' },
          ]}
        />
        <HorizontalDistributionChart
          title="Dispatch Mission Pipeline Breakdown"
          subtitle="Current stage distribution across active and finished dispatches"
          items={[
            { label: 'Assigned (Awaiting Ack)', value: dispatches.filter((d) => d.stage === 'Assigned').length, color: '#A1A1AA' },
            { label: 'Accepted', value: dispatches.filter((d) => d.stage === 'Accepted').length, color: '#E4E4E7' },
            { label: 'En Route', value: dispatches.filter((d) => d.stage === 'En Route').length, color: '#F59E0B' },
            { label: 'On Scene', value: dispatches.filter((d) => d.stage === 'On Scene').length, color: '#14B8A6' },
            { label: 'Completed', value: completedCount, color: '#10B981' },
          ]}
        />
      </section>

      <section className="cmd-card border border-outline rounded flex flex-col overflow-hidden">
        <header className="p-gutter-lg border-b border-outline flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div>
            <h2 className="font-title text-title-lg text-on-surface">
              Command Audit Trail ({filtered.length})
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Timestamped multi-agency actions, escalations, and role changes.
            </p>
          </div>
          <div role="search" className="flex flex-wrap items-center gap-gutter-sm">
            <label htmlFor="audit-date-range" className="visually-hidden">
              Date Range
            </label>
            <select
              id="audit-date-range"
              value={dateRange}
              onChange={(e) => {
                setDateRange(e.target.value as DateRangeKey);
                setPage(1);
              }}
              className="px-3 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
            >
              <option value="24h">Last 24 Hours</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="all">All Time</option>
            </select>

            <label htmlFor="audit-service" className="visually-hidden">
              Filter by Service
            </label>
            <select
              id="audit-service"
              value={serviceFilter}
              onChange={(e) => {
                setServiceFilter(e.target.value as 'ALL' | ServiceType);
                setPage(1);
              }}
              className="px-3 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
            >
              <option value="ALL">All Agencies</option>
              <option value="POLICE">POLICE</option>
              <option value="FIRE">FIRE</option>
              <option value="HOSPITAL">HOSPITAL</option>
              <option value="COAST_GUARD">COAST_GUARD</option>
            </select>

            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded-sm bg-surface-container-high border border-outline-variant hover:border-fire text-on-surface font-label text-label-md cursor-pointer"
            >
              <AppIcon name="fact_check" className="text-[16px]" />
              Print / PDF
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="no-print inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-label-md cursor-pointer"
            >
              <AppIcon name="download" className="text-[16px]" />
              Export CSV
            </button>
          </div>
        </header>

        <div tabIndex={0} role="region" aria-labelledby="audit-caption" className="table-wrapper responsive-table">
          <table className="w-full text-left">
            <caption id="audit-caption" className="visually-hidden">
              System command audit log
            </caption>
            <thead className="bg-surface-container-low border-b border-outline">
              <tr>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Timestamp (UTC)
                </th>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Action
                </th>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Service
                </th>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Actor / Role
                </th>
                <th scope="col" className="px-gutter-md py-3 text-right text-on-surface-variant uppercase font-label text-label-sm">
                  Outcome Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline">
              {paginated.map((entry) => (
                <tr key={entry.id} className="hover:bg-surface-container-high">
                  <td data-label="Timestamp" className={`${cellPad} font-label tabular-nums text-mono-sm text-on-surface-variant`}>
                    {entry.timestamp}
                  </td>
                  <td data-label="Action" className={`${cellPad} font-body text-body-sm text-on-surface`}>
                    {entry.action}
                  </td>
                  <td data-label="Service" className={cellPad}>
                    <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${getServiceBadgeClass(entry.service)}`}>
                      {entry.service}
                    </span>
                  </td>
                  <td data-label="Actor" className={`${cellPad} font-body text-body-sm text-on-surface-variant`}>
                    {entry.actor} · {entry.role}
                  </td>
                  <td data-label="Outcome" className={`${cellPad} text-right`}>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                        entry.outcome === 'Escalated' || entry.outcome === 'Cancelled'
                          ? 'bg-fire-container text-on-fire-container'
                          : entry.outcome === 'Completed' || entry.outcome === 'Resolved'
                          ? 'bg-hospital-container text-on-hospital-container'
                          : 'bg-police-container text-on-police-container'
                      }`}
                    >
                      {entry.outcome}
                    </span>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-gutter-lg py-gutter-xl text-center text-body-sm text-on-surface-variant">
                    No audit records found in this date range.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <PaginationControls
          page={safePage}
          pageSize={PAGE_SIZE}
          totalItems={filtered.length}
          itemLabel="audit events"
          onPageChange={setPage}
        />
      </section>
    </AppShell>
  );
}
