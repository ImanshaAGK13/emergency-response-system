import React, { useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { AppIcon } from '../../components/AppIcon';
import { AuthPortalLayout } from '../../components/AuthPortalLayout';
import { useAegis } from '../../context/AegisContext';
import { isRemoteApiConfigured } from '../../services/apiClient';
import type { UserRole } from '../../types/aegis';

export function RegisterPage() {
  const { registerUser } = useAegis();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [role, setRole] = useState<UserRole>('Dispatcher');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const outletCtx = useOutletContext<{ insideAuthLayout?: boolean } | null>();
  const insideLayout = Boolean(outletCtx?.insideAuthLayout);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match. Please verify both fields.');
      return;
    }
    setError('');
    setSubmitting(true);
    const res = await registerUser({
      name: name.trim(),
      username: username.trim() || undefined,
      email: email.trim(),
      role,
      password,
      autoSignIn: true,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not register operator.');
      return;
    }
    navigate('/incidents', { replace: true });
  }

  const formBox = (
    <div key="auth-register-box" className="cmd-page-enter flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-headline text-headline-md text-on-surface">
            Create Operator Account
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Register credentials to join your agency dispatch desk.
          </p>
        </div>
        <span className="w-8 h-8 rounded-sm bg-primary-container text-on-primary-container border border-fire/40 flex items-center justify-center shrink-0">
          <AppIcon name="person_add" className="text-[18px]" />
        </span>
      </div>

      <form onSubmit={handleSubmit} method="post" className="flex flex-col gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
          <label htmlFor="reg-name" className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface">Full Name</span>
            <input
              id="reg-name"
              name="name"
              required
              minLength={2}
              type="text"
              autoComplete="name"
              enterKeyHint="next"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="Lt. Jordan Reyes"
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
            />
          </label>

          <label htmlFor="reg-username" className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface">Username</span>
            <input
              id="reg-username"
              name="username"
              required
              type="text"
              autoComplete="username"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="next"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setError('');
              }}
              placeholder="jreyes"
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-sm focus:border-fire focus:ring-1 focus:ring-fire"
            />
          </label>
        </div>

        <label htmlFor="reg-email" className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface">Email Address</span>
          <input
            id="reg-email"
            name="email"
            required
            type="email"
            autoComplete="email"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="next"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError('');
            }}
            placeholder="j.reyes@aegis-sim.edu"
            className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-on-surface-variant">
              Credentials (min. 8 characters)
            </span>
            <button
              type="button"
              aria-pressed={showPasswords}
              onClick={() => setShowPasswords((s) => !s)}
              className="font-label text-label-sm text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              {showPasswords ? 'Hide passwords' : 'Show passwords'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="reg-password" className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">Password</span>
              <input
                id="reg-password"
                name="password"
                required
                minLength={8}
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                enterKeyHint="next"
                aria-invalid={error ? 'true' : 'false'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                placeholder="Min. 8 chars"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
            <label htmlFor="reg-confirm" className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">
                Confirm Password
              </span>
              <input
                id="reg-confirm"
                name="confirm"
                required
                minLength={8}
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                enterKeyHint="done"
                aria-invalid={error ? 'true' : 'false'}
                value={confirm}
                onChange={(e) => {
                  setConfirm(e.target.value);
                  setError('');
                }}
                placeholder="Re-enter password"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="reg-role" className="font-label text-label-md text-on-surface">
            Operational Role
          </label>
          <select
            id="reg-role"
            name="role"
            aria-describedby="reg-role-help"
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
          >
            <option value="Dispatcher">Dispatcher</option>
            <option value="PoliceLead">PoliceLead</option>
            <option value="HospitalLead">HospitalLead</option>
            <option value="FireLead">FireLead</option>
            <option value="CoastGuardLead">CoastGuardLead</option>
          </select>
          <span id="reg-role-help" className="font-body text-[11px] text-on-surface-variant">
            Administrator elevation can only be granted by an existing Admin.
          </span>
        </div>

        {error && (
          <p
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
          {submitting ? 'Creating Credential...' : 'Create Account'}
        </button>
      </form>

      <footer className="pt-3 border-t border-outline flex flex-col items-center gap-1.5 text-center">
        <p className="font-body text-body-sm text-on-surface-variant">
          Already have credentials?{' '}
          <Link to="/login" className="text-on-primary-container hover:underline font-medium">
            Back to Sign In
          </Link>
        </p>
        <span className="font-label tabular-nums text-[11px] text-hospital">
          {isRemoteApiConfigured
            ? 'Bcrypt Hashing & JWT Active · MongoDB Persistence'
            : 'Credential Hashing Active · Local Session'}
        </span>
      </footer>
    </div>
  );

  return insideLayout ? formBox : <AuthPortalLayout mode="register">{formBox}</AuthPortalLayout>;
}
