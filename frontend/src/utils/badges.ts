import type {
  CareStage,
  DispatchStage,
  IncidentLifecycle,
  ServiceType,
  Severity,
  TriageLevel,
  UnitAvailability,
} from '../types/aegis';

export function getServiceBadgeClass(service: ServiceType): string {
  switch (service) {
    case 'FIRE':
      return 'bg-fire-container text-on-fire-container border border-fire/30';
    case 'HOSPITAL':
      return 'bg-hospital-container text-on-hospital-container border border-hospital/30';
    case 'COAST_GUARD':
      return 'bg-coastguard-container text-on-coastguard-container border border-coastguard/30';
    case 'POLICE':
      return 'bg-police-container text-on-police-container border border-outline-variant';
  }
}

export function getServiceDotClass(service: ServiceType): string {
  switch (service) {
    case 'FIRE':
      return 'bg-fire';
    case 'HOSPITAL':
      return 'bg-hospital';
    case 'COAST_GUARD':
      return 'bg-coastguard';
    case 'POLICE':
      return 'bg-police';
  }
}

export function getSeverityBadgeClass(severity: Severity): string {
  switch (severity) {
    case 'Critical':
      return 'bg-fire-container text-on-fire-container border border-fire/30';
    case 'High':
    case 'Medium':
      return 'bg-warning-container text-on-warning-container border border-warning/30';
    case 'Low':
      return 'bg-surface-container-highest text-on-surface border border-outline-variant';
  }
}

export function getLifecycleBadgeClass(status: IncidentLifecycle): string {
  switch (status) {
    case 'On Scene':
    case 'Resolved':
      return 'bg-hospital-container text-on-hospital-container border border-hospital/30';
    case 'Dispatched':
      return 'bg-warning-container text-on-warning-container border border-warning/30';
    case 'On Hold':
      return 'bg-police-container text-on-police-container border border-warning/50';
    case 'Open':
      return 'bg-surface-container-highest text-on-surface border border-outline-variant';
  }
}

export function getStageBadgeClass(stage: DispatchStage): string {
  switch (stage) {
    case 'Assigned':
      return 'bg-surface-container-highest text-on-surface border border-outline-variant';
    case 'Accepted':
      return 'bg-police-container text-on-police-container border border-outline-variant';
    case 'En Route':
      return 'bg-warning-container text-on-warning-container border border-warning/30';
    case 'On Scene':
      return 'bg-hospital-container text-on-hospital-container border border-hospital/30';
    case 'Completed':
      return 'bg-surface-container-highest text-on-surface-variant border border-outline';
  }
}

export function getAvailabilityBadgeClass(availability: UnitAvailability): string {
  switch (availability) {
    case 'Available':
      return 'bg-hospital-container text-on-hospital-container border border-hospital/30';
    case 'Busy':
      return 'bg-warning-container text-on-warning-container border border-warning/30';
    case 'Maintenance':
      return 'bg-fire-container text-on-fire-container border border-fire/30';
    case 'Offline':
      return 'bg-surface-container-highest text-on-surface-variant border border-outline';
  }
}

export function getTriageBadgeClass(triage: TriageLevel): string {
  switch (triage) {
    case 'Critical':
      return 'bg-fire-container text-on-fire-container border border-fire/30';
    case 'Urgent':
    case 'Moderate':
      return 'bg-warning-container text-on-warning-container border border-warning/30';
    case 'Minor':
      return 'bg-hospital-container text-on-hospital-container border border-hospital/30';
    case 'Deceased':
      return 'bg-surface-container-highest text-on-surface-variant border border-outline-variant';
  }
}

export const CARE_STAGE_ORDER: CareStage[] = [
  'ON_SCENE',
  'IN_TRANSIT',
  'ADMITTED',
  'STABILIZED',
  'DISCHARGED',
];

export function isCareStageTransitionValid(prevStage?: CareStage, nextStage?: CareStage): boolean {
  if (!prevStage || !nextStage) return true;
  const prevIdx = CARE_STAGE_ORDER.indexOf(prevStage);
  const nextIdx = CARE_STAGE_ORDER.indexOf(nextStage);
  if (prevIdx === -1 || nextIdx === -1) return true;
  return nextIdx >= prevIdx;
}

export function computeCoordEtaMinutes(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const km = 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
  return Math.max(2, Math.min(45, Math.round(km * 1.6 + 2)));
}

export function formatUtcTime(date = new Date()): string {
  return date.toISOString().slice(11, 19) + ' UTC';
}

export function formatUtcTimestamp(date = new Date()): string {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

export function getDensityCellClass(density: 'Compact' | 'Standard' | 'Comfortable'): string {
  switch (density) {
    case 'Compact':
      return 'px-gutter-md py-2';
    case 'Comfortable':
      return 'px-gutter-md py-4';
    case 'Standard':
    default:
      return 'px-gutter-md py-3.5';
  }
}

export function createSafeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  }
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) and escapes quotes.
 */
export function sanitizeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function computeGridEtaMinutes(x1: number, y1: number, x2: number, y2: number): number {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  return Math.max(2, Math.min(45, Math.round(dist * 0.25 + 2)));
}

export function formatElapsedSince(isoOrUtc?: string, nowMs = Date.now()): string | null {
  if (!isoOrUtc) return null;
  const parsed = Date.parse(isoOrUtc);
  if (Number.isNaN(parsed)) return null;
  const diffSec = Math.max(0, Math.floor((nowMs - parsed) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    return `${hrs}h ${String(mins % 60).padStart(2, '0')}m`;
  }
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

// Colombo Metro & Harbor Coast reference bounds (Sri Lanka)
const LAT_MAX = 6.995;
const LAT_MIN = 6.845;
const LNG_MIN = 79.790;
const LNG_MAX = 79.930;

export function gridToLatLng(mapX: number, mapY: number): { lat: number; lng: number } {
  const xNorm = Math.max(0, Math.min(1, mapX / 100));
  const yNorm = Math.max(0, Math.min(1, mapY / 100));
  const lat = Number((LAT_MAX - yNorm * (LAT_MAX - LAT_MIN)).toFixed(5));
  const lng = Number((LNG_MIN + xNorm * (LNG_MAX - LNG_MIN)).toFixed(5));
  return { lat, lng };
}

export function latLngToGrid(lat: number, lng: number): { mapX: number; mapY: number } {
  const xNorm = (lng - LNG_MIN) / (LNG_MAX - LNG_MIN);
  const yNorm = (LAT_MAX - lat) / (LAT_MAX - LAT_MIN);
  return {
    mapX: Math.round(Math.max(5, Math.min(95, xNorm * 100))),
    mapY: Math.round(Math.max(5, Math.min(95, yNorm * 100))),
  };
}
