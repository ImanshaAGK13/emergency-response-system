import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppIcon } from '../../components/AppIcon';
import { AppShell } from '../../components/AppShell';
import { useAegis } from '../../context/AegisContext';
import { isRemoteApiConfigured } from '../../services/apiClient';
import { getServiceBadgeClass } from '../../utils/badges';
import { getRolePermissionSummary, getUserServiceType } from '../../utils/rbac';

export function UserProfilePage() {
  const {
    currentUser,
    session,
    updateProfile,
    changePassword,
    refreshSession,
    signOut,
  } = useAegis();
  const navigate = useNavigate();

  const [profileDraft, setProfileDraft] = useState<{
    userId: string;
    name?: string;
    sector?: string;
    terminal?: string;
  } | null>(null);
  const [profileStatus, setProfileStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const activeDraft = profileDraft?.userId === currentUser.id ? profileDraft : null;
  const name = activeDraft?.name ?? currentUser.name;
  const sector = activeDraft?.sector ?? currentUser.sector;
  const terminal = activeDraft?.terminal ?? currentUser.terminal;

  function updateDraftField(field: 'name' | 'sector' | 'terminal', value: string) {
    setProfileDraft((prev) => ({
      ...(prev?.userId === currentUser.id ? prev : { userId: currentUser.id }),
      [field]: value,
    }));
    setProfileStatus(null);
  }

  const service = currentUser.serviceType ?? getUserServiceType(currentUser.role);
  const permissions = getRolePermissionSummary(currentUser.role);
  const initials = currentUser.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProfileStatus(null);
    if (name.trim().length < 2) {
      setProfileStatus({ type: 'error', text: 'Name must be at least 2 characters.' });
      return;
    }
    const res = updateProfile({
      name: name.trim(),
      sector: sector.trim(),
      terminal: terminal.trim(),
    });
    if (!res.ok) {
      setProfileStatus({ type: 'error', text: res.error ?? 'Could not update profile.' });
      return;
    }
    setProfileDraft(null);
    setProfileStatus({
      type: 'success',
      text: 'Profile updated successfully.',
    });
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (passwordBusy) return;
    setPasswordStatus(null);
    if (newPassword.length < 8) {
      setPasswordStatus({
        type: 'error',
        text: 'New password must be at least 8 characters.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordStatus({
        type: 'error',
        text: 'New password and confirmation do not match.',
      });
      return;
    }
    setPasswordBusy(true);
    const res = await changePassword(currentPassword, newPassword);
    setPasswordBusy(false);
    if (!res.ok) {
      setPasswordStatus({
        type: 'error',
        text: res.error ?? 'Could not update password.',
      });
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordStatus({
      type: 'success',
      text: 'Password updated and previous session tokens invalidated.',
    });
  }

  return (
    <AppShell title="Operator Profile & Security">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md">
        {/* Left Column: Identity & Session Summary */}
        <section className="xl:col-span-4 flex flex-col gap-gutter-md">
          <article className="cmd-card border border-outline border-t-2 border-t-primary rounded p-gutter-lg flex flex-col gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-sm bg-primary-container text-on-primary-container border border-fire/40 flex items-center justify-center font-display text-headline-md shrink-0">
                {initials || 'OP'}
              </div>
              <div className="min-w-0">
                <h2 className="font-title text-title-lg text-on-surface truncate">
                  {currentUser.name}
                </h2>
                <p className="font-label tabular-nums text-mono-sm text-on-surface-variant truncate">
                  {currentUser.email}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container border border-fire/40 font-label text-label-sm">
                    {currentUser.role}
                  </span>
                  {service === 'ALL' ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-surface-container-highest text-on-surface border border-outline-variant font-label text-[11px]">
                      MULTI-AGENCY
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-sm font-label text-[11px] ${getServiceBadgeClass(
                        service
                      )}`}
                    >
                      {service}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-2 pt-3 border-t border-outline text-body-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="font-label text-label-sm text-on-surface-variant">Status</dt>
                <dd className="font-label text-label-sm text-hospital">
                  {currentUser.active ? 'Active' : 'Deactivated'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="font-label text-label-sm text-on-surface-variant">Username</dt>
                <dd className="font-label tabular-nums text-mono-sm text-on-surface">
                  @{currentUser.username ?? currentUser.email.split('@')[0]}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="font-label text-label-sm text-on-surface-variant">Terminal</dt>
                <dd className="font-label tabular-nums text-mono-sm text-on-surface">
                  {currentUser.terminal}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="font-label text-label-sm text-on-surface-variant">Auth Mode</dt>
                <dd className="font-label tabular-nums text-mono-sm text-coastguard">
                  {isRemoteApiConfigured ? 'Live JWT API' : 'Offline Simulation'}
                </dd>
              </div>
            </dl>
          </article>

          {/* Active JWT Session Card */}
          <article className="cmd-card border border-outline rounded p-gutter-lg flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-md text-on-surface flex items-center gap-2">
                <AppIcon name="lock" className="text-[17px] text-coastguard" />
                Active Session Token
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-hospital-container text-on-hospital-container font-label text-[11px]">
                Verified
              </span>
            </div>

            {session ? (
              <dl className="flex flex-col gap-1.5 text-[12px]">
                <div className="flex justify-between gap-2">
                  <dt className="font-label text-on-surface-variant">Session ID</dt>
                  <dd className="font-label tabular-nums text-on-surface">{session.sessionId}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-label text-on-surface-variant">Signed In</dt>
                  <dd className="font-label tabular-nums text-on-surface">
                    {new Date(session.signedInAt).toLocaleString()}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-label text-on-surface-variant">Expires At</dt>
                  <dd className="font-label tabular-nums text-on-surface">
                    {new Date(session.expiresAt).toLocaleString()}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="font-body text-body-sm text-on-surface-variant">
                No active session metadata available.
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-2 border-t border-outline">
              <button
                type="button"
                onClick={refreshSession}
                className="flex-1 px-3 py-1.5 rounded-sm bg-surface-container-high border border-outline-variant hover:border-coastguard font-label text-label-sm text-on-surface cursor-pointer"
              >
                Renew Token
              </button>
              <button
                type="button"
                onClick={() => {
                  signOut();
                  navigate('/login', { replace: true });
                }}
                className="flex-1 px-3 py-1.5 rounded-sm bg-fire-container border border-fire/40 text-on-fire-container hover:bg-fire hover:text-on-fire font-label text-label-sm cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </article>

          {/* Authorized Permissions Card */}
          <article className="cmd-card border border-outline rounded p-gutter-lg flex flex-col gap-3">
            <h3 className="font-title text-title-md text-on-surface flex items-center gap-2">
              <AppIcon name="verified_user" className="text-[17px] text-hospital" />
              Role Clearance ({currentUser.role})
            </h3>
            <ul className="flex flex-col gap-2">
              {permissions.map((perm) => (
                <li
                  key={perm}
                  className="flex items-start gap-2 font-body text-body-sm text-on-surface-variant"
                >
                  <AppIcon name="check_circle" className="text-[15px] text-hospital mt-0.5 shrink-0" />
                  <span>{perm}</span>
                </li>
              ))}
            </ul>
          </article>
        </section>

        {/* Right Column: Edit Profile & Change Password Forms */}
        <section className="xl:col-span-8 flex flex-col gap-gutter-md">
          {/* Edit Authorized Profile Fields */}
          <article className="cmd-card border border-outline rounded p-gutter-lg flex flex-col gap-4">
            <header className="border-b border-outline pb-3">
              <h2 id="edit-profile-heading" className="font-title text-title-lg text-on-surface">
                Edit Authorized Profile Fields
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                Update your display name, operational sector, and assigned desk terminal. Role and account status are governed exclusively by Administrators.
              </p>
            </header>

            <form
              aria-labelledby="edit-profile-heading"
              onSubmit={handleProfileSubmit}
              className="flex flex-col gap-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label htmlFor="profile-name" className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">Full Name</span>
                  <input
                    id="profile-name"
                    name="name"
                    type="text"
                    required
                    minLength={2}
                    autoComplete="name"
                    value={name}
                    onChange={(e) => updateDraftField('name', e.target.value)}
                    className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
                  />
                </label>

                <label htmlFor="profile-email" className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface-variant">
                    Email Address (Read-Only)
                  </span>
                  <input
                    id="profile-email"
                    type="email"
                    disabled
                    value={currentUser.email}
                    className="w-full px-3 py-2 rounded-sm bg-surface-container-low border border-outline text-on-surface-variant font-body text-body-md cursor-not-allowed opacity-75"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label htmlFor="profile-sector" className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">Operational Sector</span>
                  <input
                    id="profile-sector"
                    name="sector"
                    type="text"
                    required
                    value={sector}
                    onChange={(e) => updateDraftField('sector', e.target.value)}
                    className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
                  />
                </label>

                <label htmlFor="profile-terminal" className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">Assigned Terminal</span>
                  <input
                    id="profile-terminal"
                    name="terminal"
                    type="text"
                    required
                    value={terminal}
                    onChange={(e) => updateDraftField('terminal', e.target.value)}
                    className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-sm focus:border-fire focus:ring-1 focus:ring-fire"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label htmlFor="profile-role" className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface-variant">
                    Assigned Role (Admin Managed)
                  </span>
                  <input
                    id="profile-role"
                    type="text"
                    disabled
                    value={currentUser.role}
                    className="w-full px-3 py-2 rounded-sm bg-surface-container-low border border-outline text-on-surface-variant font-label text-body-md cursor-not-allowed opacity-75"
                  />
                </label>

                <label htmlFor="profile-service" className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface-variant">
                    Service Division
                  </span>
                  <input
                    id="profile-service"
                    type="text"
                    disabled
                    value={service}
                    className="w-full px-3 py-2 rounded-sm bg-surface-container-low border border-outline text-on-surface-variant font-label text-body-md cursor-not-allowed opacity-75"
                  />
                </label>
              </div>

              {profileStatus && (
                <p
                  role={profileStatus.type === 'error' ? 'alert' : 'status'}
                  className={`p-2.5 rounded-sm border font-body text-body-sm ${
                    profileStatus.type === 'error'
                      ? 'bg-fire-container border-fire/40 text-on-fire-container'
                      : 'bg-hospital-container border-hospital/40 text-on-hospital-container'
                  }`}
                >
                  {profileStatus.text}
                </p>
              )}

              <div className="flex justify-end pt-2 border-t border-outline">
                <button
                  type="submit"
                  className="px-5 py-2 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-label-md cursor-pointer"
                >
                  Save Profile Changes
                </button>
              </div>
            </form>
          </article>

          {/* Change Password Security Form */}
          <article className="cmd-card border border-outline rounded p-gutter-lg flex flex-col gap-4">
            <header className="border-b border-outline pb-3 flex items-start justify-between gap-3">
              <div>
                <h2 id="change-password-heading" className="font-title text-title-lg text-on-surface">
                  Change Operator Password
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                  Updating your password revokes older session tokens and issues a fresh JWT credential.
                </p>
              </div>
              <button
                type="button"
                aria-pressed={showPasswords}
                onClick={() => setShowPasswords((prev) => !prev)}
                className="px-2.5 py-1 rounded-sm bg-surface-container-high border border-outline-variant font-label text-label-sm text-on-surface cursor-pointer shrink-0"
              >
                {showPasswords ? 'Hide' : 'Show'}
              </button>
            </header>

            <form
              aria-labelledby="change-password-heading"
              onSubmit={handlePasswordSubmit}
              method="post"
              className="flex flex-col gap-4"
            >
              <label htmlFor="profile-current-password" className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">Current Password</span>
                <input
                  id="profile-current-password"
                  name="currentPassword"
                  type={showPasswords ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    setPasswordStatus(null);
                  }}
                  className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label htmlFor="profile-new-password" className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">
                    New Password (min. 8 characters)
                  </span>
                  <input
                    id="profile-new-password"
                    name="newPassword"
                    type={showPasswords ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setPasswordStatus(null);
                    }}
                    className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
                  />
                </label>

                <label htmlFor="profile-confirm-password" className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">
                    Confirm New Password
                  </span>
                  <input
                    id="profile-confirm-password"
                    name="confirmPassword"
                    type={showPasswords ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setPasswordStatus(null);
                    }}
                    className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-fire focus:ring-1 focus:ring-fire"
                  />
                </label>
              </div>

              {passwordStatus && (
                <p
                  role={passwordStatus.type === 'error' ? 'alert' : 'status'}
                  className={`p-2.5 rounded-sm border font-body text-body-sm ${
                    passwordStatus.type === 'error'
                      ? 'bg-fire-container border-fire/40 text-on-fire-container'
                      : 'bg-hospital-container border-hospital/40 text-on-hospital-container'
                  }`}
                >
                  {passwordStatus.text}
                </p>
              )}

              <div className="flex justify-end pt-2 border-t border-outline">
                <button
                  type="submit"
                  disabled={passwordBusy}
                  className="px-5 py-2 rounded-sm bg-primary text-on-primary hover:bg-fire disabled:opacity-60 font-label text-label-md cursor-pointer"
                >
                  {passwordBusy ? 'Updating Password...' : 'Update Password'}
                </button>
              </div>
            </form>
          </article>
        </section>
      </div>
    </AppShell>
  );
}
