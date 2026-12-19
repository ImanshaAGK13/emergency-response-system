import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAegis } from '../context/AegisContext';
import { AppIcon } from './AppIcon';
import { CommandPalette } from './CommandPalette';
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

interface NavItem {
  to: string;
  label: string;
  icon: string;
}

const PRIMARY_NAV: NavItem[] = [
  { to: '/dispatch', label: 'Dispatch Console', icon: 'hub' },
  { to: '/incidents', label: 'Incidents', icon: 'emergency' },
  { to: '/units', label: 'Response Units', icon: 'local_shipping' },
  { to: '/stations', label: 'Stations', icon: 'apartment' },
  { to: '/casualties', label: 'Casualties', icon: 'medical_services' },
  { to: '/logs', label: 'Logs & Advisories', icon: 'timeline' },
  { to: '/map', label: 'Live Map', icon: 'my_location' },
  { to: '/zones', label: 'Zone & Sector', icon: 'map' },
  { to: '/reports', label: 'Reports & Audit', icon: 'fact_check' },
];

const ADMIN_NAV: NavItem[] = [
  { to: '/portal', label: '24/7 SOS Portal', icon: 'support_agent' },
  { to: '/users', label: 'Users & Auth', icon: 'manage_accounts' },
  { to: '/profile', label: 'User Profile', icon: 'account_circle' },
  { to: '/settings', label: 'Settings', icon: 'tune' },
];

interface AppShellProps {
  title: string;
  quickActionLabel?: string;
  onQuickAction?: () => void;
  children: React.ReactNode;
}

export function AppShell({
  title,
  quickActionLabel = 'Quick create incident',
  onQuickAction,
  children,
}: AppShellProps) {
  const {
    currentUser,
    incidents,
    dispatches,
    advisories,
    wsLive,
    toggleWsLive,
    sessionExpiringSoon,
    refreshSession,
    isHydratingRemote,
    syncError,
    retryRemoteSync,
    toasts,
    dismissToast,
    signOut,
  } = useAegis();
  const navigate = useNavigate();
  const location = useLocation();
  const [clockTz, setClockTz] = useState<ClockTimezone>(() => getStoredTimezone());
  const [nowDate, setNowDate] = useState(() => new Date());
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => resolveTheme());
  const [sessionBannerDismissed, setSessionBannerDismissed] = useState(false);
  const [advisoryDismissedId, setAdvisoryDismissedId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('aegis_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const topAdvisory = advisories.find((a) => a.severity === 'Critical' || a.severity === 'High');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('aegis_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowDate(new Date());
    }, 1000);
    const unsubTheme = subscribeThemeChanges(() => setResolvedTheme(resolveTheme()));
    const unsubTz = subscribeTimezoneChanges(() => setClockTz(getStoredTimezone()));
    return () => {
      window.clearInterval(timer);
      unsubTheme();
      unsubTz();
    };
  }, []);

  const formattedClock = formatCommandClock(nowDate, clockTz);
  const handleToggleClockTz = () => {
    const next: ClockTimezone = clockTz === 'UTC' ? 'LKT' : 'UTC';
    setClockTz(next);
    setStoredTimezone(next);
  };

  const activeIncidents = incidents.filter((i) => !i.archived && i.status !== 'Resolved');
  const activeDispatches = dispatches.filter((d) => d.stage !== 'Completed');
  const agencyCount = (svc: 'POLICE' | 'FIRE' | 'HOSPITAL' | 'COAST_GUARD') =>
    activeIncidents.filter((i) => i.service === svc).length;

  const drawerRef = useRef<HTMLDialogElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    document.title = `${title} — Aegis Command`;
  }, [title]);

  const closeDrawer = useCallback(() => {
    const scroller = scrollerRef.current;
    const dialog = drawerRef.current;
    if (!scroller || !dialog || !dialog.open) return;
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
  }, []);

  const openDrawer = useCallback(async () => {
    const dialog = drawerRef.current;
    const scroller = scrollerRef.current;
    if (!dialog || !scroller) return;
    dialog.showModal();
    if (typeof CSS !== 'undefined' && !CSS.supports('scroll-initial-target', 'nearest')) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' as ScrollBehavior });
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );
    }
    scroller.scrollTo({ left: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const dialog = drawerRef.current;
    const scroller = scrollerRef.current;
    const sheet = sheetRef.current;
    if (!dialog || !scroller || !sheet || typeof IntersectionObserver === 'undefined') return;

    const visibleThreshold = 1 / Math.max(window.innerWidth, 320);
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (!entry) return;
        if (entry.intersectionRatio < visibleThreshold && dialog.open) {
          dialog.close();
          setDrawerOpen(false);
        }
        if (entry.intersectionRatio >= 0.99) {
          setDrawerOpen(true);
        }
      },
      { root: dialog, threshold: [visibleThreshold, 0.99] }
    );
    observer.observe(sheet);

    let cleanupScroll: (() => void) | undefined;
    if (typeof CSS !== 'undefined' && !CSS.supports('animation-timeline: scroll()')) {
      const onScroll = () => {
        const width = sheet.offsetWidth || 1;
        const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / width));
        dialog.style.setProperty('--drawer-backdrop', String(ratio));
      };
      scroller.addEventListener('scroll', onScroll, { passive: true });
      cleanupScroll = () => scroller.removeEventListener('scroll', onScroll);
    }

    const onCancel = (e: Event) => {
      if (e.cancelable) {
        e.preventDefault();
        closeDrawer();
      }
    };
    dialog.addEventListener('cancel', onCancel);

    return () => {
      observer.disconnect();
      cleanupScroll?.();
      dialog.removeEventListener('cancel', onCancel);
    };
  }, [closeDrawer]);

  // Close drawer on route navigation
  useEffect(() => {
    closeDrawer();
  }, [location.pathname, closeDrawer]);

  const handleQuickCreate = () => {
    if (onQuickAction) {
      onQuickAction();
    } else {
      navigate('/incidents?new=1');
    }
  };

  const renderNavItem = (item: NavItem, compact = false, onItemClick?: () => void) => {
    const badgeCount =
      item.to === '/incidents'
        ? activeIncidents.length
        : item.to === '/dispatch'
        ? activeDispatches.length
        : null;

    return (
      <NavLink
        key={item.to}
        to={item.to}
        onClick={onItemClick}
        title={compact ? item.label : undefined}
        className={({ isActive }) =>
          `relative flex items-center ${compact ? 'justify-center px-2' : 'justify-between px-3'} gap-2 py-2 rounded-sm transition-all duration-state-change min-h-[36px] ${
            isActive
              ? 'bg-primary-container text-on-primary-container border border-fire/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
              : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface motion-safe:hover:translate-x-0.5 border border-transparent'
          }`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r bg-fire shadow-[0_0_8px_rgba(239,68,68,0.75)]"
              />
            )}
            <span className="flex items-center gap-3 min-w-0">
              <AppIcon name={item.icon} className="text-[18px]" />
              {!compact && <span className="font-label text-label-lg truncate">{item.label}</span>}
            </span>
            {!compact && badgeCount !== null && (
              <span className="px-2 py-0.5 rounded-full bg-surface-container-highest font-label tabular-nums text-[11px] text-on-surface shrink-0">
                {badgeCount}
              </span>
            )}
          </>
        )}
      </NavLink>
    );
  };

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden flex bg-background text-on-background">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      {/* Persistent Viewport-Fixed Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col shrink-0 lg:h-dvh bg-surface-container-low border-r border-outline transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className={`h-14 px-gutter-md flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between'} gap-2 border-b border-outline shrink-0`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-sm bg-gradient-to-b from-[#EF4444] to-[#DC2626] text-on-primary flex items-center justify-center shrink-0 shadow-[0_4px_14px_rgba(220,38,38,0.35)]">
              <AppIcon name="emergency_share" className="text-[20px]" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="font-title text-title-md text-on-surface leading-tight truncate">
                  Aegis Command
                </p>
                <p className="font-label tabular-nums text-mono-sm text-on-surface-variant">
                  ESMS Sim v2.4
                </p>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-1.5 rounded-sm text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
            >
              <AppIcon name="panel_left_close" className="text-[16px]" />
            </button>
          )}
        </div>

        <nav className="flex-1 p-3 flex flex-col gap-0.5 overflow-y-auto" aria-label="System Modules">
          {PRIMARY_NAV.map((item) => renderNavItem(item, sidebarCollapsed))}
          <div className="pt-2 mt-2 border-t border-outline flex flex-col gap-0.5">
            {ADMIN_NAV.map((item) => renderNavItem(item, sidebarCollapsed))}
          </div>
        </nav>

        <div className="p-3 border-t border-outline flex flex-col gap-2 shrink-0">
          {sidebarCollapsed ? (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="w-full py-2 rounded-sm bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface flex items-center justify-center cursor-pointer"
            >
              <AppIcon name="panel_left_open" className="text-[18px]" />
            </button>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <p className="font-label text-label-sm text-on-surface-variant uppercase tracking-wider">
                  Active Incidents
                </p>
                <span className="font-label tabular-nums text-mono-sm text-fire">
                  {activeIncidents.length} live
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <span className="inline-flex items-center justify-between gap-1.5 px-2 py-1 rounded-sm bg-surface-container text-body-sm text-on-surface-variant border border-outline">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-police" />
                    Police
                  </span>
                  <span className="font-label tabular-nums text-mono-sm text-on-surface">
                    {agencyCount('POLICE')}
                  </span>
                </span>
                <span className="inline-flex items-center justify-between gap-1.5 px-2 py-1 rounded-sm bg-surface-container text-body-sm text-on-surface-variant border border-outline">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-fire" />
                    Fire
                  </span>
                  <span className="font-label tabular-nums text-mono-sm text-on-surface">
                    {agencyCount('FIRE')}
                  </span>
                </span>
                <span className="inline-flex items-center justify-between gap-1.5 px-2 py-1 rounded-sm bg-surface-container text-body-sm text-on-surface-variant border border-outline">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-hospital" />
                    EMS
                  </span>
                  <span className="font-label tabular-nums text-mono-sm text-on-surface">
                    {agencyCount('HOSPITAL')}
                  </span>
                </span>
                <span className="inline-flex items-center justify-between gap-1.5 px-2 py-1 rounded-sm bg-surface-container text-body-sm text-on-surface-variant border border-outline">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-coastguard" />
                    Coast
                  </span>
                  <span className="font-label tabular-nums text-mono-sm text-on-surface">
                    {agencyCount('COAST_GUARD')}
                  </span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  signOut();
                  navigate('/login');
                }}
                className="mt-2 inline-flex items-center gap-2 text-body-sm text-on-surface-variant hover:text-fire py-1 cursor-pointer text-left"
              >
                <AppIcon name="logout" className="text-[16px]" />
                Sign Out / Switch Operator
              </button>
            </>
          )}
        </div>
      </aside>

      {/* Main Column (Scrolls independently while sidebar & topbar remain fixed) */}
      <div className="flex-1 min-w-0 flex flex-col min-h-dvh lg:h-dvh lg:overflow-y-auto">
        <header className="h-14 sm:h-16 px-gutter-md sm:px-gutter-lg bg-surface-container-low/90 backdrop-blur-xl border-b border-outline flex items-center justify-between gap-gutter-md sticky top-0 z-20 shrink-0">
          <div className="flex items-center gap-gutter-md min-w-0">
            <button
              type="button"
              onClick={openDrawer}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              aria-controls="mobile-nav-drawer"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-sm bg-surface-container-high text-on-surface border border-outline-variant cursor-pointer"
            >
              <AppIcon name="menu" className="text-[20px]" />
            </button>
            <h1
              id="main-content"
              tabIndex={-1}
              className="font-headline text-headline-md text-on-surface truncate outline-none"
            >
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-gutter-sm sm:gap-gutter-md">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Quick search command palette (Ctrl+K)"
              className="inline-flex items-center justify-center md:justify-start gap-2 w-9 h-9 md:w-auto md:h-auto md:px-3 md:py-1.5 rounded-full bg-surface-container border border-outline hover:border-outline-variant text-on-surface-variant hover:text-on-surface cursor-pointer transition-colors"
            >
              <AppIcon name="search" className="text-[15px]" />
              <span className="hidden md:inline font-label text-label-sm">Quick Jump</span>
              <kbd className="hidden md:inline px-1.5 py-0.5 rounded bg-surface-container-highest font-label tabular-nums text-[10px] text-on-surface-variant">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={handleToggleClockTz}
              title={
                clockTz === 'UTC'
                  ? 'UTC command time — click to switch to LKT (GMT+5:30)'
                  : 'Sri Lanka Standard Time (GMT+5:30) — click to switch to UTC'
              }
              aria-label={`Command clock ${formattedClock} — click to switch timezone`}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container border border-outline hover:border-outline-variant font-label tabular-nums text-mono-sm text-on-surface-variant hover:text-on-surface cursor-pointer transition-colors"
            >
              <AppIcon name="schedule" className="text-[15px] text-on-surface-variant" />
              <span>{formattedClock}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleHeaderTheme()}
              aria-label={
                resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
              }
              title={resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container border border-outline hover:border-fire text-on-surface-variant hover:text-on-surface cursor-pointer transition-colors"
            >
              <AppIcon name={resolvedTheme === 'dark' ? 'sun' : 'moon'} className="text-[16px]" />
              <span className="hidden sm:inline font-label text-label-sm">
                {resolvedTheme === 'dark' ? 'Light' : 'Dark'}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleWsLive}
              role="status"
              aria-label={wsLive ? 'WS Live — click to simulate disconnect' : 'WS Offline — click to reconnect'}
              className={`hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full border cursor-pointer transition-colors duration-state-change ${
                wsLive
                  ? 'bg-hospital-container text-on-hospital-container border-hospital/40'
                  : 'bg-fire-container text-on-fire-container border-fire/40'
              }`}
            >
              <span className="relative flex h-2 w-2">
                {wsLive && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-hospital opacity-75" />
                )}
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    wsLive ? 'bg-hospital' : 'bg-fire'
                  }`}
                />
              </span>
              <span className="font-label text-label-sm">
                {wsLive ? 'WS Live' : 'WS Offline'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleQuickCreate}
              aria-label={quickActionLabel}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-primary text-on-primary hover:bg-fire hover:text-on-fire transition-colors duration-state-change cursor-pointer shadow-md shadow-primary/25"
            >
              <AppIcon name="add" className="text-[20px]" />
            </button>

            <Link
              to="/profile"
              className="flex items-center gap-2.5 pl-gutter-sm sm:pl-gutter-md border-l border-outline hover:opacity-90"
            >
              <div className="text-right hidden sm:block">
                <p className="font-title text-title-md text-on-surface leading-tight">
                  {currentUser.name}
                </p>
              </div>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-surface-container-highest text-on-surface border border-outline-variant font-label text-label-sm">
                {currentUser.role}
              </span>
            </Link>
          </div>
        </header>

        {!wsLive && (
          <div
            role="alert"
            className="px-gutter-lg py-2.5 bg-fire-container border-b border-fire/40 flex flex-wrap items-center justify-between gap-gutter-md"
          >
            <div className="flex items-center gap-2 text-on-fire-container">
              <AppIcon name="wifi_off" className="text-[18px]" />
              <span className="font-body text-body-sm">
                WebSocket connection lost — live telemetry paused. Attempting automatic reconnect...
              </span>
            </div>
            <button
              type="button"
              onClick={toggleWsLive}
              className="px-3 py-1 rounded-sm bg-primary text-on-primary font-label text-label-sm cursor-pointer"
            >
              Reconnect
            </button>
          </div>
        )}

        {sessionExpiringSoon && !sessionBannerDismissed && (
          <div
            role="status"
            className="px-gutter-lg py-2 bg-dispatch-container border-b border-dispatch/40 flex flex-wrap items-center justify-between gap-gutter-md"
          >
            <div className="flex items-center gap-2 text-on-dispatch-container">
              <AppIcon name="timer" className="text-[18px]" />
              <span className="font-body text-body-sm">
                Operator session token expires soon. Renew to maintain uninterrupted dispatch command.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={refreshSession}
                className="px-3 py-1 rounded-sm bg-dispatch text-on-dispatch font-label text-label-sm cursor-pointer"
              >
                Renew Session
              </button>
              <button
                type="button"
                aria-label="Dismiss session warning"
                onClick={() => setSessionBannerDismissed(true)}
                className="px-2 py-1 rounded-sm border border-dispatch/40 text-on-dispatch-container font-label text-label-sm cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {isHydratingRemote && (
          <div
            role="status"
            className="px-gutter-lg py-2 bg-surface-container border-b border-outline flex items-center gap-2 text-on-surface-variant"
          >
            <span className="w-3.5 h-3.5 rounded-full border-2 border-coastguard border-t-transparent animate-spin" />
            <span className="font-label tabular-nums text-mono-sm">
              Syncing live operational telemetry with backend API...
            </span>
          </div>
        )}

        {syncError && (
          <div
            role="alert"
            className="px-gutter-lg py-2 bg-fire-container border-b border-fire/40 flex flex-wrap items-center justify-between gap-gutter-md"
          >
            <div className="flex items-center gap-2 text-on-fire-container">
              <AppIcon name="error" className="text-[18px]" />
              <span className="font-body text-body-sm">{syncError}</span>
            </div>
            <button
              type="button"
              onClick={retryRemoteSync}
              className="px-3 py-1 rounded-sm bg-primary text-on-primary font-label text-label-sm cursor-pointer"
            >
              Retry Sync
            </button>
          </div>
        )}

        {topAdvisory && advisoryDismissedId !== topAdvisory.id && (
          <div
            role="status"
            className="px-gutter-lg py-2 bg-coastguard-container/40 border-b border-coastguard/40 flex flex-wrap items-center justify-between gap-gutter-md"
          >
            <div className="flex items-center gap-2 text-on-surface min-w-0">
              <AppIcon name="campaign" className="text-coastguard text-[18px] shrink-0" />
              <span className="font-label text-label-sm uppercase text-coastguard shrink-0">
                SAFETY ADVISORY · {topAdvisory.service}
              </span>
              <span className="font-body text-body-sm text-on-surface-variant truncate">
                {topAdvisory.title} — {topAdvisory.sector}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/logs"
                className="px-2.5 py-0.5 rounded-sm bg-surface-container-high border border-outline-variant hover:border-coastguard font-label text-label-sm text-on-surface"
              >
                View Alerts
              </Link>
              <button
                type="button"
                aria-label="Dismiss safety advisory banner"
                onClick={() => setAdvisoryDismissedId(topAdvisory.id)}
                className="px-2 py-0.5 rounded-sm text-on-surface-variant hover:text-on-surface font-label text-label-sm cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <main
          key={location.pathname}
          className="cmd-page-enter flex-1 p-gutter-md xl:p-5 flex flex-col gap-gutter-md xl:gap-5 min-w-0"
        >
          {children}
        </main>
      </div>

      {/* Swipeable Top-Layer Mobile Navigation Drawer */}
      <dialog
        ref={drawerRef}
        id="mobile-nav-drawer"
        aria-label="Navigation drawer"
        className="nav-drawer-dialog"
        onClick={(e) => {
          if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
            closeDrawer();
          }
        }}
      >
        <div ref={scrollerRef} className="nav-drawer-scroller">
          <nav
            ref={sheetRef}
            aria-label="Mobile System Modules"
            className="nav-drawer-sheet bg-surface-container-low text-on-surface border-r border-outline"
          >
            <header className="h-16 px-gutter-md flex items-center justify-between border-b border-outline">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-sm bg-primary text-on-primary flex items-center justify-center">
                  <AppIcon name="emergency_share" className="text-[18px]" />
                </div>
                <span className="font-title text-title-md text-on-surface">
                  Aegis Command
                </span>
              </div>
              <button
                type="button"
                autoFocus
                onClick={closeDrawer}
                aria-label="Close navigation menu"
                className="w-10 h-10 inline-flex items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface cursor-pointer"
              >
                <AppIcon name="close" className="text-[20px]" />
              </button>
            </header>

            <div
              className="p-gutter-md flex flex-col gap-1 overflow-y-auto"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('a')) {
                  closeDrawer();
                }
              }}
            >
              {PRIMARY_NAV.map((item) => renderNavItem(item))}
              <div className="pt-gutter-sm mt-gutter-sm border-t border-outline flex flex-col gap-1">
                {ADMIN_NAV.map((item) => renderNavItem(item))}
              </div>
            </div>

            <div className="p-gutter-md border-t border-outline">
              <button
                type="button"
                onClick={() => {
                  closeDrawer();
                  signOut();
                  navigate('/login');
                }}
                className="inline-flex items-center gap-2 text-body-sm text-on-surface-variant hover:text-fire py-1 cursor-pointer"
              >
                <AppIcon name="logout" className="text-[16px]" />
                Sign Out / Switch Operator
              </button>
            </div>
          </nav>
        </div>
      </dialog>

      {/* Accessible Live Telemetry Toast Region */}
      <div
        role="region"
        aria-label="Notifications"
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-3 inset-x-3 sm:inset-x-auto sm:bottom-4 sm:right-4 z-30 flex flex-col gap-2 sm:max-w-sm sm:w-full pointer-events-none"
      >
        {toasts.map((t) => {
          const barColor =
            t.tone === 'fire'
              ? 'bg-fire'
              : t.tone === 'hospital'
              ? 'bg-hospital'
              : t.tone === 'coastguard'
              ? 'bg-coastguard'
              : t.tone === 'warning'
              ? 'bg-warning'
              : 'bg-police';
          return (
          <div
            key={t.id}
            role="status"
            className="relative overflow-hidden cmd-toast-enter pointer-events-auto cmd-card border border-outline-variant rounded p-3 flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${barColor}`} />
              <div className="min-w-0">
                <p className="font-title text-title-md text-on-surface truncate">
                  {t.title}
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {t.detail}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="p-1 rounded-sm text-on-surface-variant hover:text-on-surface cursor-pointer shrink-0"
            >
              <AppIcon name="close" className="text-[16px]" />
            </button>
            <span
              aria-hidden="true"
              className={`cmd-toast-bar absolute bottom-0 left-0 right-0 h-0.5 ${barColor}`}
            />
          </div>
          );
        })}
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
