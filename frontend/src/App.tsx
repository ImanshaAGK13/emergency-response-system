import { Suspense, lazy } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthPortalLayout } from './components/AuthPortalLayout';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RequireAuth } from './components/RouteGuards';
import { AegisProvider } from './context/AegisContext';

const LoginPage = lazy(() =>
  import('./modules/member1-users/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('./modules/member1-users/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const UsersAuthPage = lazy(() =>
  import('./modules/member1-users/UsersAuthPage').then((m) => ({ default: m.UsersAuthPage }))
);
const UserProfilePage = lazy(() =>
  import('./modules/member1-users/UserProfilePage').then((m) => ({ default: m.UserProfilePage }))
);
const IncidentsDashboardPage = lazy(() =>
  import('./modules/member2-incidents/IncidentsDashboardPage').then((m) => ({
    default: m.IncidentsDashboardPage,
  }))
);
const IncidentDetailPage = lazy(() =>
  import('./modules/member2-incidents/IncidentDetailPage').then((m) => ({
    default: m.IncidentDetailPage,
  }))
);
const ResponseUnitsPage = lazy(() =>
  import('./modules/member3-units/ResponseUnitsPage').then((m) => ({
    default: m.ResponseUnitsPage,
  }))
);
const StationsPage = lazy(() =>
  import('./modules/member4-stations/StationsPage').then((m) => ({ default: m.StationsPage }))
);
const DispatchConsolePage = lazy(() =>
  import('./modules/member5-dispatches/DispatchConsolePage').then((m) => ({
    default: m.DispatchConsolePage,
  }))
);
const CasualtiesPage = lazy(() =>
  import('./modules/member6-casualties/CasualtiesPage').then((m) => ({
    default: m.CasualtiesPage,
  }))
);
const LogsAdvisoriesPage = lazy(() =>
  import('./modules/member7-logs/LogsAdvisoriesPage').then((m) => ({
    default: m.LogsAdvisoriesPage,
  }))
);
const ReportsAuditPage = lazy(() =>
  import('./modules/member7-logs/ReportsAuditPage').then((m) => ({
    default: m.ReportsAuditPage,
  }))
);
const EmergencyPortalPage = lazy(() =>
  import('./pages/EmergencyPortalPage').then((m) => ({ default: m.EmergencyPortalPage }))
);
const LiveMapPage = lazy(() =>
  import('./pages/LiveMapPage').then((m) => ({ default: m.LiveMapPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const ZoneSectorPage = lazy(() =>
  import('./pages/ZoneSectorPage').then((m) => ({ default: m.ZoneSectorPage }))
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      className="min-h-dvh bg-background text-on-surface flex flex-col items-center justify-center gap-3 p-6"
    >
      <span className="w-8 h-8 rounded-full border-2 border-fire border-t-transparent animate-spin" />
      <p className="font-label tabular-nums text-mono-sm text-on-surface-variant">
        Loading tactical module...
      </p>
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <AegisProvider>
        <HashRouter>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
            <Route element={<AuthPortalLayout />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>
            <Route path="/portal" element={<EmergencyPortalPage />} />

            <Route
              path="/"
              element={
                <RequireAuth>
                  <Navigate to="/incidents" replace />
                </RequireAuth>
              }
            />
            <Route
              path="/dispatch"
              element={
                <RequireAuth>
                  <DispatchConsolePage />
                </RequireAuth>
              }
            />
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
            <Route
              path="/units"
              element={
                <RequireAuth>
                  <ResponseUnitsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/stations"
              element={
                <RequireAuth>
                  <StationsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/casualties"
              element={
                <RequireAuth>
                  <CasualtiesPage />
                </RequireAuth>
              }
            />
            <Route
              path="/logs"
              element={
                <RequireAuth>
                  <LogsAdvisoriesPage />
                </RequireAuth>
              }
            />
            <Route
              path="/map"
              element={
                <RequireAuth>
                  <LiveMapPage />
                </RequireAuth>
              }
            />
            <Route
              path="/zones"
              element={
                <RequireAuth>
                  <ZoneSectorPage />
                </RequireAuth>
              }
            />
            <Route
              path="/reports"
              element={
                <RequireAuth>
                  <ReportsAuditPage />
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
            <Route
              path="/settings"
              element={
                <RequireAuth>
                  <SettingsPage />
                </RequireAuth>
              }
            />
            <Route path="*" element={<Navigate to="/incidents" replace />} />
          </Routes>
          </Suspense>
        </HashRouter>
      </AegisProvider>
    </ErrorBoundary>
  );
}

export default App;
