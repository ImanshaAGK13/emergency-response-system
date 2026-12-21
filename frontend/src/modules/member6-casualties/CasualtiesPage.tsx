import React, { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ModalDialog } from '../../components/ModalDialog';
import { PaginationControls } from '../../components/PaginationControls';
import { useAegis } from '../../context/AegisContext';
import type {
  CareStage,
  Casualty,
  RescueStatus,
  TriageLevel,
} from '../../types/aegis';
import {
  CARE_STAGE_ORDER,
  getDensityCellClass,
  getTriageBadgeClass,
} from '../../utils/badges';
import {
  canDeleteCasualty,
  canViewFullPatientPii,
  maskPatientName,
} from '../../utils/rbac';
import { AppIcon } from '../../components/AppIcon';

export function CasualtiesPage() {
  const { casualties, incidents, stations, currentUser, settings, saveCasualty, deleteCasualty } = useAegis();
  const hasFullPii = canViewFullPatientPii(currentUser.role);
  const canDeleteCas = canDeleteCasualty(currentUser.role);
  const hospitalStations = stations.filter((s) => s.service === 'HOSPITAL');
  const [triageFilter, setTriageFilter] = useState<'ALL' | TriageLevel>('ALL');
  const [incidentFilter, setIncidentFilter] = useState<string>('ALL');
  const [careStageFilter, setCareStageFilter] = useState<'ALL' | CareStage>('ALL');
  const [hospitalFilter, setHospitalFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Casualty | null>(null);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [incidentId, setIncidentId] = useState(incidents[0]?.id ?? 'INC-2026-0411');
  const [triage, setTriage] = useState<TriageLevel>('Critical');
  const [patientName, setPatientName] = useState('');
  const [age, setAge] = useState(35);
  const [gender, setGender] = useState<NonNullable<Casualty['gender']>>('Unspecified');
  const [injurySummary, setInjurySummary] = useState('');
  const [hospital, setHospital] = useState('St. Jude Trauma Center');
  const [assignmentType, setAssignmentType] = useState<'Hospital' | 'Shelter'>('Hospital');
  const [careStatus, setCareStatus] = useState('ER Stabilization');
  const [careStage, setCareStage] = useState<CareStage>('ADMITTED');
  const [rescueStatus, setRescueStatus] = useState<RescueStatus>('Rescued');
  const [formError, setFormError] = useState('');

  const counts = {
    ALL: casualties.length,
    Critical: casualties.filter((c) => c.triage === 'Critical').length,
    Urgent: casualties.filter((c) => c.triage === 'Urgent').length,
    Moderate: casualties.filter((c) => c.triage === 'Moderate').length,
    Minor: casualties.filter((c) => c.triage === 'Minor').length,
    Deceased: casualties.filter((c) => c.triage === 'Deceased').length,
  };

  const distinctHospitals = Array.from(new Set(casualties.map((c) => c.hospital)));

  const filtered = casualties.filter((c) => {
    const triMatch = triageFilter === 'ALL' || c.triage === triageFilter;
    const incMatch = incidentFilter === 'ALL' || c.incidentId === incidentFilter;
    const stageMatch = careStageFilter === 'ALL' || (c.careStage ?? 'ADMITTED') === careStageFilter;
    const hospMatch = hospitalFilter === 'ALL' || c.hospital === hospitalFilter;
    const q = searchQuery.trim().toLowerCase();
    const qMatch =
      !q ||
      c.patientName.toLowerCase().includes(q) ||
      c.incidentId.toLowerCase().includes(q) ||
      c.id.toLowerCase().includes(q);
    return triMatch && incMatch && stageMatch && hospMatch && qMatch;
  });

  const PAGE_SIZE = 8;
  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function openModal(c?: Casualty) {
    setFormError('');
    if (c) {
      setEditingId(c.id);
      setIncidentId(c.incidentId);
      setTriage(c.triage);
      setPatientName(c.patientName);
      setAge(c.age);
      setGender(c.gender ?? 'Unspecified');
      setInjurySummary(c.injurySummary);
      setHospital(c.hospital);
      setAssignmentType(c.assignmentType ?? 'Hospital');
      setCareStatus(c.careStatus);
      setCareStage(c.careStage ?? 'ADMITTED');
      setRescueStatus(c.rescueStatus ?? 'Rescued');
    } else {
      setEditingId(undefined);
      setIncidentId(incidents[0]?.id ?? 'INC-2026-0411');
      setTriage('Critical');
      setPatientName('');
      setAge(35);
      setGender('Unspecified');
      setInjurySummary('');
      setHospital('St. Jude Trauma Center');
      setAssignmentType('Hospital');
      setCareStatus('ER Stabilization');
      setCareStage('ON_SCENE');
      setRescueStatus('Rescued');
    }
    setModalOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    const res = saveCasualty({
      id: editingId,
      incidentId: incidentId.trim(),
      triage,
      patientName: patientName.trim(),
      age,
      gender,
      injurySummary: injurySummary.trim() || 'Pending medical assessment',
      hospital: hospital.trim(),
      assignmentType,
      careStatus: careStatus.trim(),
      careStage,
      rescueStatus,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Failed to save casualty case.');
      return;
    }
    setModalOpen(false);
  }

  const cellPad = getDensityCellClass(settings.density);

  return (
    <AppShell
      title="Casualties & Triage Tracker"
      quickActionLabel="Log casualty case"
      onQuickAction={() => openModal()}
    >
      {!hasFullPii && (
        <section
          role="status"
          className="bg-surface-container-low border border-outline-variant rounded p-gutter-md flex items-center gap-3"
        >
          <AppIcon name="visibility_off" className="text-warning text-[20px]" />
          <p className="font-body text-body-sm text-on-surface-variant">
            Patient privacy protection active: full patient names are masked for{' '}
            <span className="font-label tabular-nums text-on-surface">{currentUser.role}</span>.
          </p>
        </section>
      )}

      {/* Triage & Care Summary Strip */}
      <section aria-label="Casualty Triage Overview" className="cmd-stagger grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-gutter-md">
        <article className="cmd-card border border-outline border-t-2 border-t-outline-variant rounded p-gutter-md">
          <p className="font-label text-label-sm text-on-surface-variant">Total Cases</p>
          <p className="font-display text-display-md text-on-surface tabular-nums mt-1">{counts.ALL}</p>
        </article>
        <article className="cmd-card border border-outline border-t-2 border-t-fire rounded p-gutter-md">
          <p className="font-label text-label-sm text-on-surface-variant">Critical</p>
          <p className="font-display text-display-md text-fire tabular-nums mt-1">{counts.Critical}</p>
        </article>
        <article className="cmd-card border border-outline border-t-2 border-t-warning rounded p-gutter-md">
          <p className="font-label text-label-sm text-on-surface-variant">Urgent / Moderate</p>
          <p className="font-display text-display-md text-warning tabular-nums mt-1">{counts.Urgent + counts.Moderate}</p>
        </article>
        <article className="cmd-card border border-outline border-t-2 border-t-hospital rounded p-gutter-md">
          <p className="font-label text-label-sm text-on-surface-variant">Minor</p>
          <p className="font-display text-display-md text-hospital tabular-nums mt-1">{counts.Minor}</p>
        </article>
        <article className="cmd-card border border-outline border-t-2 border-t-police rounded p-gutter-md">
          <p className="font-label text-label-sm text-on-surface-variant">Deceased</p>
          <p className="font-display text-display-md text-on-surface-variant tabular-nums mt-1">{counts.Deceased}</p>
        </article>
      </section>

      <section className="cmd-card border border-outline rounded flex flex-col overflow-hidden">
        <div role="search" className="p-gutter-lg border-b border-outline flex flex-col xl:flex-row xl:items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter casualties by triage level">
            {(
              [
                ['ALL', `All (${counts.ALL})`],
                ['Critical', `Critical (${counts.Critical})`],
                ['Urgent', `Urgent (${counts.Urgent})`],
                ['Moderate', `Moderate (${counts.Moderate})`],
                ['Minor', `Minor (${counts.Minor})`],
                ['Deceased', `Deceased (${counts.Deceased})`],
              ] as const
            ).map(([key, label]) => {
              const active = triageFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setTriageFilter(key);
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
              aria-label="Filter by incident ID"
              value={incidentFilter}
              onChange={(e) => {
                setIncidentFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm max-w-[155px]"
            >
              <option value="ALL">All Incidents</option>
              {incidents.map((inc) => (
                <option key={inc.id} value={inc.id}>{inc.id}</option>
              ))}
            </select>

            <select
              aria-label="Filter by care progression stage"
              value={careStageFilter}
              onChange={(e) => {
                setCareStageFilter(e.target.value as 'ALL' | CareStage);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
            >
              <option value="ALL">All Care Stages</option>
              {CARE_STAGE_ORDER.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>

            <select
              aria-label="Filter by receiving hospital"
              value={hospitalFilter}
              onChange={(e) => {
                setHospitalFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm max-w-[175px]"
            >
              <option value="ALL">All Hospitals</option>
              {distinctHospitals.map((h) => (
                <option key={h} value={h}>{h}</option>
              ))}
            </select>

            <div className="relative flex items-center">
              <label htmlFor="casualty-search" className="visually-hidden">
                Search casualties
              </label>
              <AppIcon name="search" className="absolute left-3 text-on-surface-variant text-[18px] pointer-events-none" />
              <input
                id="casualty-search"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search patient or Incident ID..."
                className="w-full sm:w-56 pl-9 pr-3 py-1.5 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </div>

            <button
              type="button"
              onClick={() => openModal()}
              className="inline-flex items-center gap-gutter-sm px-gutter-md py-1.5 rounded-sm bg-primary text-on-primary hover:bg-fire hover:text-on-fire font-label text-label-lg cursor-pointer"
            >
              <AppIcon name="personal_injury" className="text-[18px]" />
              Log Casualty
            </button>
          </div>
        </div>

        <div tabIndex={0} role="region" aria-labelledby="casualties-caption" className="table-wrapper responsive-table">
          <table className="w-full text-left">
            <caption id="casualties-caption" className="visually-hidden">
              Casualty intake and triage tracking log
            </caption>
            <thead className="bg-surface-container-low border-b border-outline">
              <tr>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Case / Incident ID
                </th>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Patient Name / Age
                </th>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Triage Level
                </th>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Receiving Facility
                </th>
                <th scope="col" className="px-gutter-md py-3 text-on-surface-variant uppercase font-label text-label-sm">
                  Care Status
                </th>
                <th scope="col" className="px-gutter-md py-3 text-right text-on-surface-variant uppercase font-label text-label-sm">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline">
              {paginated.map((c) => (
                <tr key={c.id} className="hover:bg-surface-container-high transition-colors duration-state-change">
                  <td data-label="Case / Incident" className={cellPad}>
                    <p className="font-label tabular-nums text-mono-md text-on-surface">{c.id}</p>
                    <p className="font-label tabular-nums text-mono-sm text-on-surface-variant">{c.incidentId}</p>
                  </td>
                  <td data-label="Patient" className={cellPad}>
                    <p className="font-title text-title-md text-on-surface">
                      {maskPatientName(c.patientName, currentUser.role)}
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Age {c.age} · {c.injurySummary}
                    </p>
                  </td>
                  <td data-label="Triage Level" className={cellPad}>
                    <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${getTriageBadgeClass(c.triage)}`}>
                      {c.triage}
                    </span>
                  </td>
                  <td data-label="Facility" className={`${cellPad} font-body text-body-sm text-on-surface-variant`}>
                    <p>{c.hospital}</p>
                    <p className="font-label text-label-sm text-on-surface-variant/80">
                      {c.assignmentType ?? 'Hospital'}
                    </p>
                  </td>
                  <td data-label="Care Status" className={`${cellPad} font-body text-body-sm text-on-surface`}>
                    <p>{c.careStatus}</p>
                    <div
                      className="mt-1.5 flex items-center gap-1 max-w-[160px]"
                      title={`Stage: ${c.careStage ?? 'ADMITTED'}`}
                    >
                      {CARE_STAGE_ORDER.map((stage, sIdx) => {
                        const curIdx = CARE_STAGE_ORDER.indexOf(c.careStage ?? 'ADMITTED');
                        const filled = sIdx <= curIdx;
                        return (
                          <span
                            key={stage}
                            className={`h-1.5 flex-1 rounded-full transition-colors ${
                              filled ? 'bg-hospital' : 'bg-surface-container-highest'
                            }`}
                          />
                        );
                      })}
                    </div>
                    {c.rescueStatus && (
                      <p className="font-label text-label-sm text-coastguard mt-1">
                        Rescue: {c.rescueStatus}
                      </p>
                    )}
                  </td>
                  <td data-label="Actions" className={`${cellPad} text-right`}>
                    {hasFullPii ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openModal(c)}
                          aria-label={`Edit ${c.id}`}
                          className="p-1.5 rounded-sm bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface cursor-pointer"
                        >
                          <AppIcon name="edit" className="text-[16px]" />
                        </button>
                        {canDeleteCas && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(c)}
                            aria-label={`Delete ${c.id}`}
                            className="p-1.5 rounded-sm bg-surface-container-low text-fire border border-outline-variant hover:bg-fire-container hover:text-on-fire-container cursor-pointer"
                          >
                            <AppIcon name="delete" className="text-[16px]" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
                        PHI Locked
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationControls
          page={safePage}
          pageSize={PAGE_SIZE}
          totalItems={filtered.length}
          itemLabel="casualty records"
          onPageChange={setPage}
        />
      </section>

      <ModalDialog open={modalOpen} onClose={() => setModalOpen(false)} titleId="cas-modal-title" size="lg">
        <header className="flex items-start justify-between p-gutter-lg border-b border-outline">
          <h2 id="cas-modal-title" className="font-title text-title-lg text-on-surface">
            Create / Edit Casualty Case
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
          <div className="p-2.5 rounded-sm bg-coastguard-container/40 border border-coastguard/40 font-body text-[12px] text-on-surface-variant">
            Simulation Notice: Enter fictional casualty records only. Care stage transitions cannot move backward once progressed (e.g., DISCHARGED cannot revert to ON_SCENE).
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="c-inc" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Incident ID</span>
              <input
                id="c-inc"
                required
                autoFocus
                type="text"
                value={incidentId}
                onChange={(e) => setIncidentId(e.target.value)}
                placeholder="INC-2026-0411"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-md focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
            <label htmlFor="c-triage" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Triage Level</span>
              <select
                id="c-triage"
                value={triage}
                onChange={(e) => setTriage(e.target.value as TriageLevel)}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              >
                <option value="Critical">Critical</option>
                <option value="Urgent">Urgent</option>
                <option value="Moderate">Moderate</option>
                <option value="Minor">Minor</option>
                <option value="Deceased">Deceased</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-gutter-sm">
            <label htmlFor="c-name" className="sm:col-span-2 flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Patient Name</span>
              <input
                id="c-name"
                required
                type="text"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Marcus Holloway"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
            <label htmlFor="c-age" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Age</span>
              <input
                id="c-age"
                type="number"
                min={0}
                max={120}
                value={age}
                onChange={(e) => setAge(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-md focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
            <label htmlFor="c-gender" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Gender</span>
              <select
                id="c-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as NonNullable<Casualty['gender']>)}
                className="w-full px-2 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
              >
                <option value="Unspecified">Unspecified</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </label>
          </div>

          <label htmlFor="c-injury" className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Injury Summary</span>
            <input
              id="c-injury"
              type="text"
              value={injurySummary}
              onChange={(e) => setInjurySummary(e.target.value)}
              placeholder="e.g., Thoracic Trauma"
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="c-assign-type" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Assignment Type</span>
              <select
                id="c-assign-type"
                value={assignmentType}
                onChange={(e) => setAssignmentType(e.target.value as 'Hospital' | 'Shelter')}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              >
                <option value="Hospital">Hospital / Medical</option>
                <option value="Shelter">Emergency Shelter / Safe Haven</option>
              </select>
            </label>
            <label htmlFor="c-rescue" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Rescue Status</span>
              <select
                id="c-rescue"
                value={rescueStatus}
                onChange={(e) => setRescueStatus(e.target.value as RescueStatus)}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              >
                <option value="Rescued">Rescued</option>
                <option value="In Transit">In Transit</option>
                <option value="Critical Care">Critical Care</option>
                <option value="Stable">Stable</option>
                <option value="Sheltered">Sheltered</option>
                <option value="Missing">Missing</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="c-hosp" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">
                Receiving Hospital / Shelter
              </span>
              <input
                id="c-hosp"
                required
                list="hospital-list"
                type="text"
                value={hospital}
                onChange={(e) => setHospital(e.target.value)}
                placeholder="St. Jude Trauma Center or Civic Shelter"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
              <datalist id="hospital-list">
                {hospitalStations.map((st) => (
                  <option key={st.id} value={st.name}>
                    {st.capacityUsed}/{st.capacityTotal} {st.capacityUnit}
                  </option>
                ))}
                <option value="Harbor Emergency Shelter" />
                <option value="Civic Relief Shelter" />
              </datalist>
            </label>
            <label htmlFor="c-stage" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Care Progression Stage</span>
              <select
                id="c-stage"
                value={careStage}
                onChange={(e) => setCareStage(e.target.value as CareStage)}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              >
                {CARE_STAGE_ORDER.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </label>
            <label htmlFor="c-status" className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Care Status Notes</span>
              <input
                id="c-status"
                required
                type="text"
                value={careStatus}
                onChange={(e) => setCareStatus(e.target.value)}
                placeholder="In Surgery (OR-2)"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
          </div>
          {formError && (
            <p role="alert" className="p-2.5 rounded-sm bg-fire-container border border-fire/40 font-body text-body-sm text-on-fire-container">
              {formError}
            </p>
          )}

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
              Save Casualty
            </button>
          </footer>
        </form>
      </ModalDialog>
      <ModalDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        titleId="cas-delete-title"
        describedBy="cas-delete-body"
        variant="alert"
      >
        <header className="p-gutter-lg border-b border-outline flex items-center gap-gutter-sm">
          <AppIcon name="warning" className="text-fire text-[22px]" />
          <h2 id="cas-delete-title" className="font-title text-title-lg text-on-surface">
            Remove Casualty Record?
          </h2>
        </header>
        <div id="cas-delete-body" className="p-gutter-lg">
          <p className="font-body text-body-md text-on-surface-variant">
            Permanently remove casualty record <strong className="text-on-surface">{deleteTarget?.id}</strong> ({deleteTarget ? maskPatientName(deleteTarget.patientName, currentUser.role) : ''})?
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
              if (deleteTarget) deleteCasualty(deleteTarget.id);
              setDeleteTarget(null);
            }}
            className="px-gutter-md py-gutter-sm rounded-sm bg-primary text-on-primary hover:bg-fire cursor-pointer"
          >
            Delete Record
          </button>
        </footer>
      </ModalDialog>
    </AppShell>
  );
}
