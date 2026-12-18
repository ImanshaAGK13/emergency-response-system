import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AppShell } from '../../components/AppShell';
import { AppIcon } from '../../components/AppIcon';
import { ModalDialog } from '../../components/ModalDialog';
import { PaginationControls } from '../../components/PaginationControls';
import { useAegis } from '../../context/AegisContext';
import type { DispatchRecord, DispatchStage, ServiceType } from '../../types/aegis';
import {
  computeCoordEtaMinutes,
  computeGridEtaMinutes,
  formatElapsedSince,
  getDensityCellClass,
  getServiceBadgeClass,
  getSeverityBadgeClass,
  getStageBadgeClass,
} from '../../utils/badges';

const STAGES: DispatchStage[] = [
  'Assigned',
  'Accepted',
  'En Route',
  'On Scene',
  'Completed',
];

export function DispatchConsolePage() {
  const {
    incidents,
    units,
    dispatches,
    settings,
    createDispatch,
    updateDispatch,
    advanceDispatchStage,
    cancelDispatch,
    deleteDispatch,
  } = useAegis();

  const [searchParams] = useSearchParams();
  const requestedIncidentId = searchParams.get('incidentId') ?? '';

  const openIncidents = incidents.filter((i) => !i.archived && i.status !== 'Resolved');
  const [allowMutualAid, setAllowMutualAid] = useState(false);

  const [incidentId, setIncidentId] = useState(
    () =>
      openIncidents.find((i) => i.id === requestedIncidentId)?.id ??
      openIncidents[0]?.id ??
      ''
  );
  const activeIncidentId =
    (requestedIncidentId && openIncidents.some((i) => i.id === requestedIncidentId)
      ? requestedIncidentId
      : openIncidents.some((i) => i.id === incidentId)
      ? incidentId
      : openIncidents[0]?.id) ?? '';
  const selectedIncident =
    openIncidents.find((i) => i.id === activeIncidentId) ?? openIncidents[0];
  const availableUnits = units.filter(
    (u) =>
      u.availability === 'Available' &&
      (allowMutualAid || !selectedIncident || u.service === selectedIncident.service)
  );

  const [unitCode, setUnitCode] = useState(availableUnits[0]?.code ?? '');
  const activeUnitCode = availableUnits.some((u) => u.code === unitCode)
    ? unitCode
    : (availableUnits[0]?.code ?? '');
  const selectedUnit = availableUnits.find((u) => u.code === activeUnitCode);

  const [assignedTime, setAssignedTime] = useState(() =>
    new Date().toISOString().slice(11, 19)
  );
  const [etaOverride, setEtaOverride] = useState<number | null>(null);
  const computedEta =
    selectedIncident && selectedUnit
      ? typeof selectedIncident.latitude === 'number' &&
        typeof selectedIncident.longitude === 'number' &&
        typeof selectedUnit.latitude === 'number' &&
        typeof selectedUnit.longitude === 'number'
        ? computeCoordEtaMinutes(
            selectedUnit.latitude,
            selectedUnit.longitude,
            selectedIncident.latitude,
            selectedIncident.longitude
          )
        : computeGridEtaMinutes(
            selectedUnit.mapX,
            selectedUnit.mapY,
            selectedIncident.mapX,
            selectedIncident.mapY
          )
      : 6;
  const etaMinutes = etaOverride ?? computedEta;
  const [routeMode, setRouteMode] = useState<'Land' | 'Marine' | 'Air-Med'>('Land');
  const [extraUnitCodes, setExtraUnitCodes] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [serviceFilter, setServiceFilter] = useState<'ALL' | ServiceType>('ALL');
  const [stageFilter, setStageFilter] = useState<'ALL' | DispatchStage>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'board'>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [detailTarget, setDetailTarget] = useState<DispatchRecord | null>(null);
  const [cancelTarget, setCancelTarget] = useState<DispatchRecord | null>(null);
  const [editTarget, setEditTarget] = useState<DispatchRecord | null>(null);
  const [editEta, setEditEta] = useState(5);
  const [editNotes, setEditNotes] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const notesInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  function handleDispatchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeIncidentId || !activeUnitCode) return;
    const targets = Array.from(new Set([activeUnitCode, ...extraUnitCodes])).filter((code) =>
      availableUnits.some((u) => u.code === code)
    );
    targets.forEach((code) => {
      createDispatch({
        incidentId: activeIncidentId,
        unitCode: code,
        assignedTime,
        etaMinutes,
        routeMode,
        notes: notes.trim(),
      });
    });
    setEtaOverride(null);
    setExtraUnitCodes([]);
    setNotes('');
    setAssignedTime(new Date().toISOString().slice(11, 19));
  }

  const activeMissions = dispatches.filter((d) => d.stage !== 'Completed');
  const awaitingAckCount = dispatches.filter((d) => d.stage === 'Assigned').length;
  const completedCount = dispatches.filter((d) => d.stage === 'Completed').length;
  const avgEtaMin =
    activeMissions.length > 0
      ? Math.round(
          activeMissions.reduce((s, d) => s + d.etaMinutes, 0) / activeMissions.length
        )
      : 0;

  const filtered = dispatches.filter((d) => {
    if (serviceFilter !== 'ALL' && d.service !== serviceFilter) return false;
    if (stageFilter !== 'ALL' && d.stage !== stageFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      d.id.toLowerCase().includes(q) ||
      d.unitCode.toLowerCase().includes(q) ||
      d.incidentId.toLowerCase().includes(q) ||
      d.location.toLowerCase().includes(q) ||
      d.service.toLowerCase().includes(q)
    );
  });

  const PAGE_SIZE = 8;
  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const cellPad = getDensityCellClass(settings.density);

  return (
    <AppShell
      title="Dispatch Console"
      quickActionLabel="Focus assign unit form"
      onQuickAction={() => notesInputRef.current?.focus()}
    >
      {/* Dispatch Overview Strip */}
      <section aria-label="Dispatch Overview" className="cmd-stagger grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-gutter-md">
        <article className="cmd-card border border-outline border-t-2 border-t-outline-variant rounded p-gutter-md">
          <p className="font-label text-label-sm text-on-surface-variant">Total Dispatches</p>
          <p className="font-display text-display-md text-on-surface tabular-nums mt-1">{dispatches.length}</p>
        </article>
        <article className="cmd-card border border-outline border-t-2 border-t-warning rounded p-gutter-md">
          <p className="font-label text-label-sm text-on-surface-variant">Active Missions</p>
          <p className="font-display text-display-md text-warning tabular-nums mt-1">{activeMissions.length}</p>
        </article>
        <article className="cmd-card border border-outline border-t-2 border-t-fire rounded p-gutter-md">
          <p className="font-label text-label-sm text-on-surface-variant">Awaiting Ack</p>
          <p className="font-display text-display-md text-fire tabular-nums mt-1">{awaitingAckCount}</p>
        </article>
        <article className="cmd-card border border-outline border-t-2 border-t-hospital rounded p-gutter-md">
          <p className="font-label text-label-sm text-on-surface-variant">Completed</p>
          <p className="font-display text-display-md text-hospital tabular-nums mt-1">{completedCount}</p>
        </article>
        <article className="cmd-card border border-outline border-t-2 border-t-coastguard rounded p-gutter-md">
          <p className="font-label text-label-sm text-on-surface-variant">Avg Live ETA</p>
          <p className="font-display text-display-md text-coastguard tabular-nums mt-1">{avgEtaMin}m</p>
        </article>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
        {/* Left Panel: Assign Unit Form */}
        <section className="xl:col-span-4 cmd-card border border-outline rounded p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm pb-gutter-md border-b border-outline">
            <div>
              <h2 className="font-title text-title-lg text-on-surface">Assign Unit</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Pair an open incident with a matching unit.
              </p>
            </div>
            <AppIcon name="send" className="text-fire text-[22px]" />
          </header>

          <form onSubmit={handleDispatchSubmit} className="flex flex-col gap-gutter-md">
            <label htmlFor="incident-select" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Open Incident</span>
              <select
                id="incident-select"
                required
                value={activeIncidentId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setIncidentId(nextId);
                  setEtaOverride(null);
                  setExtraUnitCodes([]);
                  const inc = openIncidents.find((i) => i.id === nextId);
                  if (inc?.service === 'COAST_GUARD') setRouteMode('Marine');
                }}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
              >
                {openIncidents.map((inc) => (
                  <option key={inc.id} value={inc.id}>
                    {inc.id} · {inc.title} ({inc.service})
                  </option>
                ))}
              </select>
              {selectedIncident && (
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-body-sm">
                  <span className={`px-2 py-0.5 rounded-full font-label text-[11px] ${getSeverityBadgeClass(selectedIncident.severity)}`}>
                    {selectedIncident.severity}
                  </span>
                  <span className="font-body text-[12px] text-on-surface-variant truncate">
                    {selectedIncident.location}
                  </span>
                </div>
              )}
            </label>

            <label htmlFor="unit-select" className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-on-surface">
                  Matching Available Unit
                </span>
                <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
                  {availableUnits.length} ready
                </span>
              </div>
              <select
                id="unit-select"
                required
                value={activeUnitCode}
                onChange={(e) => {
                  setUnitCode(e.target.value);
                  setEtaOverride(null);
                }}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
              >
                {availableUnits.length === 0 ? (
                  <option value="">
                    {allowMutualAid
                      ? 'No available units in pool'
                      : `No ${selectedIncident?.service ?? ''} units available`}
                  </option>
                ) : (
                  availableUnits.map((u) => (
                    <option key={u.code} value={u.code}>
                      {u.code} · {u.vehicle} ({u.service})
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="inline-flex items-center gap-2 font-body text-body-sm text-on-surface-variant cursor-pointer">
              <input
                type="checkbox"
                checked={allowMutualAid}
                onChange={(e) => setAllowMutualAid(e.target.checked)}
                className="rounded-sm bg-surface-container-lowest border-outline-variant text-fire focus:ring-fire"
              />
              <span>Allow cross-agency mutual aid units</span>
            </label>

            <div className="grid grid-cols-2 gap-gutter-md">
              <label htmlFor="dispatch-time" className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Dispatch Time
                </span>
                <input
                  id="dispatch-time"
                  type="text"
                  value={assignedTime}
                  onChange={(e) => setAssignedTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-md focus:border-fire focus:ring-1 focus:ring-fire"
                />
              </label>

              <label htmlFor="dispatch-eta" className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  ETA (Minutes)
                </span>
                <input
                  id="dispatch-eta"
                  type="number"
                  min={1}
                  max={120}
                  value={etaMinutes}
                  onChange={(e) => setEtaOverride(Number(e.target.value) || 1)}
                  className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-md focus:border-fire focus:ring-1 focus:ring-fire"
                />
              </label>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Route / Corridor Mode</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Land', 'Marine', 'Air-Med'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={routeMode === mode}
                    onClick={() => setRouteMode(mode)}
                    className={`py-1.5 rounded-sm font-label text-label-sm border cursor-pointer ${
                      routeMode === mode
                        ? 'bg-primary text-on-primary border-fire'
                        : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:text-on-surface'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {availableUnits.length > 1 && (
              <div className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Add Backup Units (Optional Multi-Dispatch)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {availableUnits
                    .filter((u) => u.code !== activeUnitCode)
                    .map((u) => {
                      const checked = extraUnitCodes.includes(u.code);
                      return (
                        <label
                          key={u.code}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[12px] font-label tabular-nums cursor-pointer ${
                            checked
                              ? 'bg-warning-container text-on-warning-container border-warning/40'
                              : 'bg-surface-container-low text-on-surface-variant border-outline-variant'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setExtraUnitCodes((prev) =>
                                e.target.checked
                                  ? [...prev, u.code]
                                  : prev.filter((c) => c !== u.code)
                              );
                            }}
                            className="sr-only"
                          />
                          <span>+ {u.code.replace('UNIT-', '')}</span>
                        </label>
                      );
                    })}
                </div>
              </div>
            )}

            <label htmlFor="dispatch-notes" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Tactical Notes
              </span>
              <input
                ref={notesInputRef}
                id="dispatch-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Approach from north channel, staging at Pier 2"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>

            <button
              type="submit"
              disabled={!activeUnitCode || !activeIncidentId}
              className="mt-1 w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-sm bg-primary text-on-primary hover:bg-fire hover:text-on-fire disabled:opacity-50 transition-colors duration-state-change cursor-pointer"
            >
              <AppIcon name="rocket_launch" className="text-[18px]" />
              <span className="font-label text-label-lg">
                {extraUnitCodes.length > 0
                  ? `Dispatch ${1 + extraUnitCodes.length} Units`
                  : 'Dispatch Unit'}
              </span>
            </button>
          </form>
        </section>

        {/* Right Panel: Active Dispatches Live Tracker */}
        <section className="xl:col-span-8 cmd-card border border-outline rounded flex flex-col overflow-hidden min-w-0">
          <header className="p-gutter-lg border-b border-outline flex flex-col xl:flex-row xl:items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-title text-title-lg text-on-surface">
                Active Dispatches
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Assigned → Accepted → En Route → On Scene → Completed
              </p>
            </div>
            <div role="search" className="flex flex-wrap items-center gap-gutter-sm">
              <select
                aria-label="Filter dispatches by service"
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
                aria-label="Filter dispatches by stage"
                value={stageFilter}
                onChange={(e) => {
                  setStageFilter(e.target.value as 'ALL' | DispatchStage);
                  setPage(1);
                }}
                className="px-2.5 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
              >
                <option value="ALL">All Stages</option>
                {STAGES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
              <div className="inline-flex items-center rounded-full bg-surface-container-low border border-outline-variant p-0.5" role="group" aria-label="View mode">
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
                  aria-pressed={viewMode === 'board'}
                  onClick={() => setViewMode('board')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-label text-label-sm cursor-pointer transition-colors ${
                    viewMode === 'board'
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <AppIcon name="kanban" className="text-[14px]" />
                  <span>Board</span>
                </button>
              </div>
              <div className="relative flex items-center">
                <label htmlFor="dispatch-search" className="visually-hidden">
                  Filter dispatches
                </label>
                <AppIcon name="search" className="absolute left-3 text-on-surface-variant text-[18px] pointer-events-none" />
                <input
                  id="dispatch-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Filter by unit, ID, incident..."
                  className="w-full sm:w-52 pl-9 pr-3 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
                />
              </div>
            </div>
          </header>

          {viewMode === 'board' ? (
            <div className="p-gutter-md grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-5 gap-gutter-sm overflow-x-auto">
              {STAGES.map((stageName) => {
                const colItems = filtered.filter((d) => d.stage === stageName);
                const stageIdx = STAGES.indexOf(stageName);
                const nextStage =
                  stageIdx < STAGES.length - 1 ? STAGES[stageIdx + 1] : null;
                return (
                  <div
                    key={stageName}
                    className="rounded-md bg-surface-container-low/80 border border-outline p-2.5 flex flex-col gap-2 min-h-[240px]"
                  >
                    <header className="flex items-center justify-between px-1 pb-1.5 border-b border-outline">
                      <span className={`px-2 py-0.5 rounded-full font-label text-[11px] ${getStageBadgeClass(stageName)}`}>
                        {stageName}
                      </span>
                      <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
                        {colItems.length}
                      </span>
                    </header>
                    <div className="flex flex-col gap-2">
                      {colItems.map((dsp) => (
                        <article
                          key={dsp.id}
                          className="p-2.5 rounded-sm bg-surface-container border border-outline hover:border-outline-variant flex flex-col gap-2"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-label tabular-nums text-mono-sm text-on-surface">
                              {dsp.unitCode}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded-full font-label text-[10px] ${getServiceBadgeClass(dsp.service)}`}>
                              {dsp.service}
                            </span>
                          </div>
                          <div>
                            <p className="font-label tabular-nums text-[11px] text-on-surface-variant">
                              {dsp.incidentId} · {dsp.routeMode ?? 'Land'}
                            </p>
                            <p className="font-body text-[12px] text-on-surface truncate">
                              {dsp.location}
                            </p>
                          </div>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-label tabular-nums text-warning">
                              {dsp.etaMinutes === 0 ? 'On Scene' : `ETA ${dsp.etaMinutes}m`}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setDetailTarget(dsp)}
                                aria-label={`Inspect ${dsp.id}`}
                                className="p-1 rounded-sm bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface cursor-pointer"
                              >
                                <AppIcon name="info" className="text-[13px]" />
                              </button>
                              {nextStage && (
                                <button
                                  type="button"
                                  onClick={() => advanceDispatchStage(dsp.id)}
                                  className="px-2 py-0.5 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-[11px] cursor-pointer"
                                >
                                  {nextStage}
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      ))}
                      {colItems.length === 0 && (
                        <p className="py-6 text-center font-body text-[12px] text-on-surface-variant/70">
                          No missions
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="dispatch-table-caption"
              className="table-wrapper responsive-table"
            >
            <table className="w-full text-left">
              <caption id="dispatch-table-caption" className="visually-hidden">
                Active dispatch assignments and live stage tracker
              </caption>
              <thead className="bg-surface-container-low border-b border-outline">
                <tr>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase tracking-wider font-label text-label-sm">
                    Unit
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase tracking-wider font-label text-label-sm">
                    Incident
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase tracking-wider font-label text-label-sm">
                    ETA
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase tracking-wider font-label text-label-sm">
                    Stage
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-right text-on-surface-variant uppercase tracking-wider font-label text-label-sm">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {paginated.map((dsp) => {
                  const stageIdx = STAGES.indexOf(dsp.stage);
                  const nextLabel =
                    stageIdx < STAGES.length - 1 ? STAGES[stageIdx + 1] : 'Completed';
                  const isDone = dsp.stage === 'Completed';

                  return (
                    <tr
                      key={dsp.id}
                      className="hover:bg-surface-container-high transition-colors duration-state-change"
                    >
                      <td data-label="Unit" className={cellPad}>
                        <p className="font-label tabular-nums text-mono-md text-on-surface">
                          {dsp.unitCode}
                        </p>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full font-label text-label-sm mt-1 ${getServiceBadgeClass(
                            dsp.service
                          )}`}
                        >
                          {dsp.service}
                        </span>
                      </td>
                      <td data-label="Incident" className={cellPad}>
                        <p className="font-label tabular-nums text-mono-sm text-on-surface">
                          {dsp.incidentId}
                        </p>
                        <p className="font-body text-body-sm text-on-surface-variant">
                          {dsp.location}
                        </p>
                      </td>
                      <td data-label="ETA" className={cellPad}>
                        <span
                          className={`font-label tabular-nums text-mono-md ${
                            dsp.stage === 'En Route' ? 'text-warning' : 'text-on-surface'
                          }`}
                        >
                          {dsp.etaMinutes === 0 ? 'Arrived' : `${dsp.etaMinutes} min`}
                        </span>
                      </td>
                      <td data-label="Stage" className={cellPad}>
                        <div className="flex flex-col items-start gap-1.5">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${getStageBadgeClass(
                              dsp.stage
                            )}`}
                          >
                            {dsp.stage}
                          </span>
                          <div
                            aria-hidden="true"
                            className="flex items-center gap-1 w-24"
                          >
                            {STAGES.map((st, idx) => (
                              <span
                                key={st}
                                className={`h-1 flex-1 rounded-full ${
                                  idx <= stageIdx
                                    ? dsp.stage === 'Completed'
                                      ? 'bg-hospital'
                                      : 'bg-warning'
                                    : 'bg-surface-container-highest'
                                }`}
                              />
                            ))}
                          </div>
                          {dsp.stage === 'Assigned' &&
                            formatElapsedSince(dsp.createdAtIso, nowMs) && (
                              <span className="font-label tabular-nums text-mono-sm text-warning">
                                Ack wait: {formatElapsedSince(dsp.createdAtIso, nowMs)}
                              </span>
                            )}
                        </div>
                      </td>
                      <td data-label="Actions" className={`${cellPad} text-right`}>
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isDone}
                            onClick={() => advanceDispatchStage(dsp.id)}
                            className={`px-2.5 py-1 rounded-sm font-label text-label-md transition-colors duration-state-change ${
                              isDone
                                ? 'bg-surface-container-high text-on-surface-variant opacity-60 cursor-default'
                                : 'bg-primary text-on-primary hover:bg-fire hover:text-on-fire cursor-pointer'
                            }`}
                          >
                            {nextLabel}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetailTarget(dsp)}
                            aria-label={`Inspect dispatch ${dsp.id}`}
                            className="p-1.5 rounded-sm bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface cursor-pointer"
                          >
                            <AppIcon name="info" className="text-[16px]" />
                          </button>
                          <button
                            type="button"
                            disabled={isDone}
                            onClick={() => {
                              setEditTarget(dsp);
                              setEditEta(dsp.etaMinutes);
                              setEditNotes(dsp.notes ?? '');
                            }}
                            aria-label={`Edit dispatch ${dsp.id}`}
                            className="p-1.5 rounded-sm bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface disabled:opacity-40 cursor-pointer"
                          >
                            <AppIcon name="edit" className="text-[16px]" />
                          </button>
                          {isDone ? (
                            <button
                              type="button"
                              onClick={() => deleteDispatch(dsp.id)}
                              aria-label={`Archive dispatch ${dsp.id}`}
                              className="p-1.5 rounded-sm bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-fire cursor-pointer"
                            >
                              <AppIcon name="delete" className="text-[16px]" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(dsp)}
                              aria-label={`Cancel dispatch ${dsp.id}`}
                              className="p-1.5 rounded-sm bg-surface-container-low text-fire border border-outline-variant hover:bg-fire-container hover:text-on-fire-container cursor-pointer"
                            >
                              <AppIcon name="cancel" className="text-[16px]" />
                            </button>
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

          {filtered.length === 0 && (
            <div className="p-gutter-xl text-center">
              <AppIcon name="search_off" className="text-on-surface-variant text-[32px] mb-2" />
              <p className="font-title text-title-md text-on-surface">
                No matching dispatches
              </p>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">
                Adjust your search query or assign a new response unit on the left.
              </p>
            </div>
          )}

          {viewMode === 'table' && (
            <PaginationControls
              page={safePage}
              pageSize={PAGE_SIZE}
              totalItems={filtered.length}
              itemLabel="dispatches"
              onPageChange={setPage}
            />
          )}
        </section>
      </div>

      {/* Cancel Dispatch AlertDialog */}
      <ModalDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        titleId="cancel-modal-title"
        describedBy="cancel-modal-body"
        variant="alert"
      >
        <header className="p-gutter-lg border-b border-outline flex items-center gap-gutter-sm">
          <AppIcon name="warning" className="text-fire text-[22px]" />
          <h2 id="cancel-modal-title" className="font-title text-title-lg text-on-surface">
            Cancel Active Dispatch?
          </h2>
        </header>
        <div id="cancel-modal-body" className="p-gutter-lg">
          <p className="font-body text-body-md text-on-surface-variant">
            Cancel dispatch {cancelTarget?.id} for {cancelTarget?.unitCode}? The unit will return to Available status.
          </p>
        </div>
        <footer className="flex items-center justify-end gap-gutter-sm p-gutter-lg border-t border-outline bg-surface-container-low">
          <button
            type="button"
            autoFocus
            onClick={() => setCancelTarget(null)}
            className="px-gutter-md py-gutter-sm rounded-sm bg-surface-container-high text-on-surface border border-outline-variant cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (cancelTarget) cancelDispatch(cancelTarget.id);
              setCancelTarget(null);
            }}
            className="px-gutter-md py-gutter-sm rounded-sm bg-primary text-on-primary hover:bg-fire hover:text-on-fire cursor-pointer"
          >
            Confirm Cancel
          </button>
        </footer>
      </ModalDialog>

      {/* Edit Dispatch ETA / Route Notes Modal */}
      <ModalDialog
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        titleId="edit-dispatch-title"
      >
        <header className="flex items-start justify-between p-gutter-lg border-b border-outline">
          <div>
            <h2 id="edit-dispatch-title" className="font-title text-title-lg text-on-surface">
              Update Dispatch Route · {editTarget?.unitCode}
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
              Adjust live ETA or marine/land route notes for {editTarget?.incidentId}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditTarget(null)}
            aria-label="Close dialog"
            className="p-1.5 rounded-sm text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
          >
            <AppIcon name="close" className="text-[18px]" />
          </button>
        </header>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (editTarget) {
              updateDispatch(editTarget.id, { etaMinutes: editEta, notes: editNotes });
            }
            setEditTarget(null);
          }}
          className="p-gutter-lg flex flex-col gap-gutter-md"
        >
          <label htmlFor="edit-dsp-eta" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Revised ETA (Minutes)</span>
            <input
              id="edit-dsp-eta"
              type="number"
              min={0}
              max={180}
              required
              value={editEta}
              onChange={(e) => setEditEta(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-md"
            />
          </label>
          <label htmlFor="edit-dsp-notes" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Route / Dispatch Notes</span>
            <textarea
              id="edit-dsp-notes"
              rows={3}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
            />
          </label>
          <footer className="flex items-center justify-end gap-gutter-sm pt-gutter-md border-t border-outline">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="px-gutter-md py-gutter-sm rounded-sm bg-surface-container-high text-on-surface border border-outline-variant cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-gutter-md py-gutter-sm rounded-sm bg-primary text-on-primary hover:bg-fire cursor-pointer"
            >
              Save Route Update
            </button>
          </footer>
        </form>
      </ModalDialog>

      {/* Dispatch Detail Mission Dossier Modal */}
      <ModalDialog
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        titleId="dsp-detail-title"
        size="lg"
      >
        {detailTarget && (() => {
          const liveDsp = dispatches.find((d) => d.id === detailTarget.id) ?? detailTarget;
          const inc = incidents.find((i) => i.id === liveDsp.incidentId);
          const unit = units.find((u) => u.code === liveDsp.unitCode);
          return (
            <>
              <header className="flex items-start justify-between p-gutter-lg border-b border-outline">
                <div>
                  <h2 id="dsp-detail-title" className="font-title text-title-lg text-on-surface">
                    Mission {liveDsp.id} · {liveDsp.unitCode}
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                    {liveDsp.service} · {liveDsp.routeMode ?? 'Land'} Route · Assigned {liveDsp.assignedTime}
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
                <div className="p-3 rounded-sm bg-surface-container-low border border-outline flex items-center justify-between gap-2">
                  <div>
                    <p className="font-label text-label-sm text-on-surface-variant">Target Incident</p>
                    <p className="font-title text-title-md text-on-surface mt-0.5">
                      {liveDsp.incidentId}{inc ? ` · ${inc.title}` : ''}
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant">{liveDsp.location}</p>
                  </div>
                  <Link
                    to={`/incidents/${liveDsp.incidentId}`}
                    className="px-3 py-1.5 rounded-full bg-surface-container-high border border-outline-variant hover:border-fire font-label text-label-sm text-on-surface shrink-0"
                  >
                    Open Incident
                  </Link>
                </div>

                {unit && (
                  <div className="p-3 rounded-sm bg-surface-container-low border border-outline">
                    <p className="font-label text-label-sm text-on-surface-variant">Assigned Response Unit</p>
                    <p className="font-body text-body-sm text-on-surface mt-0.5">
                      {unit.vehicle} ({unit.team}) · Station: {unit.stationName}
                    </p>
                  </div>
                )}

                <div className="p-3 rounded-sm bg-surface-container-low border border-outline">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-label text-label-sm text-on-surface-variant">Live Mission Progression</span>
                    <span className="font-label tabular-nums text-mono-sm text-on-surface">
                      ETA: {liveDsp.etaMinutes === 0 ? 'On Scene' : `${liveDsp.etaMinutes} min`}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {STAGES.map((st, idx) => {
                      const done = idx <= STAGES.indexOf(liveDsp.stage);
                      return (
                        <div key={st} className="flex flex-col items-center gap-1">
                          <span className={`h-1.5 w-full rounded-full ${done ? 'bg-hospital' : 'bg-surface-container-highest'}`} />
                          <span className={`font-label text-[10px] ${done ? 'text-on-surface' : 'text-on-surface-variant'}`}>{st}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {liveDsp.notes && (
                  <div className="p-3 rounded-sm bg-surface-container-low border border-outline">
                    <p className="font-label text-label-sm text-on-surface-variant">Route Notes</p>
                    <p className="font-body text-body-sm text-on-surface mt-0.5">{liveDsp.notes}</p>
                  </div>
                )}

                <div className="flex flex-wrap justify-end gap-gutter-sm pt-gutter-sm border-t border-outline">
                  {liveDsp.stage !== 'Completed' && (
                    <button
                      type="button"
                      onClick={() => advanceDispatchStage(liveDsp.id)}
                      className="px-gutter-md py-2 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-label-md cursor-pointer"
                    >
                      Advance to {STAGES[STAGES.indexOf(liveDsp.stage) + 1]}
                    </button>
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
