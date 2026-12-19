import { describe, expect, it } from 'vitest';
import { DEMO_OPERATOR_PASSCODE, digestCredential, verifyCredential } from '../auth';
import {
  computeGridEtaMinutes,
  getLifecycleBadgeClass,
  gridToLatLng,
  latLngToGrid,
  sanitizeCsvCell,
} from '../badges';
import { formatCommandClock } from '../theme';
import {
  canArchiveIncidents,
  canManageStations,
  canManageUsers,
  canResetSystemData,
  canViewFullPatientPii,
  maskPatientName,
} from '../rbac';

describe('RBAC permissions', () => {
  it('enforces Admin-only user and system reset privileges', () => {
    expect(canManageUsers('Admin')).toBe(true);
    expect(canManageUsers('Dispatcher')).toBe(false);
    expect(canResetSystemData('Admin')).toBe(true);
    expect(canResetSystemData('FireLead')).toBe(false);
  });

  it('masks casualty PII for non-medical/non-dispatcher roles', () => {
    expect(canViewFullPatientPii('HospitalLead')).toBe(true);
    expect(canViewFullPatientPii('Dispatcher')).toBe(true);
    expect(canViewFullPatientPii('PoliceLead')).toBe(false);
    expect(maskPatientName('Jordan Vance', 'PoliceLead')).toBe('J**** V****');
    expect(maskPatientName('Jordan Vance', 'HospitalLead')).toBe('Jordan Vance');
  });

  it('grants station & archive permissions accurately', () => {
    expect(canManageStations('CoastGuardLead')).toBe(true);
    expect(canArchiveIncidents('Admin')).toBe(true);
    expect(canArchiveIncidents('PoliceLead')).toBe(true);
    expect(canArchiveIncidents('Dispatcher')).toBe(false);
  });
});

describe('Security, ETA, and GIS coordinate helpers', () => {
  it('neutralizes CSV formula injection and escapes double quotes', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('+1-555-0199')).toBe('"\'+1-555-0199"');
    expect(sanitizeCsvCell('Harbor Pier 4')).toBe('"Harbor Pier 4"');
  });

  it('computes bounded dispatch ETA from grid coordinates', () => {
    expect(computeGridEtaMinutes(20, 20, 20, 20)).toBe(2);
    expect(computeGridEtaMinutes(10, 10, 80, 90)).toBeGreaterThan(15);
  });

  it('round-trips map grid percentages and Colombo Metro coordinates', () => {
    const { lat, lng } = gridToLatLng(50, 50);
    expect(lat).toBeCloseTo(6.92, 2);
    expect(lng).toBeCloseTo(79.86, 2);

    const grid = latLngToGrid(lat, lng);
    expect(grid.mapX).toBe(50);
    expect(grid.mapY).toBe(50);
  });

  it('digests and verifies operator credentials cleanly', async () => {
    expect(await verifyCredential(DEMO_OPERATOR_PASSCODE)).toBe(true);
    expect(await verifyCredential('wrong-passcode')).toBe(false);

    const customDigest = await digestCredential('command-999');
    expect(await verifyCredential('command-999', customDigest)).toBe(true);
    expect(await verifyCredential('command-000', customDigest)).toBe(false);
  });

  it('formats command clock in UTC and Sri Lanka LKT (GMT+5:30) and styles On Hold lifecycle', () => {
    const sample = new Date('2026-12-17T12:00:00.000Z');
    expect(formatCommandClock(sample, 'UTC')).toBe('12:00:00 UTC');
    expect(formatCommandClock(sample, 'LKT')).toBe('17:30:00 LKT');
    expect(getLifecycleBadgeClass('On Hold')).toContain('border-warning');
  });
});
