import React, { Suspense, useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import coastGuardImg from '../assets/coast-guard.webp';
import emsResponseImg from '../assets/ems-response.webp';
import policePatrolImg from '../assets/police-patrol.webp';
import roadsideRescueImg from '../assets/roadside-rescue.webp';
import { useAegis } from '../context/AegisContext';
import type { ServiceType } from '../types/aegis';
import {
  formatCommandClock,
  getStoredTimezone,
  resolveTheme,
  setStoredTimezone,
  subscribeThemeChanges,
  subscribeTimezoneChanges,
  toggleHeaderTheme,
  type ClockTimezone,
  type ResolvedTheme,
} from '../utils/theme';
import { AppIcon } from './AppIcon';

const DIVISION_CARDS: Array<{
  service: ServiceType;
  label: string;
  detail: string;
  dot: string;
  image: string;
  alt: string;
}> = [
  {
    service: 'HOSPITAL',
    label: 'Ambulance & EMS',
    detail: 'ALS trauma & hospital sync',
    dot: 'bg-hospital',
    image: emsResponseImg,
    alt: 'Paramedic response crew beside an emergency ambulance',
  },
  {
    service: 'FIRE',
    label: 'Fire & Rescue',
    detail: 'Suppression & hazmat extrication',
    dot: 'bg-fire',
    image: roadsideRescueImg,
    alt: 'Emergency fire and heavy rescue vehicle on duty',
  },
  {
    service: 'POLICE',
    label: 'Police Command',
    detail: 'Tactical cordon & highway patrol',
    dot: 'bg-police',
    image: policePatrolImg,
    alt: 'Police patrol response vehicle on urban street',
  },
  {
    service: 'COAST_GUARD',
    label: 'Coast Guard SAR',
    detail: 'Offshore rescue & harbor security',
    dot: 'bg-coastguard',
    image: coastGuardImg,
    alt: 'Coast guard rescue boat operating in harbor waters',
  },
];

interface AuthPortalLayoutProps {
  mode?: 'login' | 'register';
  children?: React.ReactNode;
}

export function AuthPortalLayout({ mode: forcedMode, children }: AuthPortalLayoutProps) {
  const { incidents, units, stations } = useAegis();
  const location = useLocation();
  const mode: 'login' | 'register' =
    forcedMode ?? (location.pathname.includes('register') ? 'register' : 'login');

  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => resolveTheme());
  const [clockTz, setClockTz] = useState<ClockTimezone>(() => getStoredTimezone());
  const [nowDate, setNowDate] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNowDate(new Date()), 1000);
    const unsubTheme = subscribeThemeChanges(() => setResolvedTheme(resolveTheme()));
    const unsubTz = subscribeTimezoneChanges(() => setClockTz(getStoredTimezone()));
    return () => {
      window.clearInterval(timer);
      unsubTheme();
      unsubTz();
    };
  }, []);

  const activeIncidentCount = incidents.filter((i) => !i.archived && i.status !== 'Resolved').length;
  const readyUnitsCount = units.filter((u) => u.availability === 'Available').length;
  const hospitalStations = stations.filter((s) => s.service === 'HOSPITAL');
  const openErBeds = hospitalStations.reduce(
    (sum, s) => sum + Math.max(0, s.capacityTotal - s.capacityUsed),
    0
  );

  return (
      <div
        className="min-h-dvh lg:h-dvh lg:overflow-hidden tactical-canvas text-on-background flex items-center"
        style={{
          backgroundImage:
            'radial-gradient(circle at 12% 18%, rgba(220, 38, 38, 0.12), transparent 40%), radial-gradient(circle at 88% 82%, rgba(20, 184, 166, 0.08), transparent 40%)',
        }}
      >
        {/* Full-Width 1080p-Locked Split Stage (No Top Header) */}
        <main className="w-full h-full px-4 sm:px-6 lg:px-10 xl:px-14 py-6 lg:py-8 lg:overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-10 items-center">
          {/* Left: Fixed Operational Telemetry & Agency Divisions Showcase */}
          <section className="lg:col-span-7 xl:col-span-8 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="motion-safe:animate-ping absolute inset-0 rounded-sm bg-primary opacity-25"
                  />
                  <div className="relative w-10 h-10 rounded-sm bg-gradient-to-b from-[#EF4444] to-[#DC2626] text-on-primary flex items-center justify-center shadow-[0_4px_14px_rgba(220,38,38,0.38)]">
                    <AppIcon name="emergency_share" className="text-[22px]" />
                  </div>
                </div>
                <div>
                  <p className="font-title text-title-lg text-on-surface leading-tight">
                    Aegis Command
                  </p>
                  <p className="font-label tabular-nums text-[11px] text-on-surface-variant">
                    Multi-Agency Emergency Dispatch · ESMS v2.4
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-hospital-container/70 border border-hospital/40 font-label text-label-sm text-on-hospital-container">
                  <span className="relative flex h-2 w-2">
                    <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-hospital opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-hospital" />
                  </span>
                  <span>NETWORK ONLINE</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const next: ClockTimezone = clockTz === 'UTC' ? 'LKT' : 'UTC';
                    setClockTz(next);
                    setStoredTimezone(next);
                  }}
                  aria-label={`Command clock ${formatCommandClock(nowDate, clockTz)} — click to switch timezone`}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container border border-outline hover:border-outline-variant font-label tabular-nums text-mono-sm text-on-surface-variant hover:text-on-surface cursor-pointer transition-colors"
                >
                  <AppIcon name="schedule" className="text-[14px]" />
                  <span>{formatCommandClock(nowDate, clockTz)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleHeaderTheme()}
                  aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container border border-outline hover:border-fire text-on-surface-variant hover:text-on-surface font-label text-label-sm cursor-pointer transition-colors"
                >
                  <AppIcon name={resolvedTheme === 'dark' ? 'sun' : 'moon'} className="text-[14px]" />
                  <span>{resolvedTheme === 'dark' ? 'Light' : 'Dark'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              <h1 className="font-display text-[32px] sm:text-[42px] xl:text-[50px] leading-[1.08] tracking-[-0.025em] text-on-surface">
                Unified Tactical Command Across Police, Fire, EMS &amp; Coast Guard.
              </h1>
              <p className="font-body text-body-lg text-on-surface-variant max-w-3xl leading-relaxed">
                Coordinate active emergencies, assign multi-agency fleets in real time, monitor trauma hospital bed availability, and issue live maritime and urban safety advisories.
              </p>
            </div>

            {/* 4-Column Live System Snapshot Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
              <article className="cmd-card cmd-card-interactive border border-outline border-t-2 border-t-fire rounded p-gutter-md">
                <p className="font-label text-label-sm text-on-surface-variant">Active Incidents</p>
                <p className="font-display text-headline-lg text-fire tabular-nums mt-1">
                  {activeIncidentCount}
                </p>
                <p className="font-body text-[12px] text-on-surface-variant">Live in queue</p>
              </article>
              <article className="cmd-card cmd-card-interactive border border-outline border-t-2 border-t-hospital rounded p-gutter-md">
                <p className="font-label text-label-sm text-on-surface-variant">Ready Units</p>
                <p className="font-display text-headline-lg text-hospital tabular-nums mt-1">
                  {readyUnitsCount}/{units.length}
                </p>
                <p className="font-body text-[12px] text-on-surface-variant">Available fleet</p>
              </article>
              <article className="cmd-card cmd-card-interactive border border-outline border-t-2 border-t-coastguard rounded p-gutter-md">
                <p className="font-label text-label-sm text-on-surface-variant">Stations Online</p>
                <p className="font-display text-headline-lg text-coastguard tabular-nums mt-1">
                  {stations.length}
                </p>
                <p className="font-body text-[12px] text-on-surface-variant">Operational bases</p>
              </article>
              <article className="cmd-card cmd-card-interactive border border-outline border-t-2 border-t-warning rounded p-gutter-md">
                <p className="font-label text-label-sm text-on-surface-variant">Open ER Beds</p>
                <p className="font-display text-headline-lg text-warning tabular-nums mt-1">
                  {openErBeds}
                </p>
                <p className="font-body text-[12px] text-on-surface-variant">Trauma capacity</p>
              </article>
            </div>

            {/* 4-Agency Visual Division Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
              {DIVISION_CARDS.map((div) => {
                const svcReady = units.filter(
                  (u) => u.service === div.service && u.availability === 'Available'
                ).length;
                return (
                  <article
                    key={div.service}
                    className="group cmd-card cmd-card-interactive border border-outline rounded overflow-hidden flex flex-col"
                  >
                    <div className="relative h-28 xl:h-40 overflow-hidden bg-surface-container-lowest">
                      <img
                        src={div.image}
                        alt={div.alt}
                        className="w-full h-full object-cover motion-safe:group-hover:scale-105 transition-transform duration-300"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
                      />
                      <div className="absolute bottom-2.5 left-3 right-3 flex flex-col gap-0.5">
                        <span className="inline-flex items-center gap-1.5 text-[13px] font-label text-white truncate">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${div.dot}`} />
                          <span className="truncate">{div.label}</span>
                        </span>
                        <span className="text-[11px] font-body text-zinc-300 truncate">
                          {div.detail}
                        </span>
                      </div>
                    </div>
                    <div className="px-3 py-2 flex items-center justify-between text-[11px] font-label">
                      <span className="text-on-surface-variant">Division Status</span>
                      <span className="text-hospital tabular-nums">{svcReady} ready</span>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-outline/60 text-body-sm text-on-surface-variant">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <span className="inline-flex items-center gap-1.5">
                  <AppIcon name="verified_user" className="text-hospital text-[16px]" />
                  Role-Based Access Control (RBAC)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <AppIcon name="lock" className="text-coastguard text-[16px]" />
                  JWT Session Authentication
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <AppIcon name="fact_check" className="text-warning text-[16px]" />
                  Immutable Audit Trail
                </span>
              </div>
              <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
                7-Member Integrated Dispatch Suite
              </span>
            </div>
          </section>

          {/* Right: Fixed Auth Frame — Only Inner Form Box Swaps */}
          <section className="lg:col-span-5 xl:col-span-4 w-full">
            <div className="cmd-card border border-outline-variant border-t-2 border-t-primary rounded-lg p-gutter-lg xl:p-gutter-xl flex flex-col gap-4 shadow-2xl">
              {/* Unified Auth Mode Tabs */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-sm bg-surface-container-lowest border border-outline">
                <Link
                  to="/login"
                  className={`py-1.5 rounded-sm text-center font-label text-label-md transition-colors ${
                    mode === 'login'
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Operator Sign In
                </Link>
                <Link
                  to="/register"
                  className={`py-1.5 rounded-sm text-center font-label text-label-md transition-colors ${
                    mode === 'register'
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Register Account
                </Link>
              </div>

              {children ?? (
                <Suspense
                  fallback={
                    <div className="py-12 flex items-center justify-center">
                      <span className="w-6 h-6 rounded-full border-2 border-fire border-t-transparent animate-spin" />
                    </div>
                  }
                >
                  <Outlet context={{ insideAuthLayout: true }} />
                </Suspense>
              )}
            </div>
          </section>
        </main>
      </div>
  );
}
