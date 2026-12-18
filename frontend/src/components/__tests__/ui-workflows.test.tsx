import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AegisProvider } from '../../context/AegisContext';
import { LoginPage } from '../../modules/member1-users/LoginPage';
import { RegisterPage } from '../../modules/member1-users/RegisterPage';
import { IncidentsDashboardPage } from '../../modules/member2-incidents/IncidentsDashboardPage';
import { DispatchConsolePage } from '../../modules/member5-dispatches/DispatchConsolePage';
import { RequireRole } from '../RouteGuards';

describe('UI baseline workflows', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('allows signing in on LoginPage and opening Forgot/Reset Passcode modal', async () => {
    render(
      <AegisProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/incidents" element={<div>Incidents Destination</div>} />
          </Routes>
        </MemoryRouter>
      </AegisProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Forgot / Reset Passcode?' }));
    expect(screen.getByText('Reset Operator Passcode')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    await waitFor(() => {
      expect(screen.getByText('Incidents Destination')).toBeInTheDocument();
    });

    render(
      <AegisProvider>
        <MemoryRouter initialEntries={['/register']}>
          <RegisterPage />
        </MemoryRouter>
      </AegisProvider>
    );
    expect(screen.getByText('Create Operator Account')).toBeInTheDocument();
  });

  it('enforces RequireRole RBAC clearance for unauthenticated and restricted users', () => {
    render(
      <AegisProvider>
        <MemoryRouter initialEntries={['/admin-only']}>
          <Routes>
            <Route path="/login" element={<div>Login Screen</div>} />
            <Route
              path="/admin-only"
              element={
                <RequireRole allowedRoles={['Admin']}>
                  <div>Restricted Admin Panel</div>
                </RequireRole>
              }
            />
          </Routes>
        </MemoryRouter>
      </AegisProvider>
    );

    expect(screen.getByText('Login Screen')).toBeInTheDocument();
  });

  it('renders baseline module placeholders with branch instructions', () => {
    render(
      <AegisProvider>
        <MemoryRouter>
          <IncidentsDashboardPage />
        </MemoryRouter>
      </AegisProvider>
    );
    expect(screen.getByText(/feat\/member2-incidents/)).toBeInTheDocument();

    render(
      <AegisProvider>
        <MemoryRouter>
          <DispatchConsolePage />
        </MemoryRouter>
      </AegisProvider>
    );
    expect(screen.getByText(/feat\/member5-dispatches/)).toBeInTheDocument();
  });
});
