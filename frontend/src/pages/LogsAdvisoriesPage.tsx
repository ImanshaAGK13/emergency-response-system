import React, { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ModalDialog } from '../../components/ModalDialog';
import { PaginationControls } from '../../components/PaginationControls';
import { useAegis } from '../../context/AegisContext';
import type {
  Advisory,
  AdvisoryCategory,
  IncidentLog,
  LogSeverityLevel,
  LogType,
  ServiceType,
  Severity,
} from '../../types/aegis';
import { getServiceBadgeClass, getSeverityBadgeClass } from '../../utils/badges';
import { AppIcon } from '../../components/AppIcon';

export function LogsAdvisoriesPage() {
  const {
    advisories,
    logs,
    incidents,
    publishAdvisory,
    updateAdvisory,
    deleteAdvisory,
    addIncidentLog,
    updateIncidentLog,
    deleteIncidentLog,
  } = useAegis();
  const [logSearch, setLogSearch] = useState('');
  const [agencyFilter, setAgencyFilter] = useState<'ALL' | ServiceType>('ALL');
  const [logTypeFilter, setLogTypeFilter] = useState<'ALL' | LogType>('ALL');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | LogSeverityLevel>('ALL');
  const [logPage, setLogPage] = useState(1);
  const [advisoryFilter, setAdvisoryFilter] = useState<'ALL' | AdvisoryCategory>('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [createMode, setCreateMode] = useState<'SAFETY_ADVISORY' | 'FIELD_NOTE'>('SAFETY_ADVISORY');
  const [editingAdv, setEditingAdv] = useState<Advisory | null>(null);
  const [editingLog, setEditingLog] = useState<IncidentLog | null>(null);
  const [noteIncidentId, setNoteIncidentId] = useState(incidents[0]?.id ?? 'GENERAL');
  const [noteSeverity, setNoteSeverity] = useState<LogSeverityLevel>('INFO');
  const [radioChannel, setRadioChannel] = useState<'ALL-CALL' | ServiceType>('ALL-CALL');
  const [radioIncidentId, setRadioIncidentId] = useState('GENERAL');
  const [radioSeverity, setRadioSeverity] = useState<LogSeverityLevel>('INFO');
  const [radioMessage, setRadioMessage] = useState('');
  const [highlightLatestLog, setHighlightLatestLog] = useState(false);
  const [advTitle, setAdvTitle] = useState('');
  const [advSector, setAdvSector] = useState('Sector Harbor-03');
  const [advService, setAdvService] = useState<ServiceType>('FIRE');
  const [advCategory, setAdvCategory] = useState<AdvisoryCategory>('Public');
  const [advSeverity, setAdvSeverity] = useState<Severity>('High');
  const [advMsg, setAdvMsg] = useState('');

  const filteredAdvisories = advisories.filter(
    (a) => advisoryFilter === 'ALL' || (a.category ?? 'Public') === advisoryFilter
  );

  const filteredLogs = logs.filter((l) => {
    const resolvedType: LogType =
      l.logType ?? (l.incidentId === 'ADVISORY' ? 'SAFETY_ADVISORY' : 'SYSTEM_AUDIT');
    const resolvedSev: LogSeverityLevel = l.severityLevel ?? 'INFO';
    if (agencyFilter !== 'ALL' && l.service !== agencyFilter) return false;
    if (logTypeFilter !== 'ALL' && resolvedType !== logTypeFilter) return false;
    if (severityFilter !== 'ALL' && resolvedSev !== severityFilter) return false;
    const q = logSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      l.message.toLowerCase().includes(q) ||
      l.incidentId.toLowerCase().includes(q) ||
      l.actor.toLowerCase().includes(q)
    );
  });

  const LOG_PAGE_SIZE = 8;
  const safeLogPage = Math.min(logPage, Math.max(1, Math.ceil(filteredLogs.length / LOG_PAGE_SIZE)));
  const paginatedLogs = filteredLogs.slice(
    (safeLogPage - 1) * LOG_PAGE_SIZE,
    safeLogPage * LOG_PAGE_SIZE
  );

  function openCreateModal(mode: 'SAFETY_ADVISORY' | 'FIELD_NOTE' = 'SAFETY_ADVISORY') {
    setEditingAdv(null);
    setEditingLog(null);
    setCreateMode(mode);
    setAdvTitle('');
    setAdvMsg('');
    setModalOpen(true);
  }

  function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (editingAdv) {
      updateAdvisory(editingAdv.id, {
        title: advTitle.trim(),
        sector: advSector.trim(),
        service: advService,
        category: advCategory,
        severity: advSeverity,
        message: advMsg.trim(),
      });
      setEditingAdv(null);
      setModalOpen(false);
      return;
    }
    if (editingLog) {
      updateIncidentLog(editingLog.id, {
        message: advMsg.trim(),
        severityLevel: noteSeverity,
        service: advService,
      });
      setEditingLog(null);
      setModalOpen(false);
      return;
    }
    if (createMode === 'FIELD_NOTE') {
      addIncidentLog(noteIncidentId, advMsg.trim(), 'FIELD_NOTE', noteSeverity, advService);
      setAdvMsg('');
      setModalOpen(false);
      return;
    }
    publishAdvisory({
      title: advTitle.trim(),
      sector: advSector.trim(),
      service: advService,
      category: advCategory,
      severity: advSeverity,
      message: advMsg.trim(),
    });
    setAdvTitle('');
    setAdvMsg('');
    setModalOpen(false);
  }

  function handleTransmitRadio(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = radioMessage.trim();
    if (!trimmed) return;
    const svc: ServiceType = radioChannel === 'ALL-CALL' ? 'POLICE' : radioChannel;
    const formattedMsg =
      radioChannel === 'ALL-CALL' ? `[ALL-CALL] ${trimmed}` : `[${radioChannel}] ${trimmed}`;
    addIncidentLog(radioIncidentId, formattedMsg, 'FIELD_NOTE', radioSeverity, svc);
    setRadioMessage('');
    setLogPage(1);
    setHighlightLatestLog(true);
    window.setTimeout(() => setHighlightLatestLog(false), 2300);
  }

  return (
    <AppShell
      title="Incident Logs & Advisories"
      quickActionLabel="Post emergency advisory"
      onQuickAction={() => setModalOpen(true)}
    >
      {/* Emergency Safety Advisories */}
      <section className="flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">
              Emergency Safety Advisories
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Active public-safety alerts broadcast across operational zones.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter advisories by category">
              {(['ALL', 'Public', 'Marine', 'Hazmat', 'Traffic'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={advisoryFilter === cat}
                  onClick={() => setAdvisoryFilter(cat)}
                  className={`px-3 py-1 rounded-full font-label text-label-sm cursor-pointer transition-colors ${
                    advisoryFilter === cat
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface'
                  }`}
                >
                  {cat === 'ALL' ? 'All Advisories' : cat}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => openCreateModal('FIELD_NOTE')}
              className="inline-flex items-center gap-gutter-sm px-gutter-md py-2 rounded-sm bg-surface-container-high border border-outline-variant hover:border-fire text-on-surface font-label text-label-md cursor-pointer"
            >
              <AppIcon name="edit_note" className="text-[18px]" />
              Add Field Note
            </button>
            <button
              type="button"
              onClick={() => openCreateModal('SAFETY_ADVISORY')}
              className="inline-flex items-center gap-gutter-sm px-gutter-md py-2 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-label-lg cursor-pointer"
            >
              <AppIcon name="campaign" className="text-[18px]" />
              Post Advisory
            </button>
          </div>
        </header>

        <div className="cmd-stagger grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
          {filteredAdvisories.map((adv) => (
            <article
              key={adv.id}
              className="bg-surface-container border border-outline rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-title text-title-lg text-on-surface">{adv.title}</h3>
                  <p className="font-label tabular-nums text-mono-sm text-on-surface-variant mt-0.5">
                    {adv.timestamp} · {adv.sector}
                  </p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${getSeverityBadgeClass(
                    adv.severity
                  )}`}
                >
                  {adv.severity}
                </span>
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">
                {adv.message}
              </p>
              <div className="pt-2 border-t border-outline flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className={`px-2 py-0.5 rounded-full font-label text-label-sm ${getServiceBadgeClass(adv.service)}`}>
                    {adv.service}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-surface-container-highest border border-outline-variant font-label text-label-sm text-on-surface-variant">
                    {adv.category ?? 'Public'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
                    {adv.id}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAdv(adv);
                      setEditingLog(null);
                      setAdvTitle(adv.title);
                      setAdvSector(adv.sector);
                      setAdvService(adv.service);
                      setAdvCategory(adv.category ?? 'Public');
                      setAdvSeverity(adv.severity);
                      setAdvMsg(adv.message);
                      setModalOpen(true);
                    }}
                    aria-label={`Edit advisory ${adv.id}`}
                    className="px-2 py-0.5 rounded-full bg-surface-container-low border border-outline-variant hover:border-on-surface text-on-surface-variant font-label text-[11px] cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteAdvisory(adv.id)}
                    aria-label={`Clear advisory ${adv.id}`}
                    className="px-2 py-0.5 rounded-full bg-surface-container-low border border-outline-variant hover:border-fire text-fire font-label text-[11px] cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Live Radio & WebSocket Directive Bar (Comms Stream) */}
      <section
        aria-label="Live Radio & WebSocket Comms Stream"
        className="cmd-card border border-outline rounded p-gutter-md flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AppIcon name="emergency_share" className="text-fire text-[18px]" />
            <h2 className="font-title text-title-md text-on-surface">
              Live Radio &amp; WebSocket Directive
            </h2>
          </div>
          <span className="font-label tabular-nums text-mono-sm text-hospital">
            MULTI-AGENCY COMMS STREAM
          </span>
        </div>
        <form onSubmit={handleTransmitRadio} className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label="Radio target channel"
              value={radioChannel}
              onChange={(e) => setRadioChannel(e.target.value as 'ALL-CALL' | ServiceType)}
              className="px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-sm focus:border-fire focus:ring-1 focus:ring-fire"
            >
              <option value="ALL-CALL">ALL-CALL Units</option>
              <option value="POLICE">POLICE Channel</option>
              <option value="FIRE">FIRE Channel</option>
              <option value="HOSPITAL">EMS / HOSPITAL</option>
              <option value="COAST_GUARD">COAST GUARD</option>
            </select>
            <select
              aria-label="Radio target incident"
              value={radioIncidentId}
              onChange={(e) => setRadioIncidentId(e.target.value)}
              className="px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-label-sm focus:border-fire focus:ring-1 focus:ring-fire"
            >
              <option value="GENERAL">GENERAL BROADCAST</option>
              {incidents
                .filter((i) => !i.archived)
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.id}
                  </option>
                ))}
            </select>
            <select
              aria-label="Radio directive severity"
              value={radioSeverity}
              onChange={(e) => setRadioSeverity(e.target.value as LogSeverityLevel)}
              className="px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-sm focus:border-fire focus:ring-1 focus:ring-fire"
            >
              <option value="INFO">INFO</option>
              <option value="WARNING">WARNING</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
          </div>
          <div className="flex flex-1 items-center gap-2">
            <label htmlFor="radio-directive-input" className="visually-hidden">
              Radio directive message
            </label>
            <input
              id="radio-directive-input"
              type="text"
              value={radioMessage}
              onChange={(e) => setRadioMessage(e.target.value)}
              placeholder="Transmit multi-agency radio/WebSocket directive..."
              className="flex-1 min-w-0 px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
            />
            <button
              type="submit"
              disabled={!radioMessage.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-fire disabled:opacity-50 font-label text-label-md cursor-pointer shrink-0 transition-colors"
            >
              <AppIcon name="send" className="text-[16px]" />
              <span>Transmit</span>
            </button>
          </div>
        </form>
      </section>

      {/* Real-Time Activity Timeline */}
      <section className="bg-surface-container border border-outline rounded flex flex-col overflow-hidden">
        <header className="p-gutter-lg border-b border-outline flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div>
            <h2 className="font-title text-title-lg text-on-surface">
              Real-Time Activity Timeline
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Chronological stream of dispatch transitions, incident reports, and advisories.
            </p>
          </div>
          <div role="search" className="flex flex-wrap items-center gap-gutter-sm">
            <select
              aria-label="Filter timeline by agency"
              value={agencyFilter}
              onChange={(e) => {
                setAgencyFilter(e.target.value as 'ALL' | ServiceType);
                setLogPage(1);
              }}
              className="px-2.5 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
            >
              <option value="ALL">All Agencies</option>
              <option value="POLICE">POLICE</option>
              <option value="FIRE">FIRE</option>
              <option value="HOSPITAL">HOSPITAL</option>
              <option value="COAST_GUARD">COAST_GUARD</option>
            </select>
            <select
              aria-label="Filter timeline by log type"
              value={logTypeFilter}
              onChange={(e) => {
                setLogTypeFilter(e.target.value as 'ALL' | LogType);
                setLogPage(1);
              }}
              className="px-2.5 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
            >
              <option value="ALL">All Log Types</option>
              <option value="SYSTEM_AUDIT">SYSTEM_AUDIT</option>
              <option value="FIELD_NOTE">FIELD_NOTE</option>
              <option value="SAFETY_ADVISORY">SAFETY_ADVISORY</option>
            </select>
            <select
              aria-label="Filter timeline by severity"
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value as 'ALL' | LogSeverityLevel);
                setLogPage(1);
              }}
              className="px-2.5 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
            >
              <option value="ALL">All Levels</option>
              <option value="INFO">INFO</option>
              <option value="WARNING">WARNING</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
            <div className="relative flex items-center">
              <label htmlFor="log-search" className="visually-hidden">
                Filter timeline logs
              </label>
              <AppIcon name="search" className="absolute left-3 text-on-surface-variant text-[18px] pointer-events-none" />
              <input
                id="log-search"
                type="search"
                value={logSearch}
                onChange={(e) => {
                  setLogSearch(e.target.value);
                  setLogPage(1);
                }}
                placeholder="Filter incident or log..."
                className="w-full sm:w-52 pl-9 pr-3 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </div>
          </div>
        </header>

        <div className="p-gutter-lg">
          <ul className="border-l border-outline ml-2 pl-5 flex flex-col gap-5">
            {paginatedLogs.map((l, idx) => {
              const resolvedType: LogType =
                l.logType ?? (l.incidentId === 'ADVISORY' ? 'SAFETY_ADVISORY' : 'SYSTEM_AUDIT');
              const isSystemLocked = resolvedType === 'SYSTEM_AUDIT';
              const isFresh = highlightLatestLog && safeLogPage === 1 && idx === 0;
              return (
              <li
                key={l.id}
                className={`relative rounded-sm ${isFresh ? 'cmd-new-highlight px-2 py-1 -mx-2' : ''}`}
              >
                <span className=" -left-[25px] top-1.5 absolute w-2.5 h-2.5 rounded-full bg-fire border-2 border-surface-container" />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
                      {l.timestamp}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full font-label text-label-sm ${getServiceBadgeClass(l.service)}`}>
                      {l.service}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-surface-container-highest border border-outline-variant font-label text-[11px] text-on-surface-variant">
                      {resolvedType}
                    </span>
                    <span className="font-label tabular-nums text-mono-sm text-on-surface">{l.incidentId}</span>
                    <span className="font-body text-body-sm text-on-surface-variant">
                      · {l.actor} ({l.role})
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isSystemLocked ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container-low border border-outline text-on-surface-variant font-label text-[11px]">
                        <AppIcon name="lock" className="text-[12px]" />
                        Locked Audit
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLog(l);
                            setEditingAdv(null);
                            setAdvMsg(l.message);
                            setNoteSeverity(l.severityLevel ?? 'INFO');
                            setAdvService(l.service);
                            setModalOpen(true);
                          }}
                          className="px-2 py-0.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface font-label text-[11px] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteIncidentLog(l.id)}
                          className="px-2 py-0.5 rounded-full bg-surface-container-low border border-outline-variant text-fire hover:border-fire font-label text-[11px] cursor-pointer"
                        >
                          Archive
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <p className="font-body text-body-md text-on-surface mt-1">{l.message}</p>
              </li>
              );
            })}
          </ul>
          {filteredLogs.length === 0 && (
            <p className="text-center font-body text-body-sm text-on-surface-variant py-6">
              No timeline logs match your filter.
            </p>
          )}
        </div>
        <PaginationControls
          page={safeLogPage}
          pageSize={LOG_PAGE_SIZE}
          totalItems={filteredLogs.length}
          itemLabel="timeline entries"
          onPageChange={setLogPage}
        />
      </section>

      <ModalDialog open={modalOpen} onClose={() => setModalOpen(false)} titleId="adv-modal-title" size="lg">
        <header className="flex items-start justify-between p-gutter-lg border-b border-outline">
          <h2 id="adv-modal-title" className="font-title text-title-lg text-on-surface">
            {editingAdv
              ? `Edit Safety Advisory · ${editingAdv.id}`
              : editingLog
              ? `Edit Field Note · ${editingLog.id}`
              : createMode === 'FIELD_NOTE'
              ? 'Log Field Operational Note'
              : 'Post Emergency Safety Advisory'}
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
        <form onSubmit={handlePublish} className="p-gutter-lg flex flex-col gap-gutter-md">
          {!editingAdv && !editingLog && (
            <div className="grid grid-cols-2 gap-2">
              {(['SAFETY_ADVISORY', 'FIELD_NOTE'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCreateMode(m)}
                  className={`py-1.5 rounded-sm border font-label text-label-sm cursor-pointer ${
                    createMode === m
                      ? 'bg-primary text-on-primary border-fire'
                      : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant'
                  }`}
                >
                  {m === 'SAFETY_ADVISORY' ? 'Safety Advisory' : 'Incident Field Note'}
                </button>
              ))}
            </div>
          )}

          {(editingLog || (!editingAdv && createMode === 'FIELD_NOTE')) ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
              {!editingLog && (
                <label htmlFor="log-inc-id" className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Incident ID</span>
                  <select
                    id="log-inc-id"
                    value={noteIncidentId}
                    onChange={(e) => setNoteIncidentId(e.target.value)}
                    className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
                  >
                    <option value="GENERAL">GENERAL</option>
                    {incidents.map((inc) => (
                      <option key={inc.id} value={inc.id}>{inc.id}</option>
                    ))}
                  </select>
                </label>
              )}
              <label htmlFor="log-agency" className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">Agency</span>
                <select
                  id="log-agency"
                  value={advService}
                  onChange={(e) => setAdvService(e.target.value as ServiceType)}
                  className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
                >
                  <option value="FIRE">FIRE</option>
                  <option value="POLICE">POLICE</option>
                  <option value="HOSPITAL">HOSPITAL</option>
                  <option value="COAST_GUARD">COAST_GUARD</option>
                </select>
              </label>
              <label htmlFor="log-sev" className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">Severity Level</span>
                <select
                  id="log-sev"
                  value={noteSeverity}
                  onChange={(e) => setNoteSeverity(e.target.value as LogSeverityLevel)}
                  className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
                >
                  <option value="INFO">INFO</option>
                  <option value="WARNING">WARNING</option>
                  <option value="CRITICAL">CRITICAL</option>
                </select>
              </label>
            </div>
          ) : (
            <>
              <label htmlFor="adv-title" className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">Advisory Title</span>
                <input
                  id="adv-title"
                  required
                  autoFocus
                  type="text"
                  value={advTitle}
                  onChange={(e) => setAdvTitle(e.target.value)}
                  placeholder="e.g., Highway Closure · I-95 Northbound"
                  className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <label htmlFor="adv-sector" className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Sector</span>
                  <input
                    id="adv-sector"
                    required
                    type="text"
                    value={advSector}
                    onChange={(e) => setAdvSector(e.target.value)}
                    className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
                  />
                </label>
                <label htmlFor="adv-cat" className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Advisory Type</span>
                  <select
                    id="adv-cat"
                    value={advCategory}
                    onChange={(e) => setAdvCategory(e.target.value as AdvisoryCategory)}
                    className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
                  >
                    <option value="Public">Public Safety</option>
                    <option value="Marine">Marine / Coastal</option>
                    <option value="Hazmat">Hazmat</option>
                    <option value="Traffic">Traffic / Highway</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <label htmlFor="adv-svc" className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Agency</span>
                  <select
                    id="adv-svc"
                    value={advService}
                    onChange={(e) => setAdvService(e.target.value as ServiceType)}
                    className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
                  >
                    <option value="FIRE">FIRE</option>
                    <option value="POLICE">POLICE</option>
                    <option value="HOSPITAL">HOSPITAL</option>
                    <option value="COAST_GUARD">COAST_GUARD</option>
                  </select>
                </label>
                <label htmlFor="adv-sev" className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Severity</span>
                  <select
                    id="adv-sev"
                    value={advSeverity}
                    onChange={(e) => setAdvSeverity(e.target.value as Severity)}
                    className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                  </select>
                </label>
              </div>
            </>
          )}
          <label htmlFor="adv-msg" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">
              {editingLog || (!editingAdv && createMode === 'FIELD_NOTE')
                ? 'Operational Note Message'
                : 'Public Safety Instructions'}
            </span>
            <textarea
              id="adv-msg"
              required
              rows={3}
              value={advMsg}
              onChange={(e) => setAdvMsg(e.target.value)}
              placeholder="Enter details..."
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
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
              {editingAdv || editingLog
                ? 'Save Changes'
                : createMode === 'FIELD_NOTE'
                ? 'Save Field Note'
                : 'Publish Advisory'}
            </button>
          </footer>
        </form>
      </ModalDialog>
    </AppShell>
  );
}
