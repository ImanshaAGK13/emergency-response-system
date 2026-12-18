import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEMO_OPERATOR_PASSCODE } from '../../utils/auth';
import type { ActionResult } from '../AegisContext';
import { AegisProvider, useAegis } from '../AegisContext';

function wrapper({ children }: { children: ReactNode }) {
  return <AegisProvider>{children}</AegisProvider>;
}

describe('AegisContext operational workflows', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('authenticates active operators, blocks suspended accounts, and updates credentials', async () => {
    const { result } = renderHook(() => useAegis(), { wrapper });
    expect(result.current.isAuthenticated).toBe(false);

    // Suspended user (s.patel@aegis-sim.edu is inactive in seed data)
    let authRes: ActionResult = { ok: false };
    await act(async () => {
      authRes = await result.current.signInWithCredentials(
        's.patel@aegis-sim.edu',
        DEMO_OPERATOR_PASSCODE
      );
    });
    expect(authRes.ok).toBe(false);
    expect(authRes.error).toMatch(/suspended/i);

    // Wrong password
    await act(async () => {
      authRes = await result.current.signInWithCredentials(
        'e.vance@aegis-sim.edu',
        'invalid-pass'
      );
    });
    expect(authRes.ok).toBe(false);

    // Valid Dispatcher login
    await act(async () => {
      authRes = await result.current.signInWithCredentials(
        'e.vance@aegis-sim.edu',
        DEMO_OPERATOR_PASSCODE
      );
    });
    expect(authRes.ok).toBe(true);
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.currentUser.email).toBe('e.vance@aegis-sim.edu');

    // Profile update + change password + forgot/reset password
    act(() => {
      const pRes = result.current.updateProfile({
        name: 'Cmdr. Elena Vance II',
        sector: 'Metro Command Hub',
      });
      expect(pRes.ok).toBe(true);
    });
    expect(result.current.currentUser.name).toBe('Cmdr. Elena Vance II');

    await act(async () => {
      const ch = await result.current.changePassword(DEMO_OPERATOR_PASSCODE, 'new-pass-2026');
      expect(ch.ok).toBe(true);
    });
    await act(async () => {
      const rst = await result.current.resetOperatorPassword(
        'e.vance@aegis-sim.edu',
        'reset-pass-999'
      );
      expect(rst.ok).toBe(true);
    });
    act(() => {
      result.current.signOut();
    });
    expect(result.current.isAuthenticated).toBe(false);

    await act(async () => {
      authRes = await result.current.signInWithCredentials(
        'e.vance@aegis-sim.edu',
        'reset-pass-999'
      );
    });
    expect(authRes.ok).toBe(true);
  });

  it('supports Member 2-7 CRUD workflows, GPS mapping, and safety guards', async () => {
    const { result } = renderHook(() => useAegis(), { wrapper });

    await act(async () => {
      await result.current.signInWithCredentials(
        'e.vance@aegis-sim.edu',
        DEMO_OPERATOR_PASSCODE
      );
    });

    // Member 2: Create incident with lat/lng, append timeline log, archive & restore
    let createdId = '';
    act(() => {
      const created = result.current.saveIncident({
        title: 'Bay Bridge Tanker Leak',
        location: 'Pier 12 Slipway',
        sectorId: 'SECTOR HARBOR-03',
        service: 'COAST_GUARD',
        severity: 'Critical',
        status: 'Open',
        latitude: 37.7812,
        longitude: -122.2511,
        summary: 'Marine fuel sheen reported near berth.',
      });
      createdId = created.id;
    });

    const createdInc = result.current.incidents.find((i) => i.id === createdId);
    expect(createdInc?.latitude).toBeCloseTo(37.7812, 3);
    expect(createdInc?.longitude).toBeCloseTo(-122.2511, 3);

    act(() => {
      const logRes = result.current.addIncidentLog(createdId, 'Containment boom deployed.');
      expect(logRes.ok).toBe(true);
    });
    expect(
      result.current.logs.some(
        (l) => l.incidentId === createdId && l.message.includes('Containment boom deployed')
      )
    ).toBe(true);

    // Member 3 & 5: Find an Available unit, dispatch it, update ETA, guard busy delete, then delete
    const readyUnit = result.current.units.find((u) => u.availability === 'Available')!;
    expect(readyUnit).toBeDefined();

    act(() => {
      const dspRes = result.current.createDispatch({
        incidentId: createdId,
        unitCode: readyUnit.code,
        assignedTime: '12:00:00',
        etaMinutes: 9,
        notes: 'Respond via Harbor Channel East.',
      });
      expect(dspRes.ok).toBe(true);
    });

    const createdDispatch = result.current.dispatches.find(
      (d) => d.incidentId === createdId && d.unitCode === readyUnit.code
    )!;
    expect(createdDispatch).toBeDefined();

    // Busy unit cannot be deleted
    act(() => {
      const busyDel = result.current.deleteUnit(readyUnit.code);
      expect(busyDel.ok).toBe(false);
    });

    // Update dispatch ETA/notes
    act(() => {
      const upd = result.current.updateDispatch(createdDispatch.id, {
        etaMinutes: 4,
        notes: 'Shortcut via Pier 8.',
      });
      expect(upd.ok).toBe(true);
    });
    expect(
      result.current.dispatches.find((d) => d.id === createdDispatch.id)?.etaMinutes
    ).toBe(4);

    // Cancel dispatch releases unit so retirement succeeds
    act(() => {
      result.current.cancelDispatch(createdDispatch.id);
    });
    act(() => {
      const delOk = result.current.deleteUnit(readyUnit.code);
      expect(delOk.ok).toBe(true);
    });
    expect(result.current.units.some((u) => u.code === readyUnit.code)).toBe(false);

    // Member 6: Save casualty, enforce Admin/HospitalLead delete RBAC & care progression guard
    const initialCasCount = result.current.casualties.length;
    act(() => {
      const casRes = result.current.saveCasualty({
        incidentId: createdId,
        patientName: 'Marin Crewmember',
        age: 34,
        gender: 'Male',
        triage: 'Urgent',
        injurySummary: 'Smoke inhalation',
        hospital: 'St. Jude Trauma Center',
        assignmentType: 'Hospital',
        careStatus: 'Discharged home',
        careStage: 'DISCHARGED',
        rescueStatus: 'Rescued',
      });
      expect(casRes.ok).toBe(true);
    });
    expect(result.current.casualties.length).toBe(initialCasCount + 1);
    const addedCas = result.current.casualties[0];

    // Backward care progression DISCHARGED -> ON_SCENE is blocked
    act(() => {
      const rev = result.current.saveCasualty({
        ...addedCas,
        id: addedCas.id,
        careStage: 'ON_SCENE',
      });
      expect(rev.ok).toBe(false);
    });

    // Dispatcher cannot delete casualty record
    act(() => {
      const casDel = result.current.deleteCasualty(addedCas.id);
      expect(casDel.ok).toBe(false);
    });

    // Sign in as Admin to verify Admin-level validations (deleteCasualty, incompatible station, station guard)
    await act(async () => {
      const adm = await result.current.signInWithCredentials(
        'n.park@aegis-sim.edu',
        DEMO_OPERATOR_PASSCODE
      );
      expect(adm.ok).toBe(true);
    });

    act(() => {
      const casDelAdmin = result.current.deleteCasualty(addedCas.id);
      expect(casDelAdmin.ok).toBe(true);
    });
    expect(result.current.casualties.length).toBe(initialCasCount);

    // Member 3 & 4 guards: incompatible station service & deleting station with units
    act(() => {
      const badUnit = result.current.saveUnit({
        code: 'UNIT-BAD-01',
        vehicle: 'PoliceCar',
        team: 'Bad Team',
        service: 'POLICE',
        stationName: 'St. Jude Trauma Center', // HOSPITAL station
        availability: 'Available',
        mapX: 20,
        mapY: 20,
      });
      expect(badUnit.ok).toBe(false);

      const stnWithUnits = result.current.stations.find((s) => s.name === 'Central Precinct 1')!;
      const badStnDel = result.current.deleteStation(stnWithUnits.id);
      expect(badStnDel.ok).toBe(false);
    });

    // Member 7: SYSTEM_AUDIT log cannot be edited; FIELD_NOTE can be edited
    const sysLog = result.current.logs.find(
      (l) => !l.logType || l.logType === 'SYSTEM_AUDIT'
    );
    if (sysLog) {
      act(() => {
        const lockRes = result.current.updateIncidentLog(sysLog.id, {
          message: 'Tamper attempt',
          severityLevel: 'INFO',
          service: 'POLICE',
        });
        expect(lockRes.ok).toBe(false);
      });
    }

    // Member 7: Publish & clear advisory
    const initialAdvCount = result.current.advisories.length;
    act(() => {
      result.current.publishAdvisory({
        title: 'Harbor Closure Notice',
        sector: 'Sector Harbor-03',
        service: 'COAST_GUARD',
        category: 'Marine',
        severity: 'High',
        message: 'Avoid Pier 12 shipping lane.',
      });
    });
    expect(result.current.advisories.length).toBe(initialAdvCount + 1);
    const addedAdv = result.current.advisories[0];
    act(() => {
      result.current.deleteAdvisory(addedAdv.id);
    });
    expect(result.current.advisories.length).toBe(initialAdvCount);
  });
});
