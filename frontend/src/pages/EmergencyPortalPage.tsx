import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import coastGuardImg from '../assets/coast-guard.webp';
import emsResponseImg from '../assets/ems-response.webp';
import policePatrolImg from '../assets/police-patrol.webp';
import roadsideRescueImg from '../assets/roadside-rescue.webp';
import { useAegis } from '../context/AegisContext';
import type { IncidentLifecycle, ServiceType, Severity } from '../types/aegis';
import { getLifecycleBadgeClass, getServiceBadgeClass, getSeverityBadgeClass } from '../utils/badges';
import { resolveTheme, subscribeThemeChanges, toggleHeaderTheme, type ResolvedTheme } from '../utils/theme';
import { AppIcon } from '../components/AppIcon';

const SERVICE_CARDS: Array<{
  service: ServiceType;
  title: string;
  subtitle: string;
  icon: string;
  etaLabel: string;
  accentBg: string;
  accentText: string;
  image: string;
  imageAlt: string;
}> = [
  {
    service: 'HOSPITAL',
    title: '24/7 Ambulance & Trauma EMS',
    subtitle: 'Rapid ALS paramedic dispatch, cardiac response, and trauma hospital transfer.',
    icon: 'ambulance',
    etaLabel: '~4 min avg',
    accentBg: 'bg-hospital-container/85 border-hospital/40',
    accentText: 'text-hospital',
    image: emsResponseImg,
    imageAlt: 'Paramedic crew preparing trauma equipment beside an ambulance',
  },
  {
    service: 'FIRE',
    title: 'Fire, Hazmat & Roadside Rescue',
    subtitle: 'Structural fire suppression, vehicle extrication, highway recovery, and hazmat.',
    icon: 'fire_truck',
    etaLabel: '~5 min avg',
    accentBg: 'bg-fire-container/85 border-fire/40',
    accentText: 'text-fire',
    image: roadsideRescueImg,
    imageAlt: 'Heavy roadside recovery and emergency rescue truck at night',
  },
  {
    service: 'POLICE',
    title: 'Tactical & Highway Security',
    subtitle: 'Emergency traffic control, perimeter security, and rapid law enforcement backup.',
    icon: 'local_police',
    etaLabel: '~4 min avg',
    accentBg: 'bg-police-container/85 border-outline-variant',
    accentText: 'text-police',
    image: policePatrolImg,
    imageAlt: 'Tactical police response SUV parked on a downtown street at night',
  },
  {
    service: 'COAST_GUARD',
    title: 'Harbor & Marine Rescue',
    subtitle: 'Offshore vessel recovery, maritime distress response, and coastal medevac.',
    icon: 'directions_boat',
    etaLabel: '~7 min avg',
    accentBg: 'bg-coastguard-container/85 border-coastguard/40',
    accentText: 'text-coastguard',
    image: coastGuardImg,
    imageAlt: 'Coast guard search and rescue patrol boat in dark harbor waters',
  },
];

const LIFECYCLE_STEPS: IncidentLifecycle[] = ['Open', 'Dispatched', 'On Scene', 'Resolved'];

const SERVICE_PRESETS: Record<ServiceType, string[]> = {
  HOSPITAL: ['Chest Pain / Cardiac', 'Road Accident Injury', 'Breathing Emergency'],
  FIRE: ['Highway Breakdown / Tow', 'Vehicle Collision & Extrication', 'Hazmat / Gas Leak'],
  POLICE: ['Highway Traffic Hazard', 'Perimeter Security Alert', 'Road Blockage'],
  COAST_GUARD: ['Engine Failure Offshore', 'Vessel Taking Water', 'Harbor Medevac'],
};

const FAQS = [
  {
    q: 'How fast does an ambulance or roadside rescue unit arrive?',
    a: 'Units are pre-positioned across Metro, East, North, Harbor, and Coastal sectors. Average urban arrival time is 3–6 minutes depending on traffic and urgency.',
  },
  {
    q: 'Can I track the assigned unit live after submitting a request?',
    a: 'Yes. Every submission generates an Incident ID (such as INC-2026-0413) that updates through Open, Dispatched, On Scene, and Resolved stages in the Live Tracker.',
  },
  {
    q: 'How does hospital ER capacity coordination work?',
    a: 'Dispatch monitors real-time bed utilization across partner trauma centers so EMS crews route directly to facilities with open capacity.',
  },
  {
    q: 'Is service available 24/7 on highways and coastal zones?',
    a: 'Yes. Ambulance/EMS, Fire & Heavy Roadside Recovery, Tactical Police, and Coast Guard divisions operate 24/7 year-round.',
  },
];

function formatUnitCount(count: number): string {
  return `${count} ${count === 1 ? 'unit' : 'units'} ready`;
}

export function EmergencyPortalPage() {
  const { incidents, units, stations, dispatches, logs, isAuthenticated, saveIncident } =
    useAegis();

  const [service, setService] = useState<ServiceType>('HOSPITAL');
  const [severity, setSeverity] = useState<Severity>('Critical');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [callerName, setCallerName] = useState('');
  const [callerPhone, setCallerPhone] = useState('');
  const [summary, setSummary] = useState('');
  const [geoStatus, setGeoStatus] = useState('');
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | undefined>(undefined);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [trackQuery, setTrackQuery] = useState(() => incidents[0]?.id ?? '');
  const [facilityFilter, setFacilityFilter] = useState<'ALL' | ServiceType>('ALL');
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => resolveTheme());

  useEffect(() => {
    return subscribeThemeChanges(() => setResolvedTheme(resolveTheme()));
  }, []);

  const formRef = useRef<HTMLFormElement>(null);
  const locationInputRef = useRef<HTMLInputElement>(null);
  const servicesRef = useRef<HTMLElement>(null);
  const trackerRef = useRef<HTMLElement>(null);
  const facilitiesRef = useRef<HTMLElement>(null);
  const faqRef = useRef<HTMLElement>(null);

  const availableByService = (svc: ServiceType) =>
    units.filter((u) => u.service === svc && u.availability === 'Available').length;

  const avgEta =
    dispatches.length > 0
      ? Math.max(3, Math.round(dispatches.reduce((s, d) => s + d.etaMinutes, 0) / dispatches.length))
      : 5;

  const hospitalStations = stations.filter((s) => s.service === 'HOSPITAL');
  const totalHospitalBeds = hospitalStations.reduce((s, h) => s + h.capacityTotal, 0);
  const freeHospitalBeds = hospitalStations.reduce(
    (s, h) => s + Math.max(0, h.capacityTotal - h.capacityUsed),
    0
  );

  const quickTrackIds = incidents.filter((i) => !i.archived).slice(0, 4);
  const trackedIncident = incidents.find(
    (i) => !i.archived && i.id.toLowerCase() === trackQuery.trim().toLowerCase()
  );
  const trackedDispatches = trackedIncident
    ? dispatches.filter((d) => d.incidentId === trackedIncident.id)
    : [];
  const trackedLogs = trackedIncident
    ? logs.filter((l) => l.incidentId === trackedIncident.id).slice(0, 3)
    : [];
  const filteredFacilities = stations.filter(
    (s) => facilityFilter === 'ALL' || s.service === facilityFilter
  );

  function handleSelectServiceCard(svc: ServiceType) {
    setService(svc);
    locationInputRef.current?.focus();
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function handleUseGps() {
    if (!navigator.geolocation) {
      setGeoStatus('Geolocation unavailable in this browser.');
      return;
    }
    setGeoStatus('Acquiring GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(4);
        const lng = pos.coords.longitude.toFixed(4);
        setGpsCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
        setLocation(`GPS ${lat}°, ${lng}°`);
        setGeoStatus('GPS coordinates applied.');
      },
      () => {
        setGeoStatus('Location permission denied — enter street or highway marker manually.');
      },
      { timeout: 6000 }
    );
  }

  function handleSubmitSos(e: React.FormEvent) {
    e.preventDefault();
    const created = saveIncident({
      title:
        title.trim() ||
        `${
          service === 'HOSPITAL'
            ? 'Medical / Ambulance'
            : service === 'FIRE'
            ? 'Fire / Roadside Rescue'
            : service === 'COAST_GUARD'
            ? 'Marine Distress'
            : 'Security'
        } SOS Request`,
      location: location.trim(),
      sectorId: service === 'COAST_GUARD' ? 'SECTOR COAST-04' : 'SECTOR METRO-01',
      service,
      severity,
      status: 'Open',
      callerName: callerName.trim(),
      callerPhone: callerPhone.trim(),
      latitude: gpsCoords?.lat,
      longitude: gpsCoords?.lng,
      summary: summary.trim(),
    });
    setSubmittedId(created.id);
    setTrackQuery(created.id);
    setTitle('');
    setLocation('');
    setSummary('');
    setGeoStatus('');
    setGpsCoords(undefined);
  }

  return (
    <div
      className="min-h-dvh bg-background text-on-background flex flex-col"
      style={{
        backgroundImage:
          'radial-gradient(circle at 18% 18%, rgba(220, 38, 38, 0.12), transparent 44%), radial-gradient(circle at 82% 75%, rgba(20, 184, 166, 0.05), transparent 45%)',
      }}
    >
      {/* 24/7 Emergency Hotline Top Bar (Full Width Adaptive Glass) */}
      <header className="sticky top-0 z-30 bg-surface-container-low/90 backdrop-blur-xl border-b border-outline">
        <div className="w-full px-4 sm:px-6 lg:px-10 py-3 flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-gradient-to-b from-[#EF4444] to-[#DC2626] text-on-primary flex items-center justify-center shadow-[0_6px_18px_-4px_rgba(220,38,38,0.55),inset_0_1px_0_rgba(255,255,255,0.22)]">
              <AppIcon name="emergency_share" className="text-[20px]" />
            </div>
            <div>
              <p className="font-title text-title-md text-on-surface leading-tight tracking-[-0.01em]">
                Aegis 24/7 Emergency Response
              </p>
              <p className="font-body text-body-sm text-hospital flex items-center gap-1.5 tabular-nums">
                <span className="w-2 h-2 rounded-full bg-hospital shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                Dispatch Online · Avg Response ~{avgEta} min
              </p>
            </div>
          </div>

          <nav
            aria-label="Portal sections"
            className="hidden lg:flex items-center gap-1 p-1 rounded-full bg-surface-container-high border border-outline"
          >
            {[
              { label: 'Services', ref: servicesRef },
              { label: 'Live Tracker', ref: trackerRef },
              { label: 'Facilities', ref: facilitiesRef },
              { label: 'FAQ', ref: faqRef },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() =>
                  item.ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                className="px-4 py-1.5 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container font-label text-label-md cursor-pointer transition-colors duration-state-change"
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => toggleHeaderTheme()}
              aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-surface-container-high text-on-surface border border-outline-variant hover:border-fire font-label text-label-sm cursor-pointer transition-colors duration-state-change"
            >
              <AppIcon name={resolvedTheme === 'dark' ? 'sun' : 'moon'} className="text-[16px]" />
              <span className="hidden sm:inline">{resolvedTheme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <a
              href="tel:+18005550119"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-b from-[#EF4444] to-[#DC2626] text-on-primary hover:brightness-110 font-label text-label-md shadow-[0_6px_18px_-4px_rgba(220,38,38,0.5),inset_0_1px_0_rgba(255,255,255,0.22)] transition-all duration-state-change"
            >
              <AppIcon name="call" className="text-[18px]" />
              <span>24/7 Hotline: 1-800-555-0119</span>
            </a>
            <Link
              to={isAuthenticated ? '/incidents' : '/login'}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-container-high text-on-surface border border-outline-variant hover:border-on-surface font-label text-label-md transition-colors duration-state-change"
            >
              <AppIcon name="shield_person" className="text-[18px]" />
              <span>{isAuthenticated ? 'Command Console' : 'Operator Sign In'}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Full-Width Content Container (No Narrow Side Margins) */}
      <main className="w-full px-4 sm:px-6 lg:px-10 py-8 flex flex-col gap-10">
        {/* Split Hero + Instant SOS Dispatch Form */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 flex flex-col gap-6">
            <div className="inline-flex items-center self-start gap-2 px-3.5 py-1.5 rounded-full bg-fire-container/50 border border-fire/30 text-on-fire-container font-label text-label-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
              <AppIcon name="bolt" className="text-[15px]" />
              RAPID AMBULANCE · ROADSIDE RESCUE · MULTI-AGENCY DISPATCH
            </div>

            <h1 className="font-display text-[36px] sm:text-[48px] leading-[1.08] tracking-[-0.025em] text-on-surface">
              Immediate 24/7 Emergency Dispatch When Every Second Counts.
            </h1>

            <p className="font-body text-body-lg text-on-surface-variant max-w-2xl leading-relaxed">
              Request an emergency ambulance, roadside &amp; fire rescue, security response, or marine unit in seconds. Every request routes straight to our live command queue with real-time tracking.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="tel:+18005550119"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-b from-[#EF4444] to-[#DC2626] text-on-primary hover:brightness-110 font-label text-label-lg shadow-[0_10px_28px_-6px_rgba(220,38,38,0.55),inset_0_1px_0_rgba(255,255,255,0.22)] transition-all duration-state-change"
              >
                <AppIcon name="emergency" className="text-[20px]" />
                Call Emergency Dispatch
              </a>
              <button
                type="button"
                onClick={() =>
                  trackerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-surface-container-high text-on-surface border border-outline-variant hover:border-on-surface font-label text-label-lg cursor-pointer transition-colors duration-state-change"
              >
                <AppIcon name="my_location" className="text-[20px]" />
                Track Active Dispatch
              </button>
            </div>

            {/* Live Fleet & ER Readiness Strip */}
            <div className="cmd-stagger grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm pt-2">
              <div className="cmd-card cmd-card-interactive border border-outline rounded p-gutter-md">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-label text-label-sm text-on-surface-variant">Units Ready Now</p>
                  <AppIcon name="local_shipping" className="text-hospital text-[17px]" />
                </div>
                <p className="font-display text-headline-lg text-hospital tabular-nums mt-1">
                  {units.filter((u) => u.availability === 'Available').length}
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">Across 4 agencies</p>
              </div>
              <div className="cmd-card cmd-card-interactive border border-outline rounded p-gutter-md">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-label text-label-sm text-on-surface-variant">Avg. Dispatch ETA</p>
                  <AppIcon name="speed" className="text-warning text-[17px]" />
                </div>
                <p className="font-display text-headline-lg text-warning tabular-nums mt-1">
                  {avgEta} min
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">Live telemetry</p>
              </div>
              <div className="cmd-card cmd-card-interactive border border-outline rounded p-gutter-md col-span-2 sm:col-span-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-label text-label-sm text-on-surface-variant">ER Bed Capacity</p>
                  <AppIcon name="local_hospital" className="text-coastguard text-[17px]" />
                </div>
                <p className="font-display text-headline-lg text-coastguard tabular-nums mt-1">
                  {freeHospitalBeds}/{totalHospitalBeds}
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">Trauma beds open</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-body-sm text-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="verified_user" className="text-hospital text-[16px]" />
                Licensed Paramedics &amp; Rescue
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="gps_fixed" className="text-coastguard text-[16px]" />
                Live GPS Unit Tracking
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="bed" className="text-warning text-[16px]" />
                Direct Hospital Bed Sync
              </span>
            </div>
          </div>

          {/* Right: Quick Emergency Dispatch Form */}
          <div className="lg:col-span-6">
            <form
              ref={formRef}
              onSubmit={handleSubmitSos}
              className="cmd-card backdrop-blur-xl border border-outline-variant rounded-lg p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-md"
            >
              <header className="flex items-start justify-between gap-2 pb-gutter-md border-b border-outline">
                <div>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Instant SOS / Dispatch Request
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                    Submits directly into the live Aegis Command queue.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-hospital-container/70 border border-hospital/40 font-label text-label-sm text-on-hospital-container shrink-0">
                  Live Queue
                </span>
              </header>

              <fieldset className="flex flex-col gap-2">
                <legend className="font-label text-label-md text-on-surface mb-1">
                  Select Emergency Service
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  {SERVICE_CARDS.map((card) => {
                    const active = service === card.service;
                    const count = availableByService(card.service);
                    return (
                      <button
                        key={card.service}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setService(card.service)}
                        className={`flex items-center gap-2.5 p-2.5 rounded-sm border text-left cursor-pointer transition-colors duration-state-change ${
                          active
                            ? 'bg-primary-container border-fire/60 text-on-primary-container'
                            : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        <AppIcon name={card.icon} className="text-[20px] shrink-0" />
                        <span className="min-w-0">
                          <span className="block font-label text-label-md truncate">
                            {card.service === 'HOSPITAL'
                              ? 'Ambulance / EMS'
                              : card.service === 'FIRE'
                              ? 'Fire & Roadside'
                              : card.service === 'POLICE'
                              ? 'Police / Security'
                              : 'Coast Guard'}
                          </span>
                          <span className="block font-body text-body-sm opacity-80 tabular-nums">
                            {formatUnitCount(count)}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Quick Presets
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SERVICE_PRESETS[service].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTitle(preset)}
                      className={`px-2.5 py-1 rounded-full font-label text-label-sm cursor-pointer transition-colors ${
                        title === preset
                          ? 'bg-primary-container text-on-primary-container border border-fire/40'
                          : 'bg-surface-container-low text-on-surface-variant border border-outline hover:text-on-surface'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                <label htmlFor="sos-title" className="sm:col-span-2 flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">
                    Emergency Type / Summary
                  </span>
                  <input
                    id="sos-title"
                    name="title"
                    required
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Highway Breakdown / Chest Pain"
                    className="w-full px-3.5 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
                  />
                </label>

                <label htmlFor="sos-severity" className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Urgency</span>
                  <select
                    id="sos-severity"
                    name="severity"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as Severity)}
                    className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
                  >
                    <option value="Critical">Critical (Immediate)</option>
                    <option value="High">High (Urgent)</option>
                    <option value="Medium">Medium (Standard)</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="sos-location" className="font-label text-label-md text-on-surface">
                    Exact Location / Street / Highway Marker
                  </label>
                  <button
                    type="button"
                    onClick={handleUseGps}
                    className="inline-flex items-center gap-1 font-label text-label-sm text-coastguard hover:underline cursor-pointer"
                  >
                    <AppIcon name="my_location" className="text-[14px]" />
                    Use My GPS
                  </button>
                </div>
                <input
                  ref={locationInputRef}
                  id="sos-location"
                  name="location"
                  required
                  autoComplete="street-address"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., I-95 Northbound Exit 14 or 420 Market St"
                  className="w-full px-3.5 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
                />
                {geoStatus && (
                  <p role="status" className="font-label tabular-nums text-mono-sm text-coastguard">
                    {geoStatus}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <label htmlFor="sos-name" className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Your Name</span>
                  <input
                    id="sos-name"
                    name="callerName"
                    required
                    autoComplete="name"
                    type="text"
                    value={callerName}
                    onChange={(e) => setCallerName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3.5 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
                  />
                </label>
                <label htmlFor="sos-phone" className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">
                    Callback Phone
                  </span>
                  <input
                    id="sos-phone"
                    name="callerPhone"
                    required
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={callerPhone}
                    onChange={(e) => setCallerPhone(e.target.value)}
                    placeholder="+1 555-0199"
                    className="w-full px-3.5 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-sm tabular-nums focus:border-fire focus:ring-1 focus:ring-fire"
                  />
                </label>
              </div>

              <label htmlFor="sos-notes" className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Situation Notes (Optional)
                </span>
                <textarea
                  id="sos-notes"
                  name="summary"
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Vehicle model, patient symptoms, hazards, gate codes..."
                  className="w-full px-3.5 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface placeholder-on-surface-variant font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
                />
              </label>

              {submittedId && (
                <div
                  role="status"
                  className="p-3.5 rounded bg-hospital-container/50 border border-hospital/40 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-title text-title-md text-on-hospital-container">
                      SOS Request Logged · {submittedId}
                    </p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Added to live Aegis Dispatch queue. Track status below.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(submittedId);
                        setCopiedId(true);
                        window.setTimeout(() => setCopiedId(false), 2000);
                      }}
                      className="px-3 py-1.5 rounded-full bg-surface-container text-on-surface border border-outline-variant font-label text-label-sm cursor-pointer"
                    >
                      {copiedId ? 'Copied' : 'Copy ID'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        trackerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                      }
                      className="px-3 py-1.5 rounded-full bg-hospital text-on-hospital font-label text-label-sm cursor-pointer"
                    >
                      Track Now
                    </button>
                  </div>
                </div>
              )}

              <div className="px-3.5 py-2 rounded-sm bg-surface-container-low border border-outline flex items-center justify-between gap-2 text-body-sm">
                <span className="text-on-surface-variant">
                  Estimated response ({SERVICE_CARDS.find((c) => c.service === service)?.etaLabel ?? '~5 min avg'})
                </span>
                <span className="font-label text-label-sm text-hospital tabular-nums">
                  {formatUnitCount(availableByService(service))}
                </span>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-full bg-gradient-to-b from-[#EF4444] to-[#DC2626] text-on-primary hover:brightness-110 font-label text-label-lg shadow-[0_10px_26px_-6px_rgba(220,38,38,0.55),inset_0_1px_0_rgba(255,255,255,0.22)] cursor-pointer transition-all duration-state-change"
              >
                Send Emergency Dispatch Request
              </button>
            </form>
          </div>
        </section>

        {/* Specialized Emergency & Recovery Units */}
        <section ref={servicesRef} className="flex flex-col gap-gutter-md">
          <header className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Specialized Emergency &amp; Recovery Units
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Select a service to pre-configure rapid dispatch intake.
              </p>
            </div>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
            {SERVICE_CARDS.map((card) => {
              const count = availableByService(card.service);
              const isSelected = service === card.service;
              return (
                <article
                  key={card.service}
                  className={`group cmd-card cmd-card-interactive overflow-hidden border rounded flex flex-col justify-between ${
                    isSelected
                      ? 'border-fire/60 ring-1 ring-fire/30'
                      : 'border-white/[0.075]'
                  }`}
                >
                  <div>
                    <div className="relative h-32 overflow-hidden bg-surface-container-lowest">
                      <img
                        src={card.image}
                        alt={card.imageAlt}
                        className="w-full h-full object-cover motion-safe:group-hover:scale-105 transition-transform duration-300"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-surface-container via-surface-container/35 to-transparent"
                      />
                      <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                        <div
                          className={`w-9 h-9 rounded-full border backdrop-blur-sm flex items-center justify-center ${card.accentBg}`}
                        >
                          <AppIcon name={card.icon} className={`text-[18px] ${card.accentText}`} />
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-surface-container/90 backdrop-blur-sm border border-outline-variant font-label text-label-sm text-on-surface tabular-nums">
                          {card.etaLabel}
                        </span>
                      </div>
                    </div>

                    <div className="px-gutter-lg pt-3 pb-gutter-md flex flex-col gap-1.5">
                      <h3 className="font-title text-title-lg text-on-surface">{card.title}</h3>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        {card.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="mx-gutter-lg py-gutter-sm border-t border-outline flex items-center justify-between">
                    <span className="font-label text-label-sm text-hospital tabular-nums">
                      {formatUnitCount(count)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectServiceCard(card.service)}
                      className={`px-3 py-1 rounded-full font-label text-label-sm cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-primary text-on-primary'
                          : 'text-on-primary-container hover:bg-surface-container-high'
                      }`}
                    >
                      {isSelected ? 'Selected ✓' : 'Request →'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* How Rapid Dispatch Works + Live Dispatch Tracker */}
        <section
          ref={trackerRef}
          className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch"
        >
          <div className="lg:col-span-5 cmd-card border border-outline rounded p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                How Rapid Dispatch Works
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant mt-1">
                Designed for high-stress emergency coordination with zero friction.
              </p>
            </div>
            <ol className="flex flex-col gap-3">
              {[
                {
                  step: '01',
                  title: 'Instant Intake & Triage',
                  desc: 'Submit your SOS request or call our 24/7 hotline with location and urgency.',
                },
                {
                  step: '02',
                  title: 'Nearest Unit Dispatched',
                  desc: 'Command matches the closest available ambulance, rescue truck, or patrol unit.',
                },
                {
                  step: '03',
                  title: 'Live Arrival & Facility Handoff',
                  desc: 'Follow real-time progress and automatic receiving hospital bed reservation.',
                },
              ].map((item) => (
                <li
                  key={item.step}
                  className="p-3.5 rounded-sm bg-surface-container-low border border-outline flex items-start gap-3"
                >
                  <span className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container font-label tabular-nums text-mono-sm flex items-center justify-center shrink-0">
                    {item.step}
                  </span>
                  <div>
                    <p className="font-title text-title-md text-on-surface">{item.title}</p>
                    <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="lg:col-span-7 cmd-card border border-outline rounded p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-gutter-md border-b border-outline">
              <div>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Live Dispatch &amp; Response Tracker
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Check real-time unit assignment and response stage by Incident ID.
                </p>
              </div>
              <div role="search" className="flex items-center gap-2">
                <label htmlFor="portal-track-id" className="visually-hidden">
                  Incident Tracking ID
                </label>
                <input
                  id="portal-track-id"
                  type="search"
                  value={trackQuery}
                  onChange={(e) => setTrackQuery(e.target.value)}
                  placeholder="INC-2026-0411"
                  className="w-44 px-3.5 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-sm focus:border-fire focus:ring-1 focus:ring-fire"
                />
              </div>
            </header>

            {quickTrackIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-label text-label-sm text-on-surface-variant mr-1">
                  Active IDs:
                </span>
                {quickTrackIds.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => setTrackQuery(inc.id)}
                    className={`px-2.5 py-1 rounded-full font-label tabular-nums text-mono-sm cursor-pointer transition-colors ${
                      trackedIncident?.id === inc.id
                        ? 'bg-primary-container text-on-primary-container border border-fire/40'
                        : 'bg-surface-container-low text-on-surface-variant border border-outline hover:text-on-surface'
                    }`}
                  >
                    {inc.id}
                  </button>
                ))}
              </div>
            )}

            {trackedIncident ? (
              <div className="flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-label tabular-nums text-mono-md text-on-surface">
                        {trackedIncident.id}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${getServiceBadgeClass(
                          trackedIncident.service
                        )}`}
                      >
                        {trackedIncident.service}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${getSeverityBadgeClass(
                          trackedIncident.severity
                        )}`}
                      >
                        {trackedIncident.severity}
                      </span>
                    </div>
                    <h3 className="font-title text-title-lg text-on-surface mt-1">
                      {trackedIncident.title}
                    </h3>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {trackedIncident.location} · Reported {trackedIncident.reportedAt}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full font-label text-label-md ${getLifecycleBadgeClass(
                      trackedIncident.status
                    )}`}
                  >
                    {trackedIncident.status}
                  </span>
                </div>

                {/* Visual 4-Step Progress Stepper */}
                {trackedIncident.status === 'On Hold' && (
                  <p className="px-3 py-2 rounded-sm bg-warning-container/60 border border-warning/40 font-body text-body-sm text-on-warning-container">
                    This incident is currently staged <strong>On Hold / Standby</strong> pending unit release confirmation.
                  </p>
                )}
                <div className="grid grid-cols-4 gap-2 pt-1">
                  {LIFECYCLE_STEPS.map((step, idx) => {
                    const currentIdx =
                      trackedIncident.status === 'On Hold'
                        ? 0
                        : LIFECYCLE_STEPS.indexOf(trackedIncident.status);
                    const done = idx <= currentIdx;
                    const isCurrent = idx === currentIdx;
                    return (
                      <div key={step} className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-5 h-5 rounded-full font-label tabular-nums text-[11px] flex items-center justify-center shrink-0 ${
                              done
                                ? 'bg-hospital text-on-hospital'
                                : 'bg-surface-container-highest text-on-surface-variant'
                            }`}
                          >
                            {done && !isCurrent ? '✓' : idx + 1}
                          </span>
                          <div
                            className={`h-1.5 flex-1 rounded-full ${
                              done ? 'bg-hospital' : 'bg-surface-container-highest'
                            }`}
                          />
                        </div>
                        <span
                          className={`font-label text-label-sm ${
                            done ? 'text-on-surface' : 'text-on-surface-variant'
                          }`}
                        >
                          {step}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-gutter-sm border-t border-outline flex flex-col gap-2">
                  <p className="font-label text-label-sm text-on-surface-variant uppercase">
                    Assigned Response Units ({trackedDispatches.length})
                  </p>
                  {trackedDispatches.length === 0 ? (
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Awaiting unit assignment from Central Dispatch...
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {trackedDispatches.map((d) => {
                        const unitInfo = units.find((u) => u.code === d.unitCode);
                        return (
                          <div
                            key={d.id}
                            className="p-3 rounded-sm bg-surface-container-low border border-outline flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-label tabular-nums text-mono-md text-on-surface">
                                {d.unitCode}
                                {unitInfo ? ` · ${unitInfo.vehicle}` : ''}
                              </p>
                              <p className="font-body text-body-sm text-on-surface-variant truncate">
                                {unitInfo ? `${unitInfo.stationName} · ` : ''}
                                {d.etaMinutes === 0 ? 'Arrived' : `ETA ${d.etaMinutes} min`}
                              </p>
                            </div>
                            <span className="px-2.5 py-0.5 rounded-full bg-hospital-container text-on-hospital-container font-label text-label-sm shrink-0">
                              {d.stage}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {trackedLogs.length > 0 && (
                  <div className="pt-gutter-sm border-t border-outline flex flex-col gap-2">
                    <p className="font-label text-label-sm text-on-surface-variant uppercase">
                      Latest Dispatch Updates
                    </p>
                    <ul className="flex flex-col gap-1.5">
                      {trackedLogs.map((log) => (
                        <li
                          key={log.id}
                          className="flex items-start justify-between gap-3 text-body-sm"
                        >
                          <span className="text-on-surface-variant">{log.message}</span>
                          <span className="font-label tabular-nums text-mono-sm text-on-surface-variant shrink-0">
                            {log.timestamp}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-gutter-xl text-center">
                <p className="font-title text-title-md text-on-surface">
                  No matching active incident found
                </p>
                <p className="font-body text-body-sm text-on-surface-variant mt-1">
                  Click one of the active IDs above or submit a new SOS request above.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 24/7 Facilities & Trauma Center Capacity */}
        <section ref={facilitiesRef} className="flex flex-col gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                24/7 Facilities &amp; Trauma Center Capacity
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Live operational bay and hospital bed availability across active command zones.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter facilities by service">
              {(['ALL', 'HOSPITAL', 'FIRE', 'POLICE', 'COAST_GUARD'] as const).map((svc) => (
                <button
                  key={svc}
                  type="button"
                  aria-pressed={facilityFilter === svc}
                  onClick={() => setFacilityFilter(svc)}
                  className={`px-3 py-1 rounded-full font-label text-label-sm cursor-pointer transition-colors ${
                    facilityFilter === svc
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface'
                  }`}
                >
                  {svc === 'ALL' ? 'All' : svc}
                </button>
              ))}
            </div>
          </header>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
            {filteredFacilities.map((s) => {
              const pct = Math.round((s.capacityUsed / s.capacityTotal) * 100);
              const facilityIcon =
                s.service === 'HOSPITAL'
                  ? 'local_hospital'
                  : s.service === 'FIRE'
                  ? 'local_fire_department'
                  : s.service === 'COAST_GUARD'
                  ? 'anchor'
                  : 'local_police';
              return (
                <article
                  key={s.id}
                  className="cmd-card cmd-card-interactive border border-outline rounded p-gutter-md flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm ${getServiceBadgeClass(
                          s.service
                        )}`}
                      >
                        <AppIcon name={facilityIcon} className="text-[13px]" />
                        {s.service}
                      </span>
                      <span
                        className={`font-label tabular-nums text-mono-sm ${
                          pct >= 85 ? 'text-fire' : pct >= 65 ? 'text-warning' : 'text-hospital'
                        }`}
                      >
                        {pct >= 85 ? 'High Load' : 'Open'} · {pct}%
                      </span>
                    </div>
                    <h3 className="font-title text-title-md text-on-surface mt-2">{s.name}</h3>
                    <p className="font-body text-body-sm text-on-surface-variant">{s.zone}</p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <div className="h-2 rounded-full bg-surface-container-lowest overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          pct >= 85 ? 'bg-fire' : pct >= 65 ? 'bg-warning' : 'bg-hospital'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-body-sm">
                      <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
                        {s.capacityUsed}/{s.capacityTotal} {s.capacityUnit}
                      </span>
                      <a
                        href={`tel:${s.contact.replace(/[^+\d]/g, '')}`}
                        className="font-label tabular-nums text-mono-sm text-on-primary-container hover:underline"
                      >
                        {s.contact}
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Emergency Dispatch FAQ */}
        <section ref={faqRef} className="flex flex-col gap-gutter-md">
          <header>
            <h2 className="font-headline text-headline-md text-on-surface">
              Emergency Dispatch FAQ
            </h2>
          </header>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {FAQS.map((item) => (
              <details
                key={item.q}
                className="cmd-card border border-outline open:border-fire/40 hover:border-outline-variant rounded p-gutter-md group transition-colors"
              >
                <summary className="font-title text-title-md text-on-surface cursor-pointer list-none flex items-center justify-between gap-3">
                  <span>{item.q}</span>
                  <AppIcon name="expand_more" className="text-[20px] text-on-surface-variant group-open:rotate-180 transition-transform" />
                </summary>
                <p className="font-body text-body-sm text-on-surface-variant mt-3 pt-3 border-t border-outline">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>

      {/* Clean Full-Width Footer */}
      <footer className="border-t border-outline bg-surface-container-low mt-auto">
        <div className="w-full px-4 sm:px-6 lg:px-10 py-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 text-body-sm text-on-surface-variant">
            <span className="font-title text-title-md text-on-surface">
              Aegis 24/7 Emergency Response
            </span>
            <a href="tel:+18005550119" className="font-label tabular-nums text-mono-sm text-fire hover:underline">
              1-800-555-0119
            </a>
            <span>Central Command · 420 Metro Plaza, Sector 01</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={isAuthenticated ? '/incidents' : '/login'}
              className="px-4 py-1.5 rounded-full bg-surface-container border border-outline-variant hover:border-fire font-label text-label-sm text-on-surface"
            >
              {isAuthenticated ? 'Open Operator Console' : 'Operator Login'}
            </Link>
            <Link
              to="/register"
              className="px-4 py-1.5 rounded-full bg-surface-container border border-outline-variant hover:border-fire font-label text-label-sm text-on-surface-variant hover:text-on-surface"
            >
              Register Operator
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
