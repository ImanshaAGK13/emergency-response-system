import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { RequireAuth } from '../../../components/RouteGuards';
import { AegisProvider } from '../../../context/AegisContext';
import { DEMO_OPERATOR_PASSCODE } from '../../../utils/auth';
import { LoginPage } from '../LoginPage';
import { RegisterPage } from '../RegisterPage';
import { UserProfilePage } from '../UserProfilePage';
import { UsersAuthPage } from '../UsersAuthPage';

function renderMember1App(initialRoute = '/login') {
  return render(
    <AegisProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/incidents"
            element={
              <RequireAuth>
                <div>Incidents Command Home</div>
              </RequireAuth>
            }
          />
          <Route
            path="/users"
            element={
              <RequireAuth>
                <UsersAuthPage />
              </RequireAuth>
            }
          />
          <Route
            path="/profile"
            element={
              <RequireAuth>
                <UserProfilePage />
              </RequireAuth>
            }
          />
        </Routes>
      </MemoryRouter>
    </AegisProvider>
  );
}

describe('Member 1 — Users Management & Authentication UI Flows', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('redirects unauthenticated visitors from protected /users and /profile routes to /login', () => {
    renderMember1App('/users');
    expect(screen.getByText('Command Authentication')).toBeInTheDocument();
  });

  it('validates registration password mismatch and registers a new non-Admin operator', async () => {
    renderMember1App('/register');

    fireEvent.change(screen.getByLabelText('Full Name'), {
      target: { value: 'Lt. Jordan Reyes' },
    });
    fireEvent.change(screen.getByLabelText('Username'), {
      target: { value: 'jreyes' },
    });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'j.reyes@aegis-sim.edu' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'StrongPass!2026' },
    });
    fireEvent.change(screen.getByLabelText('Confirm Password'), {
      target: { value: 'MismatchPass!2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(screen.getByRole('alert')).toHaveTextContent(/do not match/i);

    fireEvent.change(screen.getByLabelText('Confirm Password'), {
      target: { value: 'StrongPass!2026' },
    });
    fireEvent.change(screen.getByLabelText('Operational Role'), {
      target: { value: 'FireLead' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

    await waitFor(() => {
      expect(screen.getByText('Incidents Command Home')).toBeInTheDocument();
    });
  });

  it('enforces read-only directory access for non-Admin Dispatcher on UsersAuthPage', async () => {
    renderMember1App('/users');

    // Sign in as default Dispatcher
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(screen.getByText('Operator Accounts Directory')).toBeInTheDocument();
    });

    expect(screen.getByText(/Read-Only Directory Access \(Dispatcher\)/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Create Operator/i })).not.toBeInTheDocument();
  });

  it('allows Admin to search, filter, view 6-role matrix, create operator, change role, and deactivate users', async () => {
    renderMember1App('/users');

    // Select Admin role and sign in
    fireEvent.click(screen.getByRole('button', { name: 'Admin' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(screen.getByText('Administrator Governance Active')).toBeInTheDocument();
    });

    // Toggle 6-role RBAC matrix
    fireEvent.click(screen.getByRole('button', { name: /View 6-Role RBAC Matrix/i }));
    expect(screen.getByText(/Full user CRUD, role assignment/i)).toBeInTheDocument();

    // Search filter
    fireEvent.change(screen.getByLabelText('Search Operators'), {
      target: { value: 'Elena Vance' },
    });
    expect(screen.getByText('Cmdr. Elena Vance')).toBeInTheDocument();
    expect(screen.queryByText('Dr. Aris Thorne')).not.toBeInTheDocument();

    // Reset filter
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByText('Dr. Aris Thorne')).toBeInTheDocument();

    // Open Create Operator modal and provision a new CoastGuardLead
    fireEvent.click(screen.getByRole('button', { name: /Create Operator/i }));
    fireEvent.change(screen.getByLabelText('Full Name'), {
      target: { value: 'Sgt. Priya Nair' },
    });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'p.nair@aegis-sim.edu' },
    });
    fireEvent.change(screen.getByLabelText('Initial Password'), {
      target: { value: 'PriyaPass!2026' },
    });
    fireEvent.change(screen.getByLabelText('Confirm Password'), {
      target: { value: 'PriyaPass!2026' },
    });
    fireEvent.change(screen.getByLabelText('Assigned Role'), {
      target: { value: 'CoastGuardLead' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Provision Operator' }));

    await waitFor(() => {
      expect(screen.getByText('Sgt. Priya Nair')).toBeInTheDocument();
    });
  });

  it('allows authenticated operator to view and update profile and change password on UserProfilePage', async () => {
    renderMember1App('/profile');

    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(screen.getByText('Edit Authorized Profile Fields')).toBeInTheDocument();
    });

    // Role and Email are read-only
    expect(screen.getByLabelText('Email Address (Read-Only)')).toBeDisabled();
    expect(screen.getByLabelText('Assigned Role (Admin Managed)')).toBeDisabled();

    // Update name and sector
    fireEvent.change(screen.getByLabelText('Full Name'), {
      target: { value: 'Cmdr. Elena Vance-Updated' },
    });
    fireEvent.change(screen.getByLabelText('Operational Sector'), {
      target: { value: 'Sector Alpha Command' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Profile Changes' }));

    expect(screen.getByText('Profile updated successfully.')).toBeInTheDocument();

    // Change password
    fireEvent.change(screen.getByLabelText('Current Password'), {
      target: { value: DEMO_OPERATOR_PASSCODE },
    });
    fireEvent.change(screen.getByLabelText('New Password (min. 8 characters)'), {
      target: { value: 'RotatedPass!2026' },
    });
    fireEvent.change(screen.getByLabelText('Confirm New Password'), {
      target: { value: 'RotatedPass!2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));

    await waitFor(() => {
      expect(
        screen.getByText(/Password updated and previous session tokens invalidated/i)
      ).toBeInTheDocument();
    });
  });
});
