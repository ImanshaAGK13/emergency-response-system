import { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useAegis } from '../context/AegisContext';
import type { TableDensity } from '../types/aegis';
import { playAlertTone } from '../utils/audio';
import { canResetSystemData } from '../utils/rbac';
import {
  getStoredThemeMode,
  getStoredTimezone,
  setStoredTimezone,
  setThemeMode,
  subscribeThemeChanges,
  subscribeTimezoneChanges,
  type ClockTimezone,
  type ThemeMode,
} from '../utils/theme';
import { AppIcon } from '../components/AppIcon';

export function SettingsPage() {
  const { currentUser, settings, updateSettings, resetDemoData, addToast } = useAegis();
  const canReset = canResetSystemData(currentUser.role);
  const [liveToasts, setLiveToasts] = useState(settings.liveToasts);
  const [audioAlerts, setAudioAlerts] = useState(settings.audioAlerts);
  const [density, setDensity] = useState<TableDensity>(settings.density);
  const [themeMode, setLocalThemeMode] = useState<ThemeMode>(() => getStoredThemeMode());
  const [clockTz, setClockTz] = useState<ClockTimezone>(() => getStoredTimezone());
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    const u1 = subscribeThemeChanges(() => setLocalThemeMode(getStoredThemeMode()));
    const u2 = subscribeTimezoneChanges(() => setClockTz(getStoredTimezone()));
    return () => {
      u1();
      u2();
    };
  }, []);

  const systemDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  function handleSave() {
    updateSettings({ liveToasts, audioAlerts, density });
    setSavedBanner(true);
    addToast({
      title: 'Preferences Saved',
      detail: `Density: ${density} · Live Toasts: ${liveToasts ? 'On' : 'Off'}`,
      tone: 'hospital',
    });
    window.setTimeout(() => setSavedBanner(false), 3000);
  }

  return (
    <AppShell title="Command Settings">
      <section className="bg-coastguard-container/40 border border-coastguard/40 rounded p-gutter-md flex items-start gap-3">
        <AppIcon name="science" className="text-coastguard text-[22px] shrink-0" />
        <div>
          <h2 className="font-title text-title-md text-on-surface">
            Academic Simulation Mode Active
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
            All dispatches, casualties, and safety advisories run against the local simulation engine. No live public emergency networks are connected.
          </p>
        </div>
      </section>

      <section className="cmd-card border border-outline rounded p-gutter-lg flex flex-col gap-gutter-lg w-full">
        <header className="flex items-center justify-between gap-2 border-b border-outline pb-gutter-md">
          <div>
            <h2 className="font-title text-title-lg text-on-surface">
              Console Preferences
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Configure real-time telemetry alerts and table display density.
            </p>
          </div>
          {savedBanner && (
            <span
              role="status"
              className="px-3 py-1 rounded-full bg-hospital-container text-on-hospital-container font-label text-label-sm"
            >
              Saved
            </span>
          )}
        </header>

        <div className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-4 p-gutter-md rounded-sm bg-surface-container-low border border-outline">
            <div>
              <p className="font-title text-title-md text-on-surface">
                Live WebSocket Notifications
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">
                Show real-time toast alerts when incidents or dispatches update over WebSocket.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={liveToasts}
              onClick={() => setLiveToasts((v) => !v)}
              className={`w-12 h-7 rounded-full p-1 transition-colors duration-state-change cursor-pointer shrink-0 ${
                liveToasts ? 'bg-hospital' : 'bg-surface-container-highest'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-on-primary transition-transform duration-state-change ${
                  liveToasts ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 p-gutter-md rounded-sm bg-surface-container-low border border-outline">
            <div>
              <p className="font-title text-title-md text-on-surface">
                Audio Alert for Critical &amp; Dispatch Events
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">
                Play a tactical chime when a Critical incident or new unit dispatch is logged.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => playAlertTone('dispatch')}
                className="px-2.5 py-1 rounded-sm bg-surface-container text-on-surface-variant border border-outline-variant hover:text-on-surface font-label text-label-sm cursor-pointer"
              >
                Test Chime
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={audioAlerts}
                onClick={() => setAudioAlerts((v) => !v)}
                className={`w-12 h-7 rounded-full p-1 transition-colors duration-state-change cursor-pointer shrink-0 ${
                  audioAlerts ? 'bg-hospital' : 'bg-surface-container-highest'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-on-primary transition-transform duration-state-change ${
                    audioAlerts ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <div className="p-gutter-md rounded-sm bg-surface-container-low border border-outline flex flex-col gap-3">
              <div>
                <p className="font-title text-title-md text-on-surface">
                  Console Appearance
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Switch between System default, Daylight Light mode, or Tactical Dark mode.
                </p>
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Theme preference">
                {(
                  [
                    { id: 'system', label: `System (${systemDark ? 'Currently Dark' : 'Currently Light'})` },
                    { id: 'dark', label: 'Dark' },
                    { id: 'light', label: 'Light' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={themeMode === opt.id}
                    onClick={() => {
                      setLocalThemeMode(opt.id);
                      setThemeMode(opt.id);
                    }}
                    className={`px-3.5 py-2 rounded-sm font-label text-label-md cursor-pointer ${
                      themeMode === opt.id
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container text-on-surface-variant border border-outline-variant hover:text-on-surface'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-gutter-md rounded-sm bg-surface-container-low border border-outline flex flex-col gap-3">
              <div>
                <p className="font-title text-title-md text-on-surface">
                  Command Clock Timezone
                </p>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Display coordinated UTC or Sri Lanka Standard Time (LKT · GMT+5:30).
                </p>
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Clock timezone">
                {(
                  [
                    { id: 'UTC', label: 'UTC (ZULU)' },
                    { id: 'LKT', label: 'LKT (GMT+5:30)' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={clockTz === opt.id}
                    onClick={() => {
                      setClockTz(opt.id);
                      setStoredTimezone(opt.id);
                    }}
                    className={`px-3.5 py-2 rounded-sm font-label text-label-md cursor-pointer ${
                      clockTz === opt.id
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container text-on-surface-variant border border-outline-variant hover:text-on-surface'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-gutter-md rounded-sm bg-surface-container-low border border-outline flex flex-col gap-3">
            <div>
              <p className="font-title text-title-md text-on-surface">
                Default Table Density
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">
                Choose row spacing across Incidents, Dispatches, Units, and Casualties tables.
              </p>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Table density">
              {(['Compact', 'Standard', 'Comfortable'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={density === opt}
                  onClick={() => setDensity(opt)}
                  className={`px-4 py-2 rounded-sm font-label text-label-md cursor-pointer ${
                    density === opt
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container text-on-surface-variant border border-outline-variant hover:text-on-surface'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-md border-t border-outline">
          <button
            type="button"
            disabled={!canReset}
            onClick={resetDemoData}
            title={canReset ? 'Restore baseline records' : 'Administrator role required'}
            className="px-gutter-md py-2 rounded-sm bg-surface-container-high text-fire border border-fire/40 hover:bg-fire-container disabled:opacity-50 disabled:cursor-not-allowed font-label text-label-md cursor-pointer"
          >
            {canReset ? 'Reset Simulation Data' : 'Reset Data (Admin Only)'}
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-gutter-lg py-2 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-label-lg cursor-pointer"
          >
            Save Preferences
          </button>
        </footer>
      </section>
    </AppShell>
  );
}
