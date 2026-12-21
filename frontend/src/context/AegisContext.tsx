import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  DEFAULT_SETTINGS,
  SEED_ADVISORIES,
  SEED_AUDIT,
  SEED_CASUALTIES,
  SEED_DISPATCHES,
  SEED_INCIDENTS,
  SEED_LOGS,
  SEED_SECTORS,
  SEED_STATIONS,
  SEED_UNITS,
  SEED_USERS,
} from '../data/seedData';
import { usersService } from '../modules/member1-users/users.service';
import { incidentsService } from '../modules/member2-incidents/incidents.service';
import { unitsService } from '../modules/member3-units/units.service';
import { stationsService } from '../modules/member4-stations/stations.service';
import { dispatchesService } from '../modules/member5-dispatches/dispatches.service';
import { casualtiesService } from '../modules/member6-casualties/casualties.service';
import { logsService } from '../modules/member7-logs/logs.service';
import {
  API_BASE_URL,
  ApiClientError,
  isRemoteApiConfigured,
  normalizeApiPayload,
} from '../services/apiClient';
import type {
  Advisory,
  AuditEntry,
  AuthSession,
  Casualty,
  ConsoleSettings,
  DispatchRecord,
  DispatchStage,
  Incident,
  IncidentLog,
  LogSeverityLevel,
  LogType,
  OperatorUser,
  ResponseUnit,
  SectorZone,
  ServiceType,
  Station,
  ToastMessage,
  UserRole,
} from '../types/aegis';
import { digestCredential, verifyCredential } from '../utils/auth';
import { playAlertTone } from '../utils/audio';
import {
  createSafeId,
  formatUtcTime,
  formatUtcTimestamp,
  gridToLatLng,
  isCareStageTransitionValid,
  latLngToGrid,
} from '../utils/badges';
import {
  canArchiveIncidents,
  canDeleteCasualty,
  canManageStations,
  canManageUnits,
  canManageUsers,
  canResetSystemData,
  getUserServiceType,
} from '../utils/rbac';

const STORAGE_KEY = 'aegis_command_state_v5';
const WS_URL = import.meta.env.VITE_WS_URL?.trim() || API_BASE_URL || '';

function isStubNotImplemented(err: unknown): boolean {
  return err instanceof ApiClientError && err.status === 501;
}

function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx === -1) return [item, ...list];
  return list.map((x, i) => (i === idx ? { ...x, ...item } : x));
}

function buildClientJwtPlaceholder(user: OperatorUser, sessionId: string): string {
  const encode = (obj: unknown) =>
    btoa(unescape(encodeURIComponent(JSON.stringify(obj))))
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const payload = encode({
    sub: user.id,
    email: user.email,
    role: user.role,
    sid: sessionId,
    iat: Math.floor(Date.now() / 1000),
  });
  return `${header}.${payload}.local-sim-signature`;
}

interface PersistedState {
  incidents: Incident[];
  units: ResponseUnit[];
  dispatches: DispatchRecord[];
  stations: Station[];
  casualties: Casualty[];
  logs: IncidentLog[];
  advisories: Advisory[];
  audit: AuditEntry[];
  users: OperatorUser[];
  sectors: SectorZone[];
  settings: ConsoleSettings;
  currentUserId: string;
  session: AuthSession | null;
}

function buildBaselineState(): PersistedState {
  return {
    incidents: SEED_INCIDENTS.map((inc) => {
      if (inc.latitude !== undefined && inc.longitude !== undefined) return inc;
      const { lat, lng } = gridToLatLng(inc.mapX, inc.mapY);
      return { ...inc, latitude: lat, longitude: lng };
    }),
    units: SEED_UNITS,
    dispatches: SEED_DISPATCHES,
    stations: SEED_STATIONS,
    casualties: SEED_CASUALTIES,
    logs: SEED_LOGS,
    advisories: SEED_ADVISORIES,
    audit: SEED_AUDIT,
    users: SEED_USERS,
    sectors: SEED_SECTORS,
    settings: DEFAULT_SETTINGS,
    currentUserId: 'USR-01',
    session: null,
  };
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const base = buildBaselineState();
      return {
        ...base,
        ...parsed,
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      };
    }
  } catch {
    // Fallback to seed data if storage is unavailable or corrupted
  }
  return buildBaselineState();
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

interface AegisContextValue extends PersistedState {
  currentUser: OperatorUser;
  isAuthenticated: boolean;
  sessionExpiringSoon: boolean;
  isHydratingRemote: boolean;
  syncError: string | null;
  retryRemoteSync: () => void;
  wsLive: boolean;
  toasts: ToastMessage[];
  toggleWsLive: () => void;
  dismissToast: (id: string) => void;
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  saveIncident: (
    incident: Omit<Incident, 'id' | 'reportedAt' | 'mapX' | 'mapY'> & { id?: string }
  ) => Incident;
  archiveIncident: (id: string) => ActionResult;
  restoreIncident: (id: string) => ActionResult;
  deleteIncident: (id: string) => ActionResult;
  addIncidentLog: (
    incidentId: string,
    message: string,
    logType?: LogType,
    severityLevel?: LogSeverityLevel,
    serviceOverride?: ServiceType
  ) => ActionResult;
  updateIncidentLog: (
    logId: string,
    payload: { message: string; severityLevel: LogSeverityLevel; service: ServiceType }
  ) => ActionResult;
  deleteIncidentLog: (logId: string) => ActionResult;
  createDispatch: (payload: {
    incidentId: string;
    unitCode: string;
    assignedTime: string;
    etaMinutes: number;
    notes: string;
    routeMode?: 'Land' | 'Marine' | 'Air-Med';
  }) => ActionResult;
  updateDispatch: (
    dispatchId: string,
    payload: { etaMinutes: number; notes: string }
  ) => ActionResult;
  advanceDispatchStage: (dispatchId: string) => void;
  cancelDispatch: (dispatchId: string) => void;
  deleteDispatch: (dispatchId: string) => ActionResult;
  saveUnit: (unit: ResponseUnit, originalCode?: string) => ActionResult;
  deleteUnit: (code: string) => ActionResult;
  saveStation: (station: Omit<Station, 'id' | 'mapX' | 'mapY'> & { id?: string }) => ActionResult;
  deleteStation: (id: string) => ActionResult;
  saveCasualty: (casualty: Omit<Casualty, 'id'> & { id?: string }) => ActionResult;
  deleteCasualty: (id: string) => ActionResult;
  publishAdvisory: (advisory: Omit<Advisory, 'id' | 'timestamp'>) => void;
  updateAdvisory: (
    id: string,
    payload: Partial<Omit<Advisory, 'id' | 'timestamp'>>
  ) => ActionResult;
  deleteAdvisory: (id: string) => void;
  updateUserRole: (userId: string, role: UserRole) => ActionResult;
  toggleUserActive: (userId: string) => ActionResult;
  updateOperatorDetails: (
    userId: string,
    payload: { name: string; sector: string; terminal: string }
  ) => ActionResult;
  deleteUser: (userId: string) => ActionResult;
  saveSector: (payload: Omit<SectorZone, 'id'> & { id?: string }) => ActionResult;
  updateProfile: (payload: { name: string; sector: string; terminal?: string }) => ActionResult;
  changePassword: (currentPassword: string, newPassword: string) => Promise<ActionResult>;
  resetOperatorPassword: (email: string, newPassword: string) => Promise<ActionResult>;
  refreshSession: () => void;
  registerUser: (payload: {
    name: string;
    username?: string;
    email: string;
    role: UserRole;
    password?: string;
    sector?: string;
    terminal?: string;
    autoSignIn?: boolean;
  }) => Promise<ActionResult & { user?: OperatorUser }>;
  signInWithCredentials: (email: string, password: string) => Promise<ActionResult>;
  signOut: () => void;
  updateSettings: (next: ConsoleSettings) => void;
  resetDemoData: () => ActionResult;
}

const AegisContext = createContext<AegisContextValue | null>(null);

const DISPATCH_STAGES: DispatchStage[] = [
  'Assigned',
  'Accepted',
  'En Route',
  'On Scene',
  'Completed',
];

function nextIncidentId(existing: Incident[]): string {
  const maxNum = existing.reduce((max, inc) => {
    const match = /^INC-\d{4}-0*(\d+)$/.exec(inc.id);
    if (!match) return max;
    const n = Number(match[1]);
    return Number.isFinite(n) && n > max ? n : max;
  }, 412);
  return `INC-2026-${String(maxNum + 1).padStart(4, '0')}`;
}

export function AegisProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [wsLive, setWsLive] = useState(true);
  const [isHydratingRemote, setIsHydratingRemote] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [hydrationTick, setHydrationTick] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const retryRemoteSync = useCallback(() => {
    setSyncError(null);
    setHydrationTick((n) => n + 1);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Hydrate from remote backend APIs automatically when VITE_API_BASE_URL is configured
  useEffect(() => {
    if (!isRemoteApiConfigured) return;
    const token = state.session?.accessToken;
    let active = true;

    async function hydrate() {
      setIsHydratingRemote(true);
      setSyncError(null);
      const requests: Array<Promise<unknown>> = [
        incidentsService.list(token),
        unitsService.list(token),
        stationsService.list(token),
        dispatchesService.list(token),
        casualtiesService.list(token),
        logsService.listLogs(token),
        logsService.listAdvisories(token),
        logsService.listAudit(token),
        ...(token ? [usersService.listUsers(token), usersService.getProfile(token)] : []),
      ];
      const results = await Promise.allSettled(requests);
      if (!active) return;
      const [inc, uni, stn, dsp, cas, log, adv, aud, usr, me] = results;

      // If /api/auth/me explicitly rejects with 401 or 403, the token is expired/revoked or account deactivated
      if (
        me &&
        me.status === 'rejected' &&
        me.reason instanceof ApiClientError &&
        (me.reason.status === 401 || me.reason.status === 403)
      ) {
        setState((prev) => ({ ...prev, session: null }));
        setIsHydratingRemote(false);
        return;
      }

      const unexpectedFailures = results.filter(
        (r) =>
          r.status === 'rejected' &&
          !isStubNotImplemented(r.reason) &&
          !(r.reason instanceof ApiClientError && (r.reason.status === 401 || r.reason.status === 403))
      ).length;
      if (unexpectedFailures > 0) {
        setSyncError(`Failed to sync ${unexpectedFailures} remote dataset(s); using local cache.`);
      }
      setState((prev) => {
        let nextUsers =
          usr && usr.status === 'fulfilled' && Array.isArray(usr.value)
            ? (usr.value as OperatorUser[])
            : prev.users;
        if (me && me.status === 'fulfilled' && me.value && typeof me.value === 'object') {
          const profile = me.value as OperatorUser;
          if (profile.id) {
            nextUsers = upsertById(nextUsers, profile);
          }
        }
        return {
          ...prev,
          incidents:
            inc.status === 'fulfilled' && Array.isArray(inc.value)
              ? (inc.value as Incident[])
              : prev.incidents,
          units:
            uni.status === 'fulfilled' && Array.isArray(uni.value)
              ? (uni.value as ResponseUnit[])
              : prev.units,
          stations:
            stn.status === 'fulfilled' && Array.isArray(stn.value)
              ? (stn.value as Station[])
              : prev.stations,
          dispatches:
            dsp.status === 'fulfilled' && Array.isArray(dsp.value)
              ? (dsp.value as DispatchRecord[])
              : prev.dispatches,
          casualties:
            cas.status === 'fulfilled' && Array.isArray(cas.value)
              ? (cas.value as Casualty[])
              : prev.casualties,
          logs:
            log.status === 'fulfilled' && Array.isArray(log.value)
              ? (log.value as IncidentLog[])
              : prev.logs,
          advisories:
            adv.status === 'fulfilled' && Array.isArray(adv.value)
              ? (adv.value as Advisory[])
              : prev.advisories,
          audit:
            aud.status === 'fulfilled' && Array.isArray(aud.value)
              ? (aud.value as AuditEntry[])
              : prev.audit,
          users: nextUsers,
        };
      });
      setIsHydratingRemote(false);
    }

    void hydrate();
    return () => {
      active = false;
    };
  }, [state.session?.accessToken, hydrationTick]);

  // Connect real Socket.IO stream when VITE_WS_URL or VITE_API_BASE_URL is configured
  useEffect(() => {
    if (!WS_URL) return;
    let socket: Socket | null = null;

    try {
      socket = io(WS_URL, {
        auth: state.session?.accessToken ? { token: state.session.accessToken } : undefined,
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 3000,
      });

      socket.on('connect', () => setWsLive(true));
      socket.on('disconnect', () => setWsLive(false));
      socket.on('connect_error', () => setWsLive(false));

      socket.on('state:sync', (payload: unknown) => {
        const msg = normalizeApiPayload<Partial<PersistedState>>(payload);
        if (msg && typeof msg === 'object') {
          setState((prev) => ({ ...prev, ...msg }));
        }
      });

      const onIncidentUpsert = (payload: unknown) => {
        const item = normalizeApiPayload<Incident>(payload);
        if (item?.id) {
          setState((prev) => ({ ...prev, incidents: upsertById(prev.incidents, item) }));
        }
      };
      socket.on('incident:new', onIncidentUpsert);
      socket.on('incident:created', onIncidentUpsert);
      socket.on('incident:updated', onIncidentUpsert);
      socket.on('incident:deleted', (payload: { id?: string; _id?: string }) => {
        const id = payload?.id ?? payload?._id;
        if (id) {
          setState((prev) => ({
            ...prev,
            incidents: prev.incidents.filter((i) => i.id !== id),
          }));
        }
      });

      const onDispatchUpsert = (payload: unknown) => {
        const item = normalizeApiPayload<DispatchRecord>(payload);
        if (item?.id) {
          setState((prev) => ({ ...prev, dispatches: upsertById(prev.dispatches, item) }));
        }
      };
      socket.on('dispatch:created', onDispatchUpsert);
      socket.on('dispatch:updated', onDispatchUpsert);
      socket.on('dispatch:stageChanged', onDispatchUpsert);
      socket.on('dispatch:cancelled', (payload: { id?: string; _id?: string }) => {
        const id = payload?.id ?? payload?._id;
        if (id) {
          setState((prev) => ({
            ...prev,
            dispatches: prev.dispatches.filter((d) => d.id !== id),
          }));
        }
      });

      const onUnitUpdate = (payload: unknown) => {
        const item = normalizeApiPayload<ResponseUnit>(payload);
        if (item?.code) {
          setState((prev) => {
            const exists = prev.units.some((u) => u.code === item.code);
            return {
              ...prev,
              units: exists
                ? prev.units.map((u) => (u.code === item.code ? { ...u, ...item } : u))
                : [item, ...prev.units],
            };
          });
        }
      };
      socket.on('unit:updated', onUnitUpdate);
      socket.on('unit:location_changed', onUnitUpdate);

      socket.on('station:updated', (payload: unknown) => {
        const item = normalizeApiPayload<Station>(payload);
        if (item?.id) {
          setState((prev) => ({ ...prev, stations: upsertById(prev.stations, item) }));
        }
      });

      socket.on('casualty:updated', (payload: unknown) => {
        const item = normalizeApiPayload<Casualty>(payload);
        if (item?.id) {
          setState((prev) => ({ ...prev, casualties: upsertById(prev.casualties, item) }));
        }
      });

      socket.on('log:created', (payload: unknown) => {
        const item = normalizeApiPayload<IncidentLog>(payload);
        if (item?.id) {
          setState((prev) => ({ ...prev, logs: upsertById(prev.logs, item) }));
        }
      });

      socket.on('advisory:created', (payload: unknown) => {
        const item = normalizeApiPayload<Advisory>(payload);
        if (item?.id) {
          setState((prev) => ({ ...prev, advisories: upsertById(prev.advisories, item) }));
        }
      });
    } catch {
      queueMicrotask(() => setWsLive(false));
    }

    return () => {
      socket?.disconnect();
    };
  }, [state.session?.accessToken]);

  // Synchronize state across open browser tabs until backend WebSocket is connected
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const incoming = JSON.parse(event.newValue) as PersistedState;
        setState(incoming);
      } catch {
        // Ignore malformed external storage payloads
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const currentUser =
    state.users.find((u) => u.id === (state.session?.userId ?? state.currentUserId)) ??
    state.users[0];

  const remainingMs = state.session ? Date.parse(state.session.expiresAt) - nowMs : 0;
  const isSessionExpired = !state.session || remainingMs <= 0;
  const isAuthenticated = Boolean(state.session && !isSessionExpired && currentUser.active);
  const sessionExpiringSoon =
    isAuthenticated && remainingMs > 0 && remainingMs <= 30 * 60 * 1000;

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      if (!state.settings.liveToasts) return;
      const id = createSafeId('TST');
      setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 4));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    [state.settings.liveToasts]
  );

  const toggleWsLive = useCallback(() => {
    setWsLive((prev) => !prev);
  }, []);

  const reportSyncFailure = useCallback(
    (label: string, err: unknown) => {
      if (isStubNotImplemented(err)) return;
      const msg = err instanceof Error ? err.message : `Failed to sync ${label} with backend.`;
      setSyncError(msg);
      addToast({
        title: 'Remote Sync Failed',
        detail: msg,
        tone: 'fire',
      });
    },
    [addToast]
  );

  const saveIncident: AegisContextValue['saveIncident'] = useCallback(
    (payload) => {
      const now = new Date();
      const nowTime = formatUtcTime(now);
      const nowStamp = formatUtcTimestamp(now);
      const nowIso = now.toISOString();
      const existing = payload.id
        ? state.incidents.find((i) => i.id === payload.id)
        : undefined;
      const isCreate = !existing;

      const defaultX = existing?.mapX ?? 25 + ((state.incidents.length * 17) % 55);
      const defaultY = existing?.mapY ?? 22 + ((state.incidents.length * 19) % 58);
      const hasLatLng =
        typeof payload.latitude === 'number' &&
        Number.isFinite(payload.latitude) &&
        typeof payload.longitude === 'number' &&
        Number.isFinite(payload.longitude);
      const coordsGrid = hasLatLng
        ? latLngToGrid(payload.latitude!, payload.longitude!)
        : { mapX: defaultX, mapY: defaultY };
      const coordsGeo = hasLatLng
        ? { lat: payload.latitude!, lng: payload.longitude! }
        : gridToLatLng(coordsGrid.mapX, coordsGrid.mapY);

      const saved: Incident = existing
        ? {
            ...existing,
            ...payload,
            id: existing.id,
            mapX: coordsGrid.mapX,
            mapY: coordsGrid.mapY,
            latitude: coordsGeo.lat,
            longitude: coordsGeo.lng,
          }
        : {
            id: nextIncidentId(state.incidents),
            title: payload.title,
            location: payload.location,
            sectorId: payload.sectorId || 'SECTOR METRO-01',
            service: payload.service,
            severity: payload.severity,
            status: payload.status,
            reportedAt: nowTime,
            createdAtIso: nowIso,
            callerName: payload.callerName,
            callerPhone: payload.callerPhone,
            archived: false,
            summary:
              payload.summary ||
              `${payload.title} reported at ${payload.location}. Initial triage and perimeter assessment underway.`,
            mapX: coordsGrid.mapX,
            mapY: coordsGrid.mapY,
            latitude: coordsGeo.lat,
            longitude: coordsGeo.lng,
          };

      setState((prev) => {
        if (existing) {
          const incidents = prev.incidents.map((i) =>
            i.id === existing.id ? saved : i
          );
          const auditEntry: AuditEntry = {
            id: createSafeId('AUD'),
            timestamp: nowStamp,
            createdAtIso: nowIso,
            action: `Updated incident ${saved.id} (${saved.status}, ${saved.severity})`,
            service: saved.service,
            actor: currentUser.name,
            role: currentUser.role,
            outcome: saved.status === 'Resolved' ? 'Resolved' : 'Completed',
          };
          return { ...prev, incidents, audit: [auditEntry, ...prev.audit] };
        }

        const logEntry: IncidentLog = {
          id: createSafeId('LOG'),
          incidentId: saved.id,
          timestamp: nowTime,
          actor: payload.callerName ? `Caller: ${payload.callerName}` : currentUser.name,
          role: payload.callerName ? 'Public SOS' : currentUser.role,
          service: saved.service,
          message: `Incident ${saved.id} logged at ${saved.location} (${saved.severity}).`,
        };
        const auditEntry: AuditEntry = {
          id: createSafeId('AUD'),
          timestamp: nowStamp,
          createdAtIso: nowIso,
          action: `Logged new ${saved.severity} incident ${saved.id}`,
          service: saved.service,
          actor: payload.callerName ? `Caller: ${payload.callerName}` : currentUser.name,
          role: currentUser.role,
          outcome: saved.severity === 'Critical' ? 'Escalated' : 'Accepted',
        };
        return {
          ...prev,
          incidents: [saved, ...prev.incidents],
          logs: [logEntry, ...prev.logs],
          audit: [auditEntry, ...prev.audit],
        };
      });

      if (isRemoteApiConfigured) {
        const token = state.session?.accessToken;
        if (existing) {
          void incidentsService.update(saved.id, payload, token).catch((err) => {
            reportSyncFailure(`incident ${saved.id}`, err);
          });
        } else {
          void incidentsService
            .create(payload, token)
            .then((remote) => {
              if (!remote?.id || remote.id === saved.id) return;
              setState((prev) => ({
                ...prev,
                incidents: prev.incidents.map((i) =>
                  i.id === saved.id ? { ...saved, ...remote, id: remote.id } : i
                ),
              }));
            })
            .catch((err) => {
              reportSyncFailure(`incident ${saved.id}`, err);
            });
        }
      }

      if (isCreate && saved.severity === 'Critical' && state.settings.audioAlerts) {
        playAlertTone('critical');
      }

      addToast({
        title: isCreate ? `New Incident ${saved.id}` : `Incident ${saved.id} Updated`,
        detail: `${saved.title} · ${saved.service}`,
        tone: saved.severity === 'Critical' ? 'fire' : 'warning',
      });
      return saved;
    },
    [
      addToast,
      currentUser.name,
      currentUser.role,
      reportSyncFailure,
      state.incidents,
      state.session?.accessToken,
      state.settings.audioAlerts,
    ]
  );

  const archiveIncident = useCallback(
    (id: string): ActionResult => {
      if (!canArchiveIncidents(currentUser.role)) {
        const error = 'Only Agency Leads or Administrators can archive incident records.';
        addToast({ title: 'Permission Denied', detail: error, tone: 'fire' });
        return { ok: false, error };
      }

      const target = state.incidents.find((i) => i.id === id);
      if (!target) return { ok: false, error: 'Incident not found.' };

      const now = new Date();
      setState((prev) => {
        const auditEntry: AuditEntry = {
          id: createSafeId('AUD'),
          timestamp: formatUtcTimestamp(now),
          createdAtIso: now.toISOString(),
          action: `Archived incident record ${id}`,
          service: target.service,
          actor: currentUser.name,
          role: currentUser.role,
          outcome: 'Completed',
        };
        return {
          ...prev,
          incidents: prev.incidents.map((i) =>
            i.id === id ? { ...i, archived: true } : i
          ),
          audit: [auditEntry, ...prev.audit],
        };
      });

      if (isRemoteApiConfigured) {
        void incidentsService.archive(id, true, state.session?.accessToken).catch(() => {});
      }

      addToast({
        title: `Incident ${id} Archived`,
        detail: 'Moved to archive while preserving dispatches, casualties, and logs.',
        tone: 'warning',
      });
      return { ok: true };
    },
    [addToast, currentUser.name, currentUser.role, state.incidents, state.session?.accessToken]
  );

  const restoreIncident = useCallback(
    (id: string): ActionResult => {
      if (!canArchiveIncidents(currentUser.role)) {
        const error = 'Only Agency Leads or Administrators can restore archived incidents.';
        addToast({ title: 'Permission Denied', detail: error, tone: 'fire' });
        return { ok: false, error };
      }
      const target = state.incidents.find((i) => i.id === id);
      if (!target) return { ok: false, error: 'Incident not found.' };

      const now = new Date();
      setState((prev) => ({
        ...prev,
        incidents: prev.incidents.map((i) =>
          i.id === id ? { ...i, archived: false } : i
        ),
        audit: [
          {
            id: createSafeId('AUD'),
            timestamp: formatUtcTimestamp(now),
            createdAtIso: now.toISOString(),
            action: `Restored archived incident ${id}`,
            service: target.service,
            actor: currentUser.name,
            role: currentUser.role,
            outcome: 'Accepted',
          },
          ...prev.audit,
        ],
      }));

      if (isRemoteApiConfigured) {
        void incidentsService.archive(id, false, state.session?.accessToken).catch(() => {});
      }

      addToast({
        title: `Incident ${id} Restored`,
        detail: 'Returned to active operational queue.',
        tone: 'hospital',
      });
      return { ok: true };
    },
    [addToast, currentUser.name, currentUser.role, state.incidents, state.session?.accessToken]
  );

  const deleteIncident = useCallback(
    (id: string): ActionResult => {
      if (!canArchiveIncidents(currentUser.role)) {
        const error = 'Only Agency Leads or Administrators can delete incident records.';
        addToast({ title: 'Permission Denied', detail: error, tone: 'fire' });
        return { ok: false, error };
      }
      const target = state.incidents.find((i) => i.id === id);
      if (!target) return { ok: false, error: 'Incident not found.' };
      if (state.dispatches.some((d) => d.incidentId === id && d.stage !== 'Completed')) {
        const error = `Cancel or complete active dispatches for ${id} before deleting.`;
        addToast({ title: 'Action Blocked', detail: error, tone: 'fire' });
        return { ok: false, error };
      }
      const now = new Date();
      setState((prev) => ({
        ...prev,
        incidents: prev.incidents.filter((i) => i.id !== id),
        audit: [
          {
            id: createSafeId('AUD'),
            timestamp: formatUtcTimestamp(now),
            createdAtIso: now.toISOString(),
            action: `Permanently deleted incident ${id}`,
            service: target.service,
            actor: currentUser.name,
            role: currentUser.role,
            outcome: 'Cancelled',
          },
          ...prev.audit,
        ],
      }));
      if (isRemoteApiConfigured) {
        void incidentsService.remove(id, state.session?.accessToken).catch(() => {});
      }
      addToast({
        title: `Incident ${id} Deleted`,
        detail: 'Removed from queue with audit record preserved.',
        tone: 'warning',
      });
      return { ok: true };
    },
    [
      addToast,
      currentUser.name,
      currentUser.role,
      state.dispatches,
      state.incidents,
      state.session?.accessToken,
    ]
  );

  const addIncidentLog: AegisContextValue['addIncidentLog'] = useCallback(
    (incidentId, message, logType = 'FIELD_NOTE', severityLevel = 'INFO', serviceOverride): ActionResult => {
      const trimmed = message.trim();
      if (!trimmed) return { ok: false, error: 'Log message cannot be empty.' };
      const incident = state.incidents.find((i) => i.id === incidentId);
      if (!incident && incidentId !== 'ADVISORY' && incidentId !== 'GENERAL') {
        return { ok: false, error: 'Incident not found.' };
      }

      const now = new Date();
      const entry: IncidentLog = {
        id: createSafeId('LOG'),
        incidentId,
        timestamp: formatUtcTime(now),
        actor: currentUser.name,
        role: currentUser.role,
        service: serviceOverride ?? incident?.service ?? 'POLICE',
        logType,
        severityLevel,
        message: trimmed,
      };
      setState((prev) => ({
        ...prev,
        logs: [entry, ...prev.logs],
      }));

      if (isRemoteApiConfigured) {
        void logsService
          .addLog({ incidentId, message: trimmed }, state.session?.accessToken)
          .catch(() => {});
      }

      addToast({
        title: `Log Added · ${incidentId}`,
        detail: trimmed,
        tone: severityLevel === 'CRITICAL' ? 'fire' : severityLevel === 'WARNING' ? 'warning' : 'police',
      });
      return { ok: true };
    },
    [addToast, currentUser.name, currentUser.role, state.incidents, state.session?.accessToken]
  );

  const updateIncidentLog: AegisContextValue['updateIncidentLog'] = useCallback(
    (logId, payload): ActionResult => {
      const target = state.logs.find((l) => l.id === logId);
      if (!target) return { ok: false, error: 'Log entry not found.' };
      const resolvedType = target.logType ?? (target.incidentId === 'ADVISORY' ? 'SAFETY_ADVISORY' : 'SYSTEM_AUDIT');
      if (resolvedType === 'SYSTEM_AUDIT') {
        const error = 'System audit log entries are locked and cannot be edited.';
        addToast({ title: 'Locked Audit Entry', detail: error, tone: 'fire' });
        return { ok: false, error };
      }
      const msg = payload.message.trim();
      if (!msg) return { ok: false, error: 'Log message cannot be empty.' };
      setState((prev) => ({
        ...prev,
        logs: prev.logs.map((l) =>
          l.id === logId
            ? {
                ...l,
                message: msg,
                severityLevel: payload.severityLevel,
                service: payload.service,
              }
            : l
        ),
      }));
      addToast({
        title: 'Log Entry Updated',
        detail: `${target.incidentId} timeline note updated.`,
        tone: 'hospital',
      });
      return { ok: true };
    },
    [addToast, state.logs]
  );

  const deleteIncidentLog = useCallback(
    (logId: string): ActionResult => {
      const target = state.logs.find((l) => l.id === logId);
      if (!target) return { ok: false, error: 'Log entry not found.' };
      const resolvedType = target.logType ?? (target.incidentId === 'ADVISORY' ? 'SAFETY_ADVISORY' : 'SYSTEM_AUDIT');
      if (resolvedType === 'SYSTEM_AUDIT') {
        const error = 'System audit log entries cannot be deleted.';
        addToast({ title: 'Locked Audit Entry', detail: error, tone: 'fire' });
        return { ok: false, error };
      }
      setState((prev) => ({
        ...prev,
        logs: prev.logs.filter((l) => l.id !== logId),
      }));
      addToast({
        title: 'Manual Log Removed',
        detail: `Entry ${logId} archived from timeline.`,
        tone: 'warning',
      });
      return { ok: true };
    },
    [addToast, state.logs]
  );

  const createDispatch: AegisContextValue['createDispatch'] = useCallback(
    ({ incidentId, unitCode, assignedTime, etaMinutes, notes, routeMode = 'Land' }): ActionResult => {
      const incident = state.incidents.find((i) => i.id === incidentId && !i.archived);
      const unit = state.units.find((u) => u.code === unitCode);
      if (!incident) {
        return { ok: false, error: 'Selected incident is unavailable or archived.' };
      }
      if (!unit) {
        return { ok: false, error: 'Selected unit not found.' };
      }
      const alreadyDispatched = state.dispatches.some(
        (d) => d.unitCode === unitCode && d.stage !== 'Completed'
      );
      if (unit.availability !== 'Available' || alreadyDispatched) {
        const error = `${unit.code} is currently ${alreadyDispatched ? 'assigned to an active dispatch' : unit.availability} and cannot be dispatched.`;
        addToast({ title: 'Unit Unavailable', detail: error, tone: 'fire' });
        return { ok: false, error };
      }

      const now = new Date();
      const dispatchId = createSafeId('DSP');
      const newDispatch: DispatchRecord = {
        id: dispatchId,
        unitCode,
        service: unit.service,
        incidentId,
        location: incident.location,
        assignedTime: assignedTime.includes('UTC')
          ? assignedTime
          : `${assignedTime} UTC`,
        createdAtIso: now.toISOString(),
        etaMinutes,
        stage: 'Assigned',
        routeMode,
        notes,
      };

      setState((prev) => ({
        ...prev,
        dispatches: [newDispatch, ...prev.dispatches],
        units: prev.units.map((u) =>
          u.code === unitCode ? { ...u, availability: 'Busy' } : u
        ),
        incidents: prev.incidents.map((inc) =>
          inc.id === incidentId && inc.status === 'Open'
            ? { ...inc, status: 'Dispatched' }
            : inc
        ),
        logs: [
          {
            id: createSafeId('LOG'),
            incidentId,
            timestamp: formatUtcTime(now),
            actor: currentUser.name,
            role: currentUser.role,
            service: unit.service,
            message: `${unitCode} dispatched to ${incident.location} (ETA ${etaMinutes}m).`,
          },
          ...prev.logs,
        ],
        audit: [
          {
            id: createSafeId('AUD'),
            timestamp: formatUtcTimestamp(now),
            createdAtIso: now.toISOString(),
            action: `Dispatched ${unitCode} to ${incidentId}`,
            service: unit.service,
            actor: currentUser.name,
            role: currentUser.role,
            outcome: 'Accepted',
          },
          ...prev.audit,
        ],
      }));

      if (isRemoteApiConfigured) {
        void dispatchesService
          .create(
            { incidentId, unitCode, assignedTime, etaMinutes, routeMode, notes },
            state.session?.accessToken
          )
          .then((remote) => {
            if (!remote?.id || remote.id === dispatchId) return;
            setState((prev) => ({
              ...prev,
              dispatches: prev.dispatches.map((d) =>
                d.id === dispatchId ? { ...newDispatch, ...remote, id: remote.id } : d
              ),
            }));
          })
          .catch((err) => {
            reportSyncFailure(`dispatch ${dispatchId}`, err);
          });
      }

      if (state.settings.audioAlerts) {
        playAlertTone('dispatch');
      }

      addToast({
        title: `Dispatched ${unitCode}`,
        detail: `Assigned to ${incidentId} · ETA ${etaMinutes} min`,
        tone: 'hospital',
      });
      return { ok: true };
    },
    [
      addToast,
      currentUser.name,
      currentUser.role,
      reportSyncFailure,
      state.dispatches,
      state.incidents,
      state.session?.accessToken,
      state.settings.audioAlerts,
      state.units,
    ]
  );

  const updateDispatch = useCallback(
    (dispatchId: string, payload: { etaMinutes: number; notes: string }): ActionResult => {
      const target = state.dispatches.find((d) => d.id === dispatchId);
      if (!target) return { ok: false, error: 'Dispatch record not found.' };
      const now = new Date();

      setState((prev) => ({
        ...prev,
        dispatches: prev.dispatches.map((d) =>
          d.id === dispatchId
            ? { ...d, etaMinutes: payload.etaMinutes, notes: payload.notes }
            : d
        ),
        logs: [
          {
            id: createSafeId('LOG'),
            incidentId: target.incidentId,
            timestamp: formatUtcTime(now),
            actor: currentUser.name,
            role: currentUser.role,
            service: target.service,
            message: `Updated ${target.unitCode} dispatch (ETA ${payload.etaMinutes}m)${
              payload.notes ? `: ${payload.notes}` : ''
            }.`,
          },
          ...prev.logs,
        ],
      }));

      if (isRemoteApiConfigured) {
        void dispatchesService
          .update(dispatchId, payload, state.session?.accessToken)
          .catch(() => {});
      }

      addToast({
        title: `Dispatch ${dispatchId} Updated`,
        detail: `ETA ${payload.etaMinutes} min`,
        tone: 'warning',
      });
      return { ok: true };
    },
    [addToast, currentUser.name, currentUser.role, state.dispatches, state.session?.accessToken]
  );

  const advanceDispatchStage = useCallback(
    (dispatchId: string) => {
      const target = state.dispatches.find((d) => d.id === dispatchId);
      if (!target) return;
      const idx = DISPATCH_STAGES.indexOf(target.stage);
      if (idx === -1 || idx >= DISPATCH_STAGES.length - 1) return;
      const nextStage = DISPATCH_STAGES[idx + 1];
      const now = new Date();

      setState((prev) => ({
        ...prev,
        dispatches: prev.dispatches.map((d) =>
          d.id === dispatchId
            ? {
                ...d,
                stage: nextStage,
                etaMinutes:
                  nextStage === 'On Scene' || nextStage === 'Completed'
                    ? 0
                    : d.etaMinutes,
              }
            : d
        ),
        units:
          nextStage === 'Completed'
            ? prev.units.map((u) =>
                u.code === target.unitCode ? { ...u, availability: 'Available' } : u
              )
            : prev.units,
        incidents:
          nextStage === 'On Scene'
            ? prev.incidents.map((inc) =>
                inc.id === target.incidentId ? { ...inc, status: 'On Scene' } : inc
              )
            : prev.incidents,
        logs: [
          {
            id: createSafeId('LOG'),
            incidentId: target.incidentId,
            timestamp: formatUtcTime(now),
            actor: target.unitCode,
            role: currentUser.role,
            service: target.service,
            message: `${target.unitCode} transitioned to ${nextStage} for ${target.incidentId}.`,
          },
          ...prev.logs,
        ],
      }));

      if (isRemoteApiConfigured) {
        void dispatchesService
          .updateStage(dispatchId, nextStage, state.session?.accessToken)
          .catch(() => {});
      }

      addToast({
        title: `${target.unitCode} → ${nextStage}`,
        detail: `${target.incidentId} · ${target.location}`,
        tone:
          nextStage === 'On Scene' || nextStage === 'Completed' ? 'hospital' : 'warning',
      });
    },
    [addToast, currentUser.role, state.dispatches, state.session?.accessToken]
  );

  const cancelDispatch = useCallback(
    (dispatchId: string) => {
      const target = state.dispatches.find((d) => d.id === dispatchId);
      if (!target) return;
      const now = new Date();

      setState((prev) => ({
        ...prev,
        dispatches: prev.dispatches.filter((d) => d.id !== dispatchId),
        units: prev.units.map((u) =>
          u.code === target.unitCode ? { ...u, availability: 'Available' } : u
        ),
        audit: [
          {
            id: createSafeId('AUD'),
            timestamp: formatUtcTimestamp(now),
            createdAtIso: now.toISOString(),
            action: `Cancelled dispatch ${dispatchId} for ${target.unitCode}`,
            service: target.service,
            actor: currentUser.name,
            role: currentUser.role,
            outcome: 'Cancelled',
          },
          ...prev.audit,
        ],
      }));

      if (isRemoteApiConfigured) {
        void dispatchesService.cancel(dispatchId, state.session?.accessToken).catch(() => {});
      }

      addToast({
        title: `Dispatch ${dispatchId} Cancelled`,
        detail: `${target.unitCode} returned to Available status.`,
        tone: 'fire',
      });
    },
    [addToast, currentUser.name, currentUser.role, state.dispatches, state.session?.accessToken]
  );

  const deleteDispatch = useCallback(
    (dispatchId: string): ActionResult => {
      const target = state.dispatches.find((d) => d.id === dispatchId);
      if (!target) return { ok: false, error: 'Dispatch record not found.' };
      const now = new Date();
      setState((prev) => ({
        ...prev,
        dispatches: prev.dispatches.filter((d) => d.id !== dispatchId),
        units:
          target.stage !== 'Completed'
            ? prev.units.map((u) =>
                u.code === target.unitCode ? { ...u, availability: 'Available' } : u
              )
            : prev.units,
        audit: [
          {
            id: createSafeId('AUD'),
            timestamp: formatUtcTimestamp(now),
            createdAtIso: now.toISOString(),
            action: `Archived/removed dispatch ${dispatchId} (${target.unitCode})`,
            service: target.service,
            actor: currentUser.name,
            role: currentUser.role,
            outcome: 'Completed',
          },
          ...prev.audit,
        ],
      }));
      addToast({
        title: `Dispatch ${dispatchId} Archived`,
        detail: 'Removed from active queue with audit log preserved.',
        tone: 'warning',
      });
      return { ok: true };
    },
    [addToast, currentUser.name, currentUser.role, state.dispatches]
  );

  const saveUnit: AegisContextValue['saveUnit'] = useCallback(
    (unit: ResponseUnit, originalCode?: string): ActionResult => {
      if (!canManageUnits(currentUser.role, unit.service)) {
        const error = `Role ${currentUser.role} can only manage units assigned to its own agency.`;
        addToast({ title: 'Permission Denied', detail: error, tone: 'fire' });
        return { ok: false, error };
      }
      const matchedStation = state.stations.find(
        (s) => s.name.toLowerCase() === unit.stationName.trim().toLowerCase()
      );
      if (matchedStation && matchedStation.service !== unit.service) {
        const error = `Incompatible station: ${matchedStation.name} serves ${matchedStation.service}, not ${unit.service}.`;
        addToast({ title: 'Validation Error', detail: error, tone: 'fire' });
        return { ok: false, error };
      }

      const targetKey = originalCode || unit.code;
      const previousUnit = state.units.find((u) => u.code === targetKey);
      if (
        previousUnit &&
        previousUnit.availability === 'Busy' &&
        unit.availability !== 'Busy' &&
        state.dispatches.some((d) => d.unitCode === targetKey && d.stage !== 'Completed')
      ) {
        const error = `${targetKey} is currently on an active dispatch. Complete or cancel the dispatch first.`;
        addToast({ title: 'Invalid Status Transition', detail: error, tone: 'fire' });
        return { ok: false, error };
      }

      const exists = Boolean(previousUnit);
      const coords =
        typeof unit.latitude === 'number' && typeof unit.longitude === 'number'
          ? latLngToGrid(unit.latitude, unit.longitude)
          : { mapX: unit.mapX, mapY: unit.mapY };
      const latLng =
        typeof unit.latitude === 'number' && typeof unit.longitude === 'number'
          ? { latitude: unit.latitude, longitude: unit.longitude }
          : gridToLatLng(coords.mapX, coords.mapY);
      const normalizedUnit: ResponseUnit = {
        ...unit,
        mapX: coords.mapX,
        mapY: coords.mapY,
        latitude: 'latitude' in latLng ? latLng.latitude : latLng.lat,
        longitude: 'longitude' in latLng ? latLng.longitude : latLng.lng,
      };

      setState((prev) => {
        if (exists) {
          return {
            ...prev,
            units: prev.units.map((u) => (u.code === targetKey ? normalizedUnit : u)),
          };
        }
        return {
          ...prev,
          units: [normalizedUnit, ...prev.units],
        };
      });

      if (isRemoteApiConfigured) {
        const token = state.session?.accessToken;
        void (exists
          ? unitsService.update(targetKey, normalizedUnit, token)
          : unitsService.create(normalizedUnit, token)
        ).catch(() => {
          setState((prev) => ({
            ...prev,
            units: previousUnit
              ? prev.units.map((u) => (u.code === normalizedUnit.code ? previousUnit : u))
              : prev.units.filter((u) => u.code !== normalizedUnit.code),
          }));
          setSyncError(`Failed to sync unit ${normalizedUnit.code} with backend; rolled back.`);
          addToast({
            title: 'Remote Sync Failed',
            detail: `Rolled back changes for unit ${normalizedUnit.code}.`,
            tone: 'fire',
          });
        });
      }

      addToast({
        title: `Unit ${normalizedUnit.code} Saved`,
        detail: `${normalizedUnit.vehicle} · ${normalizedUnit.availability}`,
        tone: 'hospital',
      });
      return { ok: true };
    },
    [
      addToast,
      currentUser.role,
      state.dispatches,
      state.session?.accessToken,
      state.stations,
      state.units,
    ]
  );

  const deleteUnit = useCallback(
    (code: string): ActionResult => {
      const target = state.units.find((u) => u.code === code);
      if (!target) return { ok: false, error: 'Unit not found.' };
      const hasActiveDispatch = state.dispatches.some(
        (d) => d.unitCode === code && d.stage !== 'Completed'
      );
      if (target.availability === 'Busy' || hasActiveDispatch) {
        const error = `${code} has an active dispatch. Complete or cancel it before retiring the unit.`;
        addToast({ title: 'Action Blocked', detail: error, tone: 'fire' });
        return { ok: false, error };
      }

      const now = new Date();
      setState((prev) => ({
        ...prev,
        units: prev.units.filter((u) => u.code !== code),
        audit: [
          {
            id: createSafeId('AUD'),
            timestamp: formatUtcTimestamp(now),
            createdAtIso: now.toISOString(),
            action: `Retired response unit ${code}`,
            service: target.service,
            actor: currentUser.name,
            role: currentUser.role,
            outcome: 'Cancelled',
          },
          ...prev.audit,
        ],
      }));

      if (isRemoteApiConfigured) {
        void unitsService.remove(code, state.session?.accessToken).catch(() => {});
      }

      addToast({
        title: `Unit ${code} Retired`,
        detail: 'Removed from active fleet directory.',
        tone: 'warning',
      });
      return { ok: true };
    },
    [
      addToast,
      currentUser.name,
      currentUser.role,
      state.dispatches,
      state.session?.accessToken,
      state.units,
    ]
  );

  const saveStation: AegisContextValue['saveStation'] = useCallback(
    (payload): ActionResult => {
      if (!canManageStations(currentUser.role)) {
        const error = 'Only Agency Leads or Administrators can modify stations.';
        addToast({ title: 'Permission Denied', detail: error, tone: 'fire' });
        return { ok: false, error };
      }

      const previousStation = payload.id
        ? state.stations.find((s) => s.id === payload.id)
        : undefined;
      const derivedGrid =
        typeof payload.latitude === 'number' && typeof payload.longitude === 'number'
          ? latLngToGrid(payload.latitude, payload.longitude)
          : undefined;
      const createdId = payload.id ?? createSafeId('STN');

      setState((prev) => {
        if (payload.id) {
          return {
            ...prev,
            stations: prev.stations.map((s) =>
              s.id === payload.id
                ? {
                    ...s,
                    ...payload,
                    ...(derivedGrid ?? {}),
                    id: s.id,
                  }
                : s
            ),
          };
        }
        const fallbackX = derivedGrid?.mapX ?? 25 + ((prev.stations.length * 15) % 60);
        const fallbackY = derivedGrid?.mapY ?? 20 + ((prev.stations.length * 17) % 60);
        const fallbackLatLng = gridToLatLng(fallbackX, fallbackY);
        const next: Station = {
          ...payload,
          id: createdId,
          mapX: fallbackX,
          mapY: fallbackY,
          latitude: payload.latitude ?? fallbackLatLng.lat,
          longitude: payload.longitude ?? fallbackLatLng.lng,
        };
        return { ...prev, stations: [next, ...prev.stations] };
      });

      if (isRemoteApiConfigured) {
        const token = state.session?.accessToken;
        void (payload.id
          ? stationsService.update(payload.id, payload, token)
          : stationsService.create(payload, token)
        ).catch(() => {
          setState((prev) => ({
            ...prev,
            stations: previousStation
              ? prev.stations.map((s) => (s.id === previousStation.id ? previousStation : s))
              : prev.stations.filter((s) => s.id !== createdId),
          }));
          setSyncError(`Failed to sync station ${payload.name}; rolled back.`);
          addToast({
            title: 'Remote Sync Failed',
            detail: `Could not persist ${payload.name} on backend.`,
            tone: 'fire',
          });
        });
      }

      addToast({
        title: 'Station Updated',
        detail: `${payload.name} (${payload.service})`,
        tone: 'police',
      });
      return { ok: true };
    },
    [addToast, currentUser.role, state.session?.accessToken, state.stations]
  );

  const deleteStation = useCallback(
    (id: string): ActionResult => {
      if (!canManageStations(currentUser.role)) {
        const error = 'Only Agency Leads or Administrators can remove stations.';
        addToast({ title: 'Permission Denied', detail: error, tone: 'fire' });
        return { ok: false, error };
      }
      const target = state.stations.find((s) => s.id === id);
      if (!target) return { ok: false, error: 'Station not found.' };
      const assignedUnits = state.units.filter(
        (u) => u.stationName.toLowerCase() === target.name.toLowerCase()
      );
      if (assignedUnits.length > 0) {
        const error = `${target.name} still has ${assignedUnits.length} assigned unit(s). Reassign them before removing the station.`;
        addToast({ title: 'Action Blocked', detail: error, tone: 'fire' });
        return { ok: false, error };
      }

      setState((prev) => ({
        ...prev,
        stations: prev.stations.filter((s) => s.id !== id),
      }));

      if (isRemoteApiConfigured) {
        void stationsService.remove(id, state.session?.accessToken).catch(() => {});
      }

      addToast({
        title: 'Station Removed',
        detail: `Facility ${target.name} removed from directory.`,
        tone: 'fire',
      });
      return { ok: true };
    },
    [addToast, currentUser.role, state.session?.accessToken, state.stations, state.units]
  );

  const saveCasualty: AegisContextValue['saveCasualty'] = useCallback(
    (payload): ActionResult => {
      if (payload.id) {
        const existing = state.casualties.find((c) => c.id === payload.id);
        if (existing && !isCareStageTransitionValid(existing.careStage, payload.careStage)) {
          const error = `Invalid care transition: cannot revert from ${existing.careStage} back to ${payload.careStage}.`;
          addToast({ title: 'Invalid Care Progression', detail: error, tone: 'fire' });
          return { ok: false, error };
        }
      }

      setState((prev) => {
        if (payload.id) {
          return {
            ...prev,
            casualties: prev.casualties.map((c) =>
              c.id === payload.id ? { ...c, ...payload, id: c.id } : c
            ),
          };
        }
        const next: Casualty = {
          ...payload,
          id: createSafeId('CAS'),
        };
        const stations = prev.stations.map((s) => {
          if (
            s.service === 'HOSPITAL' &&
            s.name.toLowerCase() === payload.hospital.toLowerCase()
          ) {
            return {
              ...s,
              capacityUsed: Math.min(s.capacityTotal, s.capacityUsed + 1),
            };
          }
          return s;
        });
        return { ...prev, casualties: [next, ...prev.casualties], stations };
      });

      if (isRemoteApiConfigured) {
        const token = state.session?.accessToken;
        void (payload.id
          ? casualtiesService.update(payload.id, payload, token)
          : casualtiesService.create(payload, token)
        ).catch(() => {});
      }

      addToast({
        title: 'Casualty Case Saved',
        detail: `${payload.patientName} · ${payload.triage}`,
        tone: payload.triage === 'Critical' ? 'fire' : 'warning',
      });
      return { ok: true };
    },
    [addToast, state.casualties, state.session?.accessToken]
  );

  const deleteCasualty = useCallback(
    (id: string): ActionResult => {
      if (!canDeleteCasualty(currentUser.role)) {
        const error = 'Only Admin or HospitalLead operators can archive/delete casualty records.';
        addToast({ title: 'Permission Denied', detail: error, tone: 'fire' });
        return { ok: false, error };
      }

      const target = state.casualties.find((c) => c.id === id);
      if (!target) return { ok: false, error: 'Casualty record not found.' };

      const now = new Date();
      setState((prev) => ({
        ...prev,
        casualties: prev.casualties.filter((c) => c.id !== id),
        audit: [
          {
            id: createSafeId('AUD'),
            timestamp: formatUtcTimestamp(now),
            createdAtIso: now.toISOString(),
            action: `Archived/removed casualty record ${id}`,
            service: 'HOSPITAL',
            actor: currentUser.name,
            role: currentUser.role,
            outcome: 'Cancelled',
          },
          ...prev.audit,
        ],
      }));

      if (isRemoteApiConfigured) {
        void casualtiesService.remove(id, state.session?.accessToken).catch(() => {});
      }

      addToast({
        title: `Casualty ${id} Removed`,
        detail: 'Record archived with audit trail preserved.',
        tone: 'fire',
      });
      return { ok: true };
    },
    [addToast, currentUser.name, currentUser.role, state.casualties, state.session?.accessToken]
  );

  const publishAdvisory: AegisContextValue['publishAdvisory'] = useCallback(
    (payload) => {
      const now = new Date();
      const adv: Advisory = {
        ...payload,
        id: createSafeId('ADV'),
        timestamp: formatUtcTime(now).slice(0, 5) + ' UTC',
      };
      setState((prev) => ({
        ...prev,
        advisories: [adv, ...prev.advisories],
        logs: [
          {
            id: createSafeId('LOG'),
            incidentId: 'ADVISORY',
            timestamp: formatUtcTime(now),
            actor: currentUser.name,
            role: currentUser.role,
            service: payload.service,
            logType: 'SAFETY_ADVISORY',
            severityLevel: payload.severity === 'Critical' ? 'CRITICAL' : 'WARNING',
            message: `Published ${payload.category ?? 'Public'} advisory: ${payload.title} — ${payload.message}`,
          },
          ...prev.logs,
        ],
      }));

      if (isRemoteApiConfigured) {
        void logsService
          .publishAdvisory(payload, state.session?.accessToken)
          .catch(() => {});
      }

      addToast({
        title: 'Safety Advisory Broadcast',
        detail: payload.title,
        tone: 'coastguard',
      });
    },
    [addToast, currentUser.name, currentUser.role, state.session?.accessToken]
  );

  const updateAdvisory: AegisContextValue['updateAdvisory'] = useCallback(
    (id, payload): ActionResult => {
      const target = state.advisories.find((a) => a.id === id);
      if (!target) return { ok: false, error: 'Advisory not found.' };
      setState((prev) => ({
        ...prev,
        advisories: prev.advisories.map((a) => (a.id === id ? { ...a, ...payload, id } : a)),
      }));
      addToast({
        title: 'Advisory Updated',
        detail: payload.title ?? target.title,
        tone: 'coastguard',
      });
      return { ok: true };
    },
    [addToast, state.advisories]
  );

  const deleteAdvisory = useCallback(
    (id: string) => {
      const target = state.advisories.find((a) => a.id === id);
      if (!target) return;
      const now = new Date();

      setState((prev) => ({
        ...prev,
        advisories: prev.advisories.filter((a) => a.id !== id),
        logs: [
          {
            id: createSafeId('LOG'),
            incidentId: 'ADVISORY',
            timestamp: formatUtcTime(now),
            actor: currentUser.name,
            role: currentUser.role,
            service: target.service,
            message: `Cleared safety advisory: ${target.title}.`,
          },
          ...prev.logs,
        ],
      }));

      if (isRemoteApiConfigured) {
        void logsService.removeAdvisory(id, state.session?.accessToken).catch(() => {});
      }

      addToast({
        title: 'Advisory Cleared',
        detail: target.title,
        tone: 'hospital',
      });
    },
    [addToast, currentUser.name, currentUser.role, state.advisories, state.session?.accessToken]
  );

  const updateUserRole = useCallback(
    (userId: string, role: UserRole): ActionResult => {
      if (!canManageUsers(currentUser.role)) {
        const error = 'Only Administrators can reassign operator roles.';
        addToast({ title: 'Permission Denied', detail: error, tone: 'fire' });
        return { ok: false, error };
      }
      const target = state.users.find((u) => u.id === userId);
      if (!target) {
        return { ok: false, error: 'Operator not found.' };
      }
      if (target.role === 'Admin' && target.active && role !== 'Admin') {
        const otherActiveAdmins = state.users.filter(
          (u) => u.role === 'Admin' && u.active && u.id !== userId
        ).length;
        if (otherActiveAdmins === 0) {
          const error = 'Cannot demote the last active Admin account.';
          addToast({ title: 'Action Blocked', detail: error, tone: 'warning' });
          return { ok: false, error };
        }
      }

      const nextServiceType = getUserServiceType(role);
      const now = new Date();
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, role, serviceType: nextServiceType } : u
        ),
        audit: [
          {
            id: createSafeId('AUD'),
            timestamp: formatUtcTimestamp(now),
            createdAtIso: now.toISOString(),
            action: `Changed role for ${target.email} to ${role}`,
            service: 'POLICE',
            actor: currentUser.name,
            role: currentUser.role,
            outcome: 'Completed',
          },
          ...prev.audit,
        ],
      }));

      if (isRemoteApiConfigured && state.session?.accessToken) {
        void usersService
          .updateRole(userId, role, state.session.accessToken)
          .then((updated) => {
            if (updated?.id) {
              setState((prev) => ({ ...prev, users: upsertById(prev.users, updated) }));
            }
          })
          .catch((err) => {
            setState((prev) => ({ ...prev, users: upsertById(prev.users, target) }));
            reportSyncFailure(`role update for ${target.email}`, err);
          });
      }

      addToast({
        title: 'Role Updated',
        detail: `${target.name} assigned role ${role}.`,
        tone: 'hospital',
      });
      return { ok: true };
    },
    [addToast, currentUser.name, currentUser.role, reportSyncFailure, state.session, state.users]
  );

  const toggleUserActive = useCallback(
    (userId: string): ActionResult => {
      if (!canManageUsers(currentUser.role)) {
        const error = 'Only Administrators can activate or suspend operator accounts.';
        addToast({ title: 'Permission Denied', detail: error, tone: 'fire' });
        return { ok: false, error };
      }
      if (userId === currentUser.id) {
        const error = 'You cannot suspend your own active operator session.';
        addToast({ title: 'Action Blocked', detail: error, tone: 'warning' });
        return { ok: false, error };
      }
      const target = state.users.find((u) => u.id === userId);
      if (!target) {
        return { ok: false, error: 'Operator not found.' };
      }
      const nextActive = !target.active;
      if (!nextActive && target.role === 'Admin' && target.active) {
        const otherActiveAdmins = state.users.filter(
          (u) => u.role === 'Admin' && u.active && u.id !== userId
        ).length;
        if (otherActiveAdmins === 0) {
          const error = 'Cannot deactivate the last active Admin account.';
          addToast({ title: 'Action Blocked', detail: error, tone: 'warning' });
          return { ok: false, error };
        }
      }

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, active: nextActive } : u
        ),
      }));

      if (isRemoteApiConfigured && state.session?.accessToken) {
        void usersService
          .toggleActive(userId, nextActive, state.session.accessToken)
          .then((updated) => {
            if (updated?.id) {
              setState((prev) => ({ ...prev, users: upsertById(prev.users, updated) }));
            }
          })
          .catch((err) => {
            setState((prev) => ({ ...prev, users: upsertById(prev.users, target) }));
            reportSyncFailure(`status toggle for ${target.email}`, err);
          });
      }

      return { ok: true };
    },
    [addToast, currentUser.id, currentUser.role, reportSyncFailure, state.session, state.users]
  );

  const updateOperatorDetails: AegisContextValue['updateOperatorDetails'] = useCallback(
    (userId, payload): ActionResult => {
      if (!canManageUsers(currentUser.role)) {
        const error = 'Only Administrators can edit operator records.';
        addToast({ title: 'Permission Denied', detail: error, tone: 'fire' });
        return { ok: false, error };
      }
      const target = state.users.find((u) => u.id === userId);
      if (!target) {
        return { ok: false, error: 'Operator not found.' };
      }
      const name = payload.name.trim();
      const sector = payload.sector.trim();
      const terminal = payload.terminal.trim();
      if (!name || !sector || !terminal) {
        return { ok: false, error: 'Name, sector, and terminal are required.' };
      }
      const now = new Date();
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, name, sector, terminal } : u
        ),
        audit: [
          {
            id: createSafeId('AUD'),
            timestamp: formatUtcTimestamp(now),
            createdAtIso: now.toISOString(),
            action: `Updated operator ${target.email} (${sector} · ${terminal})`,
            service: 'POLICE',
            actor: currentUser.name,
            role: currentUser.role,
            outcome: 'Completed',
          },
          ...prev.audit,
        ],
      }));
      if (isRemoteApiConfigured && state.session?.accessToken) {
        void usersService
          .updateUser(userId, { name, sector, terminal }, state.session.accessToken)
          .then((updated) => {
            if (updated?.id) {
              setState((prev) => ({ ...prev, users: upsertById(prev.users, updated) }));
            }
          })
          .catch((err) => {
            setState((prev) => ({ ...prev, users: upsertById(prev.users, target) }));
            reportSyncFailure(`operator update for ${target.email}`, err);
          });
      }
      addToast({
        title: 'Operator Updated',
        detail: `${name} assigned to ${sector} (${terminal}).`,
        tone: 'hospital',
      });
      return { ok: true };
    },
    [addToast, currentUser.name, currentUser.role, reportSyncFailure, state.session, state.users]
  );

  const deleteUser = useCallback(
    (userId: string): ActionResult => {
      if (!canManageUsers(currentUser.role)) {
        const error = 'Only Administrators can remove or deactivate operator accounts.';
        addToast({ title: 'Permission Denied', detail: error, tone: 'fire' });
        return { ok: false, error };
      }
      if (userId === currentUser.id) {
        const error = 'You cannot deactivate your own active operator account.';
        addToast({ title: 'Action Blocked', detail: error, tone: 'warning' });
        return { ok: false, error };
      }
      const target = state.users.find((u) => u.id === userId);
      if (!target) return { ok: false, error: 'Operator not found.' };
      if (target.role === 'Admin' && target.active) {
        const otherActiveAdmins = state.users.filter(
          (u) => u.role === 'Admin' && u.active && u.id !== userId
        ).length;
        if (otherActiveAdmins === 0) {
          const error = 'Cannot deactivate the last active Admin account.';
          addToast({ title: 'Action Blocked', detail: error, tone: 'warning' });
          return { ok: false, error };
        }
      }
      const now = new Date();
      // Controlled soft deactivation preserves referential integrity with incidents and logs
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, active: false } : u)),
        audit: [
          {
            id: createSafeId('AUD'),
            timestamp: formatUtcTimestamp(now),
            createdAtIso: now.toISOString(),
            action: `Deactivated operator account ${target.email}`,
            service: 'POLICE',
            actor: currentUser.name,
            role: currentUser.role,
            outcome: 'Cancelled',
          },
          ...prev.audit,
        ],
      }));
      if (isRemoteApiConfigured && state.session?.accessToken) {
        void usersService
          .deleteUser(userId, state.session.accessToken)
          .then((updated) => {
            if (updated && typeof updated === 'object' && 'id' in updated) {
              setState((prev) => ({ ...prev, users: upsertById(prev.users, updated) }));
            }
          })
          .catch((err) => {
            setState((prev) => ({ ...prev, users: upsertById(prev.users, target) }));
            reportSyncFailure(`deactivation for ${target.email}`, err);
          });
      }
      addToast({
        title: 'Operator Deactivated',
        detail: `${target.name} has been deactivated and blocked from protected APIs.`,
        tone: 'warning',
      });
      return { ok: true };
    },
    [
      addToast,
      currentUser.id,
      currentUser.name,
      currentUser.role,
      reportSyncFailure,
      state.session,
      state.users,
    ]
  );

  const saveSector: AegisContextValue['saveSector'] = useCallback(
    (payload): ActionResult => {
      if (!canManageStations(currentUser.role)) {
        const error = 'Only Agency Leads or Administrators can configure sectors.';
        addToast({ title: 'Permission Denied', detail: error, tone: 'fire' });
        return { ok: false, error };
      }
      const code = payload.code.trim().toUpperCase();
      const name = payload.name.trim();
      if (!code || !name) {
        return { ok: false, error: 'Sector code and name are required.' };
      }
      setState((prev) => {
        if (payload.id) {
          return {
            ...prev,
            sectors: prev.sectors.map((s) =>
              s.id === payload.id ? { ...s, ...payload, code, name, id: s.id } : s
            ),
          };
        }
        const next: SectorZone = {
          ...payload,
          id: createSafeId('SEC'),
          code,
          name,
        };
        return { ...prev, sectors: [next, ...prev.sectors] };
      });
      addToast({
        title: 'Sector Saved',
        detail: `${code} · ${name}`,
        tone: 'hospital',
      });
      return { ok: true };
    },
    [addToast, currentUser.role]
  );

  const updateProfile = useCallback(
    (payload: { name: string; sector: string; terminal?: string }): ActionResult => {
      const name = payload.name.trim();
      const sector = payload.sector.trim();
      const terminal = payload.terminal?.trim();
      if (!name || !sector) {
        return { ok: false, error: 'Name and sector are required.' };
      }
      const prevUser = currentUser;
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? { ...u, name, sector, ...(terminal ? { terminal } : {}) }
            : u
        ),
      }));
      if (isRemoteApiConfigured && state.session?.accessToken) {
        void usersService
          .updateProfile(
            { name, sector, ...(terminal ? { terminal } : {}) },
            state.session.accessToken
          )
          .then((updated) => {
            if (updated?.id) {
              setState((prev) => ({ ...prev, users: upsertById(prev.users, updated) }));
            }
          })
          .catch((err) => {
            setState((prev) => ({ ...prev, users: upsertById(prev.users, prevUser) }));
            reportSyncFailure('profile update', err);
          });
      }
      addToast({
        title: 'Profile Updated',
        detail: `${name} · ${sector}`,
        tone: 'hospital',
      });
      return { ok: true };
    },
    [addToast, currentUser, reportSyncFailure, state.session?.accessToken]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<ActionResult> => {
      if (newPassword.length < 8) {
        return { ok: false, error: 'New password must be at least 8 characters.' };
      }
      if (isRemoteApiConfigured && state.session?.accessToken) {
        try {
          const res = await usersService.changePassword(
            { currentPassword, newPassword },
            state.session.accessToken
          );
          setState((prev) => ({
            ...prev,
            users: res.user?.id ? upsertById(prev.users, res.user) : prev.users,
            session: res.session ?? prev.session,
          }));
          addToast({
            title: 'Password Updated',
            detail: 'Your operator password has been rotated and old tokens revoked.',
            tone: 'hospital',
          });
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Could not update password.',
          };
        }
      }
      const ok = await verifyCredential(currentPassword, currentUser.passwordDigest);
      if (!ok) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
      const passwordDigest = await digestCredential(newPassword);
      const now = new Date();
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id ? { ...u, passwordDigest } : u
        ),
        audit: [
          {
            id: createSafeId('AUD'),
            timestamp: formatUtcTimestamp(now),
            createdAtIso: now.toISOString(),
            action: `Operator ${currentUser.name} updated passcode`,
            service: 'POLICE',
            actor: currentUser.name,
            role: currentUser.role,
            outcome: 'Completed',
          },
          ...prev.audit,
        ],
      }));
      addToast({
        title: 'Passcode Updated',
        detail: 'Your operator credential has been updated.',
        tone: 'hospital',
      });
      return { ok: true };
    },
    [
      addToast,
      currentUser.id,
      currentUser.name,
      currentUser.passwordDigest,
      currentUser.role,
      state.session?.accessToken,
    ]
  );

  const resetOperatorPassword = useCallback(
    async (email: string, newPassword: string): Promise<ActionResult> => {
      const normalized = email.trim().toLowerCase();
      const match = state.users.find((u) => u.email.toLowerCase() === normalized);
      if (!match) {
        return { ok: false, error: 'No operator account found for that email.' };
      }
      if (newPassword.length < 8) {
        return { ok: false, error: 'New passcode must be at least 8 characters.' };
      }
      const passwordDigest = await digestCredential(newPassword);
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === match.id ? { ...u, passwordDigest } : u
        ),
      }));
      addToast({
        title: 'Passcode Reset',
        detail: `Updated credential for ${match.email}.`,
        tone: 'hospital',
      });
      return { ok: true };
    },
    [addToast, state.users]
  );

  const refreshSession = useCallback(() => {
    if (isRemoteApiConfigured && state.session?.accessToken) {
      void usersService
        .refreshSession(state.session.accessToken)
        .then((res) => {
          setState((prev) => ({
            ...prev,
            users: res.user?.id ? upsertById(prev.users, res.user) : prev.users,
            session: res.session ?? prev.session,
          }));
          addToast({
            title: 'Session Extended',
            detail: 'Access token renewed via backend API for 8 hours.',
            tone: 'hospital',
          });
        })
        .catch((err) => {
          reportSyncFailure('session renewal', err);
        });
      return;
    }
    setState((prev) => {
      if (!prev.session) return prev;
      const now = new Date();
      const expires = new Date(now.getTime() + 8 * 60 * 60 * 1000);
      return {
        ...prev,
        session: {
          ...prev.session,
          accessToken: buildClientJwtPlaceholder(currentUser, prev.session.sessionId),
          expiresAt: expires.toISOString(),
        },
      };
    });
    addToast({
      title: 'Session Extended',
      detail: 'Access token renewed for 8 hours.',
      tone: 'hospital',
    });
  }, [addToast, currentUser, reportSyncFailure, state.session?.accessToken]);

  const registerUser: AegisContextValue['registerUser'] = useCallback(
    async ({ name, username, email, role, password, sector, terminal, autoSignIn = true }) => {
      const normalizedEmail = email.trim().toLowerCase();
      if (!autoSignIn && !canManageUsers(currentUser.role)) {
        return { ok: false, error: 'Only Administrators can provision new operators.' };
      }
      if (autoSignIn && role === 'Admin') {
        return {
          ok: false,
          error: 'Administrator role cannot be self-assigned during public registration.',
        };
      }
      const cleanUsername =
        username?.trim().toLowerCase() || normalizedEmail.split('@')[0] || 'operator';

      if (isRemoteApiConfigured) {
        if (!password || password.length < 8) {
          return { ok: false, error: 'Password must be at least 8 characters.' };
        }
        try {
          if (!autoSignIn && state.session?.accessToken) {
            const created = await usersService.createUser(
              {
                name: name.trim(),
                username: cleanUsername,
                email: email.trim(),
                password,
                role,
                sector: sector?.trim(),
                terminal: terminal?.trim(),
              },
              state.session.accessToken
            );
            const remoteUser: OperatorUser = {
              ...created,
              id: created.id,
              username: created.username ?? cleanUsername,
              serviceType: created.serviceType ?? getUserServiceType(created.role),
            };
            setState((prev) => ({
              ...prev,
              users: upsertById(prev.users, remoteUser),
            }));
            return { ok: true, user: remoteUser };
          }

          const remote = await usersService.register({
            name: name.trim(),
            username: cleanUsername,
            email: email.trim(),
            password,
            role,
            sector: sector?.trim(),
            terminal: terminal?.trim(),
          });
          const remoteUser: OperatorUser = {
            ...remote.user,
            id: remote.user.id,
            username: remote.user.username ?? cleanUsername,
            serviceType: remote.user.serviceType ?? getUserServiceType(remote.user.role),
          };
          setState((prev) => ({
            ...prev,
            users: upsertById(prev.users, remoteUser),
            currentUserId: autoSignIn ? remoteUser.id : prev.currentUserId,
            session: autoSignIn ? remote.session : prev.session,
          }));
          return { ok: true, user: remoteUser };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Registration failed.',
          };
        }
      }

      if (state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
        return { ok: false, error: 'An operator with this email already exists.' };
      }
      if (state.users.some((u) => (u.username ?? '').toLowerCase() === cleanUsername)) {
        return { ok: false, error: 'That username is already in use.' };
      }

      const passwordDigest = password ? await digestCredential(password) : undefined;
      const now = new Date();
      const expires = new Date(now.getTime() + 8 * 60 * 60 * 1000);
      const newUser: OperatorUser = {
        id: createSafeId('USR'),
        name: name.trim(),
        username: cleanUsername,
        email: email.trim(),
        role,
        serviceType: getUserServiceType(role),
        active: true,
        sector: sector?.trim() || 'Central Command Sector · Multi-Agency Operations',
        terminal: terminal?.trim() || `CMD-DESK-${Math.floor(10 + Math.random() * 80)} (Local Session)`,
        passwordDigest,
      };
      const sessionId = createSafeId('SES');

      setState((prev) => ({
        ...prev,
        users: [newUser, ...prev.users],
        currentUserId: autoSignIn ? newUser.id : prev.currentUserId,
        session: autoSignIn
          ? {
              sessionId,
              userId: newUser.id,
              accessToken: buildClientJwtPlaceholder(newUser, sessionId),
              signedInAt: now.toISOString(),
              expiresAt: expires.toISOString(),
            }
          : prev.session,
        audit: [
          {
            id: createSafeId('AUD'),
            timestamp: formatUtcTimestamp(now),
            createdAtIso: now.toISOString(),
            action: `Registered operator ${newUser.name} (${newUser.role})`,
            service: 'POLICE',
            actor: autoSignIn ? newUser.name : currentUser.name,
            role: autoSignIn ? newUser.role : currentUser.role,
            outcome: 'Accepted',
          },
          ...prev.audit,
        ],
      }));

      return { ok: true, user: newUser };
    },
    [currentUser.name, currentUser.role, state.session?.accessToken, state.users]
  );

  const signInWithCredentials = useCallback(
    async (email: string, password: string): Promise<ActionResult> => {
      if (isRemoteApiConfigured) {
        try {
          const remote = await usersService.login({ email: email.trim(), password });
          const remoteUser: OperatorUser = {
            ...remote.user,
            id: remote.user.id,
            serviceType: remote.user.serviceType ?? getUserServiceType(remote.user.role),
          };
          setState((prev) => ({
            ...prev,
            users: upsertById(prev.users, remoteUser),
            currentUserId: remoteUser.id,
            session: remote.session,
          }));
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : 'Authentication failed.',
          };
        }
      }

      const normalizedEmail = email.trim().toLowerCase();
      const match = state.users.find(
        (u) => u.email.toLowerCase() === normalizedEmail
      );
      if (!match) {
        return { ok: false, error: 'No operator credential found for that email address.' };
      }
      if (!match.active) {
        return {
          ok: false,
          error: 'This operator account is suspended. Contact a Command Administrator.',
        };
      }
      const valid = await verifyCredential(password, match.passwordDigest);
      if (!valid) {
        return {
          ok: false,
          error: 'Invalid password. Demo operators use passcode "aegis-sim-2026".',
        };
      }

      const now = new Date();
      const expires = new Date(now.getTime() + 8 * 60 * 60 * 1000);
      const sessionId = createSafeId('SES');
      const nextSession: AuthSession = {
        sessionId,
        userId: match.id,
        accessToken: buildClientJwtPlaceholder(match, sessionId),
        signedInAt: now.toISOString(),
        expiresAt: expires.toISOString(),
      };

      setState((prev) => ({
        ...prev,
        currentUserId: match.id,
        session: nextSession,
        audit: [
          {
            id: createSafeId('AUD'),
            timestamp: formatUtcTimestamp(now),
            createdAtIso: now.toISOString(),
            action: `Operator ${match.name} signed in (${nextSession.sessionId})`,
            service: 'POLICE',
            actor: match.name,
            role: match.role,
            outcome: 'Accepted',
          },
          ...prev.audit,
        ],
      }));

      return { ok: true };
    },
    [state.users]
  );

  const signOut = useCallback(() => {
    const token = state.session?.accessToken;
    if (isRemoteApiConfigured && token) {
      void usersService.logout(token).catch(() => {});
    }
    const now = new Date();
    setState((prev) => ({
      ...prev,
      session: null,
      audit: prev.session
        ? [
            {
              id: createSafeId('AUD'),
              timestamp: formatUtcTimestamp(now),
              createdAtIso: now.toISOString(),
              action: `Operator ${currentUser.name} signed out`,
              service: 'POLICE',
              actor: currentUser.name,
              role: currentUser.role,
              outcome: 'Completed',
            },
            ...prev.audit,
          ]
        : prev.audit,
    }));
  }, [currentUser.name, currentUser.role, state.session?.accessToken]);

  const updateSettings = useCallback((next: ConsoleSettings) => {
    setState((prev) => ({ ...prev, settings: next }));
  }, []);

  const resetDemoData = useCallback((): ActionResult => {
    if (!canResetSystemData(currentUser.role)) {
      const error = 'Only Administrators can reset simulation state.';
      addToast({ title: 'Permission Denied', detail: error, tone: 'fire' });
      return { ok: false, error };
    }
    localStorage.removeItem(STORAGE_KEY);
    const baseline = buildBaselineState();
    const now = new Date();
    const sessionId = createSafeId('SES');
    setState({
      ...baseline,
      currentUserId: currentUser.id,
      session: {
        sessionId,
        userId: currentUser.id,
        accessToken: buildClientJwtPlaceholder(currentUser, sessionId),
        signedInAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString(),
      },
    });
    addToast({
      title: 'Simulation Reset',
      detail: 'All ESMS Sim v2.4 records restored to baseline.',
      tone: 'hospital',
    });
    return { ok: true };
  }, [addToast, currentUser]);

  return (
    <AegisContext.Provider
      value={{
        ...state,
        currentUser,
        isAuthenticated,
        sessionExpiringSoon,
        isHydratingRemote,
        syncError,
        retryRemoteSync,
        wsLive,
        toasts,
        toggleWsLive,
        dismissToast,
        addToast,
        saveIncident,
        archiveIncident,
        restoreIncident,
        deleteIncident,
        addIncidentLog,
        updateIncidentLog,
        deleteIncidentLog,
        createDispatch,
        updateDispatch,
        advanceDispatchStage,
        cancelDispatch,
        deleteDispatch,
        saveUnit,
        deleteUnit,
        saveStation,
        deleteStation,
        saveCasualty,
        deleteCasualty,
        publishAdvisory,
        updateAdvisory,
        deleteAdvisory,
        updateUserRole,
        toggleUserActive,
        updateOperatorDetails,
        deleteUser,
        saveSector,
        updateProfile,
        changePassword,
        resetOperatorPassword,
        refreshSession,
        registerUser,
        signInWithCredentials,
        signOut,
        updateSettings,
        resetDemoData,
      }}
    >
      {children}
    </AegisContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAegis(): AegisContextValue {
  const ctx = useContext(AegisContext);
  if (!ctx) {
    throw new Error('useAegis must be used within AegisProvider');
  }
  return ctx;
}
