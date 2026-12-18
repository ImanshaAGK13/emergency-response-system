import type { ServiceType, UserRole } from '../types/aegis';

export function canManageUsers(role: UserRole): boolean {
  return role === 'Admin';
}

export function canResetSystemData(role: UserRole): boolean {
  return role === 'Admin';
}

export function canArchiveIncidents(role: UserRole): boolean {
  return (
    role === 'Admin' ||
    role === 'PoliceLead' ||
    role === 'FireLead' ||
    role === 'HospitalLead' ||
    role === 'CoastGuardLead'
  );
}

export function canManageStations(role: UserRole): boolean {
  return (
    role === 'Admin' ||
    role === 'PoliceLead' ||
    role === 'FireLead' ||
    role === 'HospitalLead' ||
    role === 'CoastGuardLead'
  );
}

export function canViewFullPatientPii(role: UserRole): boolean {
  return role === 'Admin' || role === 'Dispatcher' || role === 'HospitalLead';
}

export function maskPatientName(name: string, role: UserRole): string {
  if (canViewFullPatientPii(role)) return name;
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => (part.length <= 1 ? part : `${part[0]}${'*'.repeat(Math.min(4, part.length - 1))}`))
    .join(' ');
}

export function getLeadServiceForRole(role: UserRole): ServiceType | null {
  switch (role) {
    case 'PoliceLead':
      return 'POLICE';
    case 'FireLead':
      return 'FIRE';
    case 'HospitalLead':
      return 'HOSPITAL';
    case 'CoastGuardLead':
      return 'COAST_GUARD';
    default:
      return null;
  }
}

export function getUserServiceType(role: UserRole): ServiceType | 'ALL' {
  return getLeadServiceForRole(role) ?? 'ALL';
}

export function canManageUnits(role: UserRole, targetService?: ServiceType): boolean {
  if (role === 'Admin') return true;
  const leadSvc = getLeadServiceForRole(role);
  if (!leadSvc) return false;
  return !targetService || leadSvc === targetService;
}

export function canDeleteCasualty(role: UserRole): boolean {
  return role === 'Admin' || role === 'HospitalLead';
}

export function getRolePermissionSummary(role: UserRole): string[] {
  const base = ['View Live Tactical Map & Logs', 'Log & Update Incidents', 'Dispatch Response Units'];
  if (canViewFullPatientPii(role)) {
    base.push('View Full Casualty / Patient PHI');
  } else {
    base.push('Restricted Casualty View (Patient Names Masked)');
  }
  if (canArchiveIncidents(role)) {
    base.push('Archive / Restore Incident Records');
  }
  if (canManageStations(role)) {
    base.push('Manage Stations & Facility Capacity');
  }
  if (canManageUsers(role)) {
    base.push('Manage Operator Roles, Accounts & System Reset');
  }
  return base;
}
