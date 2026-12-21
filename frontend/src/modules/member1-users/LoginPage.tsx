import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { AppIcon } from '../../components/AppIcon';
import { AuthPortalLayout } from '../../components/AuthPortalLayout';
import { ModalDialog } from '../../components/ModalDialog';
import { useAegis } from '../../context/AegisContext';
import { isRemoteApiConfigured } from '../../services/apiClient';
import type { UserRole } from '../../types/aegis';
import { DEMO_OPERATOR_PASSCODE } from '../../utils/auth';

const DEMO_ROLES: Array<{
  role: UserRole;
  email: string;
  icon: string;
  scope: string;
}> = [
  {
    role: 'Dispatcher',
    email: 'e.vance@aegis-sim.edu',
    icon: 'headset_mic',
    scope: 'Multi-agency incident intake, unit dispatch & casualty coordination.',
  },
  {
    role: 'Admin',
    email: 'n.park@aegis-sim.edu',
    icon: 'admin_panel_settings',
    scope: 'Full platform control: RBAC users, fleet, stations & audit management.',
  },
  {
    role: 'PoliceLead',
    email: 'm.lin@aegis-sim.edu',
    icon: 'local_police',
    scope: 'Law enforcement fleet, precinct command & tactical cordon alerts.',
  },
  {
    role: 'HospitalLead',
    email: 'a.thorne@aegis-sim.edu',
    icon: 'local_hospital',
    scope: 'Trauma bed coordination, ambulance dispatch & full casualty PII.',
  },
  {
    role: 'FireLead',
    email: 'v.okafor@aegis-sim.edu',
    icon: 'local_fire_department',
    scope: 'Fire suppression apparatus, hazmat response & station bays.',
  },
  {
    role: 'CoastGuardLead',
    email: 'k.sato@aegis-sim.edu',
    icon: 'directions_boat',
    scope: 'Maritime cutters, harbor safety advisories & offshore rescue zones.',
  },
];

export function LoginPage() {
  const { signInWithCredentials, resetOperatorPassword } = useAegis();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget =
    (location.state as { from?: string } | null)?.from || '/incidents';

  const [email, setEmail] = useState(isRemoteApiConfigured ? '' : 'e.vance@aegis-sim.edu');
  const [password, setPassword] = useState(isRemoteApiConfigured ? '' : DEMO_OPERATOR_PASSCODE);
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>('Dispatcher');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetPass, setResetPass] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const outletCtx = useOutletContext<{ insideAuthLayout?: boolean } | null>();
  const insideLayout = Boolean(outletCtx?.insideAuthLayout);
  const selectedRoleInfo = DEMO_ROLES.find((r) => r.role === selectedRole) ?? DEMO_ROLES[0];

  function handleRoleFill(role: UserRole, roleEmail: string) {
    setSelectedRole(role);
    if (!isRemoteApiConfigured) {
      setEmail(roleEmail);
      setPassword(DEMO_OPERATOR_PASSCODE);
    }
    setError('');
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your operator email address and password.');
      return;
    }
    setSubmitting(true);
    setError('');
    const result = await signInWithCredentials(trimmedEmail, password);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? 'Authentication failed.');
      return;
    }
    navigate(redirectTarget, { replace: true });
  }

  const formBox = (
    <>
      <div key="auth-login-box" className="cmd-page-enter flex flex-col gap-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">
              Command Authentication
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              {isRemoteApiConfigured
                ? 'Sign in with your verified Aegis Command credentials.'
                : 'Select a simulation role or enter credentials.'}
            </p>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container border border-fire/40 font-label text-label-sm shrink-0">
            {isRemoteApiConfigured ? 'JWT Auth' : selectedRole}
          </span>
        </div>

        {!isRemoteApiConfigured && (
          <div className="flex flex-col gap-2">
            <div className="cmd-stagger grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {DEMO_ROLES.map((item) => (
                <button
                  key={item.role}
                  type="button"
                  aria-pressed={selectedRole === item.role}
                  onClick={() => handleRoleFill(item.role, item.email)}
                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-sm font-label text-[12px] cursor-pointer transition-all duration-state-change ${
                    selectedRole === item.role
                      ? 'bg-primary-container text-on-primary-container border border-fire/60 shadow-sm'
                      : 'bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface hover:border-fire/40'
                  }`}
                >
                  <AppIcon name={item.icon} className="text-[14px] shrink-0" />
                  <span className="truncate">{item.role}</span>
                </button>
              ))}
            </div>
            <div className="px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline flex items-start gap-2">
              <AppIcon name="info" className="text-[15px] text-coastguard mt-0.5 shrink-0" />
              <p className="font-body text-[12px] text-on-surface-variant leading-snug">
                <strong className="text-on-surface">{selectedRole}:</strong> {selectedRoleInfo.scope}
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSignIn} method="post" className="flex flex-col gap-3">
          <label htmlFor="login-email" className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface">Email Address</span>
            <input
              id="login-email"
              name="email"
              type="email"
              required
              autoComplete="username"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="next"
              aria-invalid={error ? 'true' : 'false'}
              aria-describedby={error ? 'login-error' : undefined}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError('');
              }}
              placeholder="operator@aegis-sim.edu"
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
            />
          </label>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="font-label text-label-md text-on-surface">
                Password
              </label>
              <button
                type="button"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((s) => !s)}
                className="font-label text-label-sm text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              enterKeyHint="done"
              aria-invalid={error ? 'true' : 'false'}
              aria-describedby={error ? 'login-error' : undefined}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError('');
              }}
              placeholder="Enter operator password"
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
            />
            <div className="flex items-center justify-between pt-0.5">
              <span className="font-label tabular-nums text-[11px] text-on-surface-variant">
                {isRemoteApiConfigured
                  ? 'Authenticated via Express + MongoDB JWT'
                  : 'Demo credential auto-filled (offline mode)'}
              </span>
              {!isRemoteApiConfigured && (
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email);
                    setResetPass('');
                    setResetConfirm('');
                    setResetError('');
                    setResetOpen(true);
                  }}
                  className="font-label text-label-sm text-on-primary-container hover:underline cursor-pointer"
                >
                  Forgot / Reset Passcode?
                </button>
              )}
            </div>
          </div>

          {error && (
            <p
              id="login-error"
              role="alert"
              className="p-2.5 rounded-sm bg-fire-container border border-fire/40 font-body text-body-sm text-on-fire-container"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-sm bg-gradient-to-b from-[#EF4444] to-[#DC2626] text-on-primary hover:brightness-110 active:scale-[0.99] disabled:opacity-60 font-label text-label-lg cursor-pointer transition-all duration-state-change shadow-[0_8px_22px_-6px_rgba(220,38,38,0.5)]"
          >
            {submitting ? 'Verifying Credential...' : 'Sign In'}
          </button>
        </form>

        <footer className="pt-3 border-t border-outline flex flex-col items-center gap-2 text-center">
          <Link
            to="/portal"
            className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 rounded-full bg-surface-container-low border border-outline-variant hover:border-fire text-on-surface font-label text-label-md transition-colors duration-state-change"
          >
            <AppIcon name="sos" className="text-[18px] text-fire" />
            <span>Open 24/7 Public SOS &amp; Dispatch Portal</span>
          </Link>
          <span className="font-label tabular-nums text-[11px] text-hospital">
            {isRemoteApiConfigured
              ? 'Live JWT Authentication · MongoDB Backed'
              : 'Session Auth Enforced · Offline Simulation Mode'}
          </span>
        </footer>
      </div>

      <ModalDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        titleId="reset-passcode-title"
        describedBy="reset-passcode-desc"
      >
        <header className="flex items-start justify-between p-gutter-lg border-b border-outline">
          <div>
            <h2 id="reset-passcode-title" className="font-title text-title-lg text-on-surface">
              Reset Operator Passcode
            </h2>
            <p id="reset-passcode-desc" className="font-body text-body-sm text-on-surface-variant mt-0.5">
              Verify your registered operator email and assign a new command passcode (minimum 8 characters).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setResetOpen(false)}
            aria-label="Close dialog"
            className="p-1.5 rounded-sm text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
          >
            <AppIcon name="close" className="text-[18px]" />
          </button>
        </header>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (resetBusy) return;
            if (resetPass !== resetConfirm) {
              setResetError('Passcodes do not match.');
              return;
            }
            setResetBusy(true);
            setResetError('');
            const res = await resetOperatorPassword(resetEmail, resetPass);
            setResetBusy(false);
            if (!res.ok) {
              setResetError(res.error ?? 'Could not reset passcode.');
              return;
            }
            setEmail(resetEmail);
            setPassword(resetPass);
            setResetOpen(false);
          }}
          className="p-gutter-lg flex flex-col gap-gutter-md"
        >
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Operator Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={resetEmail}
              onChange={(e) => {
                setResetEmail(e.target.value);
                setResetError('');
              }}
              placeholder="operator@aegis-sim.edu"
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">New Passcode</span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={resetPass}
              onChange={(e) => {
                setResetPass(e.target.value);
                setResetError('');
              }}
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Confirm New Passcode</span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={resetConfirm}
              onChange={(e) => {
                setResetConfirm(e.target.value);
                setResetError('');
              }}
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md"
            />
          </label>
          {resetError && (
            <p role="alert" className="p-2.5 rounded-sm bg-fire-container border border-fire/40 font-body text-body-sm text-on-fire-container">
              {resetError}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-gutter-sm border-t border-outline">
            <button
              type="button"
              onClick={() => setResetOpen(false)}
              className="px-4 py-2 rounded-sm bg-surface-container-high border border-outline-variant font-label text-label-md text-on-surface cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={resetBusy}
              className="px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-fire disabled:opacity-60 font-label text-label-md cursor-pointer"
            >
              {resetBusy ? 'Updating...' : 'Update Passcode'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </>
  );

  return insideLayout ? formBox : <AuthPortalLayout mode="login">{formBox}</AuthPortalLayout>;
}
