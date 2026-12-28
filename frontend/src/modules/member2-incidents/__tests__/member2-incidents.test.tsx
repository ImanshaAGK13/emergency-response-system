import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { RequireAuth } from '../../../components/RouteGuards';
import { AegisProvider } from '../../../context/AegisContext';
import { LoginPage } from '../../member1-users/LoginPage';
import { IncidentDetailPage } from '../IncidentDetailPage';
import { IncidentsDashboardPage } from '../IncidentsDashboardPage';

function renderMember2App(initialRoute = '/login') {
  return render(
    <AegisProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/incidents"
            element={
              <RequireAuth>
                <IncidentsDashboardPage />
              </RequireAuth>
            }
          />
          <Route
            path="/incidents/:id"
            element={
              <RequireAuth>
                <IncidentDetailPage />
              </RequireAuth>
            }
          />
          <Route path="/dispatch" element={<div>Dispatch Console Target</div>} />
          <Route path="/casualties" element={<div>Casualties Module Target</div>} />
          <Route path="/logs" element={<div>Logs Module Target</div>} />
          <Route path="/map" element={<div>Live Map Target</div>} />
        </Routes>
      </MemoryRouter>
    </AegisProvider>
  );
}

async function signInAsAdmin(initialRoute = '/login') {
  renderMember2App(initialRoute);
  fireEvent.click(screen.getByRole('button', { name: /Admin/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
  await waitFor(() => {
    expect(screen.getByRole('heading', { name: 'Incidents Dashboard' })).toBeInTheDocument();
  });
}

describe('Member 2 — Incidents Management UI Flows', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('filters incidents by serviceType, severity, status, and search query', async () => {
    await signInAsAdmin();

    const coastGuardBtn = screen.getByRole('button', { name: 'COAST_GUARD' });
    fireEvent.click(coastGuardBtn);
    expect(coastGuardBtn).toHaveAttribute('aria-pressed', 'true');

    const severitySelect = screen.getByLabelText('Filter by severity');
    fireEvent.change(severitySelect, { target: { value: 'Critical' } });

    const statusSelect = screen.getByLabelText('Filter by status');
    fireEvent.change(statusSelect, { target: { value: 'Open' } });

    const searchInput = screen.getByLabelText('Search incidents');
    fireEvent.change(searchInput, { target: { value: 'no-such-incident-xyz' } });

    expect(screen.getByText('No incidents match this filter')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset All Filters' }));
    expect(screen.getAllByText('INC-2026-0412').length).toBeGreaterThan(0);
  });

  it('validates create incident form inputs and creates a new incident with coordinates and sector', async () => {
    await signInAsAdmin();

    fireEvent.click(screen.getByRole('button', { name: 'Report Incident' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Report New Incident')).toBeInTheDocument();

    // Submit empty form -> expect custom inline validation messages
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save Incident' }));
    expect(within(dialog).getByText('Description is required.')).toBeInTheDocument();
    expect(within(dialog).getByText('Location or coordinates are required.')).toBeInTheDocument();

    // Enter valid description/location + invalid latitude and phone
    fireEvent.change(within(dialog).getByPlaceholderText('e.g., High-Rise Elevator Entrapment'), {
      target: { value: 'Harbor Fuel Leak' },
    });
    fireEvent.change(within(dialog).getByPlaceholderText('e.g., 880 Commerce Tower'), {
      target: { value: 'Pier 7 Terminal' },
    });
    fireEvent.change(within(dialog).getByLabelText(/^Callback Phone/i), {
      target: { value: '123' },
    });
    fireEvent.change(within(dialog).getByLabelText(/^Latitude/i), {
      target: { value: '120' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save Incident' }));

    expect(
      within(dialog).getByText('Enter a valid callback phone number (7–20 characters).')
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('Longitude is required when latitude is provided.')
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('Latitude must be a number between -90 and 90.')
    ).toBeInTheDocument();

    // Fix inputs and submit
    fireEvent.change(within(dialog).getByLabelText(/^Callback Phone/i), {
      target: { value: '+94 11 555 0199' },
    });
    fireEvent.change(within(dialog).getByLabelText(/^Latitude/i), {
      target: { value: '6.9271' },
    });
    fireEvent.change(within(dialog).getByLabelText(/^Longitude/i), {
      target: { value: '79.8612' },
    });
    fireEvent.change(within(dialog).getByLabelText('Service Type'), {
      target: { value: 'COAST_GUARD' },
    });
    fireEvent.change(within(dialog).getByLabelText('Severity'), {
      target: { value: 'Critical' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save Incident' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Harbor Fuel Leak')).toBeInTheDocument();
  });

  it('opens quick detail drawer with Archive/Restore/Delete, and tests Cancel vs Confirm on modals', async () => {
    await signInAsAdmin();

    // Create a clean incident without active dispatches so Delete can be tested too
    fireEvent.click(screen.getByRole('button', { name: 'Report Incident' }));
    const createDialog = screen.getByRole('dialog');
    fireEvent.change(within(createDialog).getByPlaceholderText('e.g., High-Rise Elevator Entrapment'), {
      target: { value: 'Temp Dock Alarm' },
    });
    fireEvent.change(within(createDialog).getByPlaceholderText('e.g., 880 Commerce Tower'), {
      target: { value: 'Dock 9' },
    });
    fireEvent.click(within(createDialog).getByRole('button', { name: 'Save Incident' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Click row for INC-2026-0412 to open quick detail drawer and verify Archive/Delete buttons exist in drawer
    const detailLink = screen.getByRole('link', { name: 'Open full detail for INC-2026-0412' });
    const row = detailLink.closest('tr');
    expect(row).not.toBeNull();
    fireEvent.click(row!);

    const drawer = screen.getByRole('dialog');
    expect(within(drawer).getByText('Assigned Dispatches')).toBeInTheDocument();
    expect(within(drawer).getByText('Linked Casualties')).toBeInTheDocument();
    expect(within(drawer).getByText('Live Log Entries')).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: 'Archive' })).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: 'Delete' })).toBeInTheDocument();

    // Archive from drawer -> Cancel first, verify not archived -> then Confirm Archive
    fireEvent.click(within(drawer).getByRole('button', { name: 'Archive' }));
    let archiveDialog = screen.getByRole('alertdialog');
    expect(within(archiveDialog).getByText(/INC-2026-0412/)).toBeInTheDocument();
    expect(within(archiveDialog).getByText(/4-Alarm Warehouse Fire/)).toBeInTheDocument();
    fireEvent.click(within(archiveDialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('link', { name: 'Open full detail for INC-2026-0412' })).toBeInTheDocument();

    fireEvent.click(within(drawer).getByRole('button', { name: 'Archive' }));
    archiveDialog = screen.getByRole('alertdialog');
    fireEvent.click(within(archiveDialog).getByRole('button', { name: 'Confirm Archive' }));
    expect(screen.queryByRole('link', { name: 'Open full detail for INC-2026-0412' })).not.toBeInTheDocument();

    // Toggle Archived checkbox -> Restore modal: Cancel first, then Confirm Restore
    fireEvent.click(screen.getByLabelText('Archived'));
    expect(screen.getByRole('link', { name: 'Open full detail for INC-2026-0412' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Restore INC-2026-0412' }));
    let restoreDialog = screen.getByRole('alertdialog');
    expect(within(restoreDialog).getByText('Restore Incident Record')).toBeInTheDocument();
    fireEvent.click(within(restoreDialog).getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByLabelText('Archived'));
    expect(screen.queryByRole('link', { name: 'Open full detail for INC-2026-0412' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Archived'));
    fireEvent.click(screen.getByRole('button', { name: 'Restore INC-2026-0412' }));
    restoreDialog = screen.getByRole('alertdialog');
    fireEvent.click(within(restoreDialog).getByRole('button', { name: 'Confirm Restore' }));
    fireEvent.click(screen.getByLabelText('Archived'));
    expect(screen.getByRole('link', { name: 'Open full detail for INC-2026-0412' })).toBeInTheDocument();

    // Delete modal on "Temp Dock Alarm": Cancel first, then Confirm Delete
    const tempRow = screen.getByText('Temp Dock Alarm').closest('tr');
    expect(tempRow).not.toBeNull();
    fireEvent.click(within(tempRow!).getByRole('button', { name: /Delete /i }));
    let deleteDialog = screen.getByRole('alertdialog');
    expect(within(deleteDialog).getByText(/This action cannot be undone\./)).toBeInTheDocument();
    fireEvent.click(within(deleteDialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByText('Temp Dock Alarm')).toBeInTheDocument();

    fireEvent.click(within(tempRow!).getByRole('button', { name: /Delete /i }));
    deleteDialog = screen.getByRole('alertdialog');
    fireEvent.click(within(deleteDialog).getByRole('button', { name: 'Confirm Delete' }));
    expect(screen.queryByText('Temp Dock Alarm')).not.toBeInTheDocument();
  });

  it('supports full IncidentDetailPage tabs, module links, inline edit, log validation, and delete', async () => {
    await signInAsAdmin();

    fireEvent.click(screen.getByRole('link', { name: 'Open full detail for INC-2026-0412' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Incident Detail' })).toBeInTheDocument();
    });

    // Check module navigation links across tabs
    expect(screen.getByRole('link', { name: 'Open Dispatch Console →' })).toHaveAttribute(
      'href',
      '/dispatch?incidentId=INC-2026-0412'
    );

    fireEvent.click(screen.getByRole('tab', { name: /Linked Casualties/i }));
    expect(screen.getByRole('link', { name: 'Manage Casualties →' })).toHaveAttribute(
      'href',
      '/casualties?incidentId=INC-2026-0412'
    );

    fireEvent.click(screen.getByRole('tab', { name: /Incident Timeline Logs/i }));
    expect(screen.getByRole('link', { name: 'View All Logs →' })).toHaveAttribute('href', '/logs');

    // Empty log validation
    fireEvent.click(screen.getByRole('button', { name: 'Append Log' }));
    expect(screen.getByText('Log entry message cannot be empty.')).toBeInTheDocument();

    // Valid log append
    fireEvent.change(screen.getByLabelText('Add operational timeline note'), {
      target: { value: 'Perimeter secured by unit alpha.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Append Log' }));
    expect(screen.getAllByText('Perimeter secured by unit alpha.').length).toBeGreaterThan(0);

    // Edit incident from detail page
    fireEvent.click(screen.getByRole('button', { name: 'Edit Incident' }));
    const editDialog = screen.getByRole('dialog');
    fireEvent.change(within(editDialog).getByLabelText(/^Description/i), {
      target: { value: 'Updated Multi-Vehicle Incident' },
    });
    fireEvent.click(within(editDialog).getByRole('button', { name: 'Save Changes' }));
    expect(screen.getByRole('heading', { name: 'Updated Multi-Vehicle Incident' })).toBeInTheDocument();

    // Archive & Restore confirmation modals on IncidentDetailPage
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }));
    const detailArchiveDialog = screen.getByRole('alertdialog');
    expect(within(detailArchiveDialog).getByText(/Updated Multi-Vehicle Incident/)).toBeInTheDocument();
    fireEvent.click(within(detailArchiveDialog).getByRole('button', { name: 'Confirm Archive' }));

    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    const detailRestoreDialog = screen.getByRole('alertdialog');
    expect(within(detailRestoreDialog).getByText('Restore Incident Record')).toBeInTheDocument();
    fireEvent.click(within(detailRestoreDialog).getByRole('button', { name: 'Confirm Restore' }));

    // Delete modal on IncidentDetailPage (Cancel closes without deleting)
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const detailDeleteDialog = screen.getByRole('alertdialog');
    expect(within(detailDeleteDialog).getByText(/This action cannot be undone\./)).toBeInTheDocument();
    fireEvent.click(within(detailDeleteDialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('heading', { name: 'Updated Multi-Vehicle Incident' })).toBeInTheDocument();
  });
});
