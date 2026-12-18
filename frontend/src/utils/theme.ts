export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';
export type ClockTimezone = 'UTC' | 'LKT';

const THEME_STORAGE_KEY = 'color-scheme';
const TIMEZONE_STORAGE_KEY = 'aegis_clock_tz';
const THEME_EVENT = 'aegis-theme-change';
const TZ_EVENT = 'aegis-tz-change';

function getSystemDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function getStoredThemeMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark') return raw;
  } catch {
    // Ignore storage access errors
  }
  return 'system';
}

export function resolveTheme(mode: ThemeMode = getStoredThemeMode()): ResolvedTheme {
  if (mode === 'light' || mode === 'dark') return mode;
  return getSystemDark() ? 'dark' : 'light';
}

export function applyThemeMeta(mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  const content = mode === 'system' ? 'light dark' : mode;
  if (meta) {
    meta.content = content;
  }
  const resolved = resolveTheme(mode);
  document.documentElement.dataset.theme = resolved;
  document.documentElement.classList.toggle('dark', resolved === 'dark');
  document.documentElement.classList.toggle('light', resolved === 'light');
}

export function setThemeMode(mode: ThemeMode): void {
  try {
    if (mode === 'system') {
      localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    }
  } catch {
    // Ignore storage access errors
  }
  applyThemeMeta(mode);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(THEME_EVENT));
  }
}

/**
 * Two-state header comfort toggle per dark-mode-toggle guidance:
 * flips rendered scheme; pins override only when diverging from OS preference,
 * and clears stored override when returning to OS preference.
 */
export function toggleHeaderTheme(): ThemeMode {
  const currentRendered = resolveTheme(getStoredThemeMode());
  const target: ResolvedTheme = currentRendered === 'dark' ? 'light' : 'dark';
  const systemScheme: ResolvedTheme = getSystemDark() ? 'dark' : 'light';
  const nextMode: ThemeMode = target === systemScheme ? 'system' : target;
  setThemeMode(nextMode);
  return nextMode;
}

export function subscribeThemeChanges(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const mql =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  const handleStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY || e.key === null) {
      applyThemeMeta(getStoredThemeMode());
      onChange();
    }
  };

  const handleSystemChange = () => {
    applyThemeMeta(getStoredThemeMode());
    onChange();
  };

  window.addEventListener('storage', handleStorage);
  window.addEventListener(THEME_EVENT, onChange);
  mql?.addEventListener('change', handleSystemChange);

  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(THEME_EVENT, onChange);
    mql?.removeEventListener('change', handleSystemChange);
  };
}

export function getStoredTimezone(): ClockTimezone {
  try {
    const raw = localStorage.getItem(TIMEZONE_STORAGE_KEY);
    if (raw === 'LKT' || raw === 'UTC') return raw;
  } catch {
    // Ignore storage access errors
  }
  return 'UTC';
}

export function setStoredTimezone(tz: ClockTimezone): void {
  try {
    localStorage.setItem(TIMEZONE_STORAGE_KEY, tz);
  } catch {
    // Ignore storage access errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(TZ_EVENT));
  }
}

export function subscribeTimezoneChanges(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleStorage = (e: StorageEvent) => {
    if (e.key === TIMEZONE_STORAGE_KEY || e.key === null) onChange();
  };
  window.addEventListener('storage', handleStorage);
  window.addEventListener(TZ_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(TZ_EVENT, onChange);
  };
}

export function formatCommandClock(date: Date, tz: ClockTimezone): string {
  if (tz === 'LKT') {
    // Sri Lanka Standard Time (GMT+5:30) without DST dependency
    const lkt = new Date(date.getTime() + 330 * 60_000);
    return `${lkt.toISOString().slice(11, 19)} LKT`;
  }
  return `${date.toISOString().slice(11, 19)} UTC`;
}
