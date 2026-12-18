import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAegis } from '../context/AegisContext';
import type { UserRole } from '../types/aegis';
import { AppIcon } from './AppIcon';

export function RequireAuth({ children }: { children: React.ReactElement }) {
  const { isAuthenticated } = useAegis();
  const location = useLocation();
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  return children;
}

export function RequireRole({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactElement;
}) {
  const { isAuthenticated, currentUser } = useAegis();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  if (!allowedRoles.includes(currentUser.role)) {
    return (
      <div className="min-h-dvh bg-background text-on-background flex items-center justify-center p-6">
        <section
          role="alert"
          className="max-w-md w-full bg-surface-container border border-fire/40 rounded p-6 text-center flex flex-col items-center gap-3"
        >
          <AppIcon name="lock" className="text-fire text-[32px]" />
          <h1 className="font-headline text-headline-md text-on-surface">
            Insufficient Clearance
          </h1>
          <p className="font-body text-body-sm text-on-surface-variant">
            Role <span className="font-label text-on-surface">{currentUser.role}</span> does not have permission to open this route.
          </p>
          <Link
            to="/incidents"
            className="mt-2 px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-label-md"
          >
            Return to Incidents
          </Link>
        </section>
      </div>
    );
  }
  return children;
}
