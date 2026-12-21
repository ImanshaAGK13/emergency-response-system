import React, { useMemo, useState } from 'react';
import { AppIcon } from '../../components/AppIcon';
import { AppShell } from '../../components/AppShell';
import { ModalDialog } from '../../components/ModalDialog';
import { PaginationControls } from '../../components/PaginationControls';
import { useAegis } from '../../context/AegisContext';
import { isRemoteApiConfigured } from '../../services/apiClient';
import type { OperatorUser, ServiceType, UserRole } from '../../types/aegis';
import { getDensityCellClass, getServiceBadgeClass } from '../../utils/badges';
import {
  canManageUsers,
  getRolePermissionSummary,
  getUserServiceType,
} from '../../utils/rbac';

const ALL_ROLES: UserRole[] = [
  'Admin',
  'Dispatcher',
  'PoliceLead',
  'HospitalLead',
  'FireLead',
  'CoastGuardLead',
];

const ROLE_META: Record<
  UserRole,
  { badgeClass: string; icon: string; divisionLabel: string; summary: string }
> = {
  Admin: {
    badgeClass: 'bg-fire-container text-on-fire-container border border-fire/40',
    icon: 'admin_panel_settings',
    divisionLabel: 'ALL · Command Root',
    summary: 'Full user CRUD, role assignment, account activation, and platform governance.',
  },
  Dispatcher: {
    badgeClass: 'bg-warning-container text-on-warning-container border border-warning/40',
    icon: 'headset_mic',
    divisionLabel: 'ALL · Dispatch Desk',
    summary: 'Multi-agency incident intake, unit dispatch coordination, and casualty triage.',
  },
  PoliceLead: {
    badgeClass: 'bg-police-container text-on-police-container border border-outline-variant',
    icon: 'local_police',
    divisionLabel: 'POLICE · Law Enforcement',
    summary: 'Police patrol unit management, precinct stations, and incident archiving.',
  },
  HospitalLead: {
    badgeClass: 'bg-hospital-container text-on-hospital-container border border-hospital/40',
    icon: 'local_hospital',
    divisionLabel: 'HOSPITAL · EMS & Trauma',
    summary: 'Ambulance fleet, hospital capacity, full patient PHI, and casualty management.',
  },
  FireLead: {
    badgeClass: 'bg-fire-container text-on-fire-container border border-fire/30',
    icon: 'local_fire_department',
    divisionLabel: 'FIRE · Suppression & Hazmat',
    summary: 'Fire apparatus management, firehouse bays, and hazardous incident command.',
  },
  CoastGuardLead: {
    badgeClass: 'bg-coastguard-container text-on-coastguard-container border border-coastguard/40',
    icon: 'directions_boat',
    divisionLabel: 'COAST_GUARD · Maritime SAR',
    summary: 'Rescue vessels, harbor bases, and maritime safety advisories.',
  },
};

export function UsersAuthPage() {
  const {
    users,
    currentUser,
    settings,
    registerUser,
    updateOperatorDetails,
    updateUserRole,
    toggleUserActive,
    deleteUser,
    retryRemoteSync,
    isHydratingRemote,
  } = useAegis();

  const isAdmin = canManageUsers(currentUser.role);

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [serviceFilter, setServiceFilter] = useState<'ALL' | ServiceType>('ALL');
  const [page, setPage] = useState(1);
  const [showRoleMatrix, setShowRoleMatrix] = useState(false);

  // View Details Modal
  const [viewingUser, setViewingUser] = useState<OperatorUser | null>(null);

  // Create Operator Modal (Admin only)
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newConfirm, setNewConfirm] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('Dispatcher');
  const [newSector, setNewSector] = useState('Central Command Sector · Multi-Agency Operations');
  const [newTerminal, setNewTerminal] = useState('CMD-DESK-10');
  const [createError, setCreateError] = useState('');
  const [createBusy, setCreateBusy] = useState(false);

  // Edit Operator Modal (Admin only)
  const [editingUser, setEditingUser] = useState<OperatorUser | null>(null);
  const [editName, setEditName] = useState('');
  const [editSector, setEditSector] = useState('');
  const [editTerminal, setEditTerminal] = useState('');
  const [editError, setEditError] = useState('');

  // Change Role Modal (Admin only)
  const [roleUser, setRoleUser] = useState<OperatorUser | null>(null);
  const [pendingRole, setPendingRole] = useState<UserRole>('Dispatcher');
  const [roleError, setRoleError] = useState('');

  // Deactivate / Delete Confirmation AlertDialog (Admin only)
  const [deleteTarget, setDeleteTarget] = useState<OperatorUser | null>(null);
  const [deleteError, setDeleteError] = useState('');

  // Inline feedback banner
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const activeAdminCount = useMemo(
    () => users.filter((u) => u.role === 'Admin' && u.active).length,
    [users]
  );

  const stats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.active).length;
    const inactive = total - active;
    const leads = users.filter((u) => u.role !== 'Dispatcher' && u.role !== 'Admin').length;
    return {
      total,
      active,
      inactive,
      admins: users.filter((u) => u.role === 'Admin').length,
      leads,
      activePct: total > 0 ? Math.round((active / total) * 100) : 0,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (statusFilter === 'ACTIVE' && !u.active) return false;
      if (statusFilter === 'INACTIVE' && u.active) return false;
      const svc = u.serviceType ?? getUserServiceType(u.role);
      if (serviceFilter !== 'ALL' && svc !== serviceFilter) return false;
      if (q) {
        const hay = `${u.name} ${u.email} ${u.username ?? ''} ${u.sector} ${u.terminal} ${u.role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, searchQuery, roleFilter, statusFilter, serviceFilter]);

  const PAGE_SIZE = 8;
  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedUsers = filteredUsers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const cellPad = getDensityCellClass(settings.density);

  function openCreateModal() {
    setNewName('');
    setNewUsername('');
    setNewEmail('');
    setNewPassword('');
    setNewConfirm('');
    setNewRole('Dispatcher');
    setNewSector('Central Command Sector · Multi-Agency Operations');
    setNewTerminal('CMD-DESK-10');
    setCreateError('');
    setCreateOpen(true);
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (createBusy) return;
    if (newName.trim().length < 2) {
      setCreateError('Full name must be at least 2 characters.');
      return;
    }
    if (newPassword.length < 8) {
      setCreateError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== newConfirm) {
      setCreateError('Passwords do not match.');
      return;
    }
    setCreateBusy(true);
    setCreateError('');
    const res = await registerUser({
      name: newName.trim(),
      username: newUsername.trim() || undefined,
      email: newEmail.trim(),
      role: newRole,
      password: newPassword,
      sector: newSector.trim() || undefined,
      terminal: newTerminal.trim() || undefined,
      autoSignIn: false,
    });
    setCreateBusy(false);
    if (!res.ok) {
      setCreateError(res.error ?? 'Failed to create operator account.');
      return;
    }
    setCreateOpen(false);
    setFeedback({
      type: 'success',
      text: `Provisioned ${newName.trim()} (${newRole}) in the operator directory.`,
    });
  }

  function openEditModal(user: OperatorUser) {
    setEditingUser(user);
    setEditName(user.name);
    setEditSector(user.sector);
    setEditTerminal(user.terminal);
    setEditError('');
  }

  function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    const res = updateOperatorDetails(editingUser.id, {
      name: editName,
      sector: editSector,
      terminal: editTerminal,
    });
    if (!res.ok) {
      setEditError(res.error ?? 'Could not update operator.');
      return;
    }
    setEditingUser(null);
    setFeedback({
      type: 'success',
      text: `Updated operator profile for ${editName.trim()}.`,
    });
  }

  function openRoleModal(user: OperatorUser) {
    setRoleUser(user);
    setPendingRole(user.role);
    setRoleError('');
  }

  function handleRoleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!roleUser) return;
    const res = updateUserRole(roleUser.id, pendingRole);
    if (!res.ok) {
      setRoleError(res.error ?? 'Could not change operator role.');
      return;
    }
    setRoleUser(null);
    setFeedback({
      type: 'success',
      text: `Updated ${roleUser.name} role to ${pendingRole}.`,
    });
  }

  function handleToggleStatus(user: OperatorUser) {
    const res = toggleUserActive(user.id);
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.error ?? 'Action blocked.' });
      return;
    }
    setFeedback({
      type: 'success',
      text: user.active
        ? `Deactivated ${user.name}. Account access revoked.`
        : `Reactivated ${user.name}. Operator access restored.`,
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const res = deleteUser(deleteTarget.id);
    if (!res.ok) {
      setDeleteError(res.error ?? 'Could not deactivate operator.');
      return;
    }
    setFeedback({
      type: 'success',
      text: `Operator ${deleteTarget.name} deactivated and blocked from protected APIs.`,
    });
    setDeleteTarget(null);
    setDeleteError('');
  }

  return (
    <AppShell
      title="Users & Role-Based Access Control"
      quickActionLabel={isAdmin ? 'Provision new operator' : 'Quick create incident'}
      onQuickAction={isAdmin ? openCreateModal : undefined}
    >
      {/* KPI Summary Cards */}
      <section className="cmd-stagger grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
        <article className="cmd-card cmd-card-interactive border border-outline border-t-2 border-t-police rounded p-gutter-lg">
          <p className="font-title text-title-md text-on-surface-variant">Total Operators</p>
          <p className="font-display text-display-lg text-on-surface tabular-nums mt-2">
            {stats.total}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            Across 6 RBAC clearance roles
          </p>
        </article>

        <article className="cmd-card cmd-card-interactive border border-outline border-t-2 border-t-hospital rounded p-gutter-lg">
          <p className="font-title text-title-md text-on-surface-variant">Active Accounts</p>
          <p className="font-display text-display-lg text-hospital tabular-nums mt-2">
            {stats.active}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            {stats.activePct}% authorized for live API access
          </p>
        </article>

        <article className="cmd-card cmd-card-interactive border border-outline border-t-2 border-t-fire rounded p-gutter-lg">
          <p className="font-title text-title-md text-on-surface-variant">Deactivated Accounts</p>
          <p className="font-display text-display-lg text-fire tabular-nums mt-2">
            {stats.inactive}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            Blocked from login &amp; protected routes
          </p>
        </article>

        <article className="cmd-card cmd-card-interactive border border-outline border-t-2 border-t-coastguard rounded p-gutter-lg">
          <p className="font-title text-title-md text-on-surface-variant">Admins &amp; Agency Leads</p>
          <p className="font-display text-display-lg text-coastguard tabular-nums mt-2">
            {stats.admins + stats.leads}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant mt-1">
            {activeAdminCount} active Admin · {stats.leads} Agency Leads
          </p>
        </article>
      </section>

      {/* RBAC Clearance Status & Role Matrix Toggle */}
      <section className="cmd-card border border-outline rounded p-gutter-md flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 w-9 h-9 rounded-sm flex items-center justify-center shrink-0 ${
                isAdmin
                  ? 'bg-hospital-container text-on-hospital-container border border-hospital/40'
                  : 'bg-warning-container text-on-warning-container border border-warning/40'
              }`}
            >
              <AppIcon name={isAdmin ? 'verified_user' : 'lock'} className="text-[18px]" />
            </span>
            <div>
              <h2 className="font-title text-title-md text-on-surface">
                {isAdmin
                  ? 'Administrator Governance Active'
                  : `Read-Only Directory Access (${currentUser.role})`}
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                {isAdmin
                  ? 'You have full Admin clearance to create operators, edit accounts, assign roles, and deactivate users. Last-active-Admin safeguards are enforced.'
                  : 'Only users with the Admin role can create accounts, modify operator details, reassign roles, or deactivate accounts.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-expanded={showRoleMatrix}
              onClick={() => setShowRoleMatrix((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-surface-container-high border border-outline-variant hover:border-coastguard font-label text-label-sm text-on-surface cursor-pointer"
            >
              <AppIcon name="shield_person" className="text-[15px]" />
              <span>{showRoleMatrix ? 'Hide Role Matrix' : 'View 6-Role RBAC Matrix'}</span>
            </button>
            {isRemoteApiConfigured && (
              <button
                type="button"
                disabled={isHydratingRemote}
                onClick={retryRemoteSync}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-surface-container-high border border-outline-variant hover:border-fire disabled:opacity-50 font-label text-label-sm text-on-surface cursor-pointer"
              >
                <AppIcon name="radar" className="text-[15px]" />
                <span>{isHydratingRemote ? 'Syncing...' : 'Refresh Directory'}</span>
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-label-md cursor-pointer shadow-sm"
              >
                <AppIcon name="person_add" className="text-[16px]" />
                <span>Create Operator</span>
              </button>
            )}
          </div>
        </div>

        {showRoleMatrix && (
          <div className="pt-3 border-t border-outline grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {ALL_ROLES.map((role) => {
              const meta = ROLE_META[role];
              const perms = getRolePermissionSummary(role);
              const count = users.filter((u) => u.role === role).length;
              return (
                <article
                  key={role}
                  className="p-3 rounded-sm bg-surface-container-lowest border border-outline flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-sm ${meta.badgeClass}`}
                    >
                      <AppIcon name={meta.icon} className="text-[13px]" />
                      {role}
                    </span>
                    <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
                      {count} user{count === 1 ? '' : 's'}
                    </span>
                  </div>
                  <p className="font-body text-[12px] text-on-surface-variant">{meta.summary}</p>
                  <ul className="flex flex-col gap-1 text-[11px] font-body text-on-surface-variant">
                    {perms.map((p) => (
                      <li key={p} className="flex items-start gap-1.5">
                        <AppIcon name="check_circle" className="text-[13px] text-hospital mt-0.5 shrink-0" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`px-gutter-md py-2.5 rounded border flex items-center justify-between gap-3 ${
            feedback.type === 'error'
              ? 'bg-fire-container border-fire/40 text-on-fire-container'
              : 'bg-hospital-container border-hospital/40 text-on-hospital-container'
          }`}
        >
          <span className="font-body text-body-sm">{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="p-1 rounded-sm hover:opacity-80 cursor-pointer"
          >
            <AppIcon name="close" className="text-[15px]" />
          </button>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <section role="search" aria-label="Filter operators" className="cmd-card border border-outline rounded p-gutter-md">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <label htmlFor="users-search" className="md:col-span-5 flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-surface-variant">
              Search Operators
            </span>
            <div className="relative">
              <AppIcon
                name="search"
                className="text-[16px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                id="users-search"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by name, email, username, sector, or terminal..."
                spellCheck={false}
                className="w-full pl-9 pr-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm focus:border-fire focus:ring-1 focus:ring-fire"
              />
            </div>
          </label>

          <label htmlFor="users-role-filter" className="md:col-span-2 flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-surface-variant">Role</span>
            <select
              id="users-role-filter"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as 'ALL' | UserRole);
                setPage(1);
              }}
              className="w-full px-2.5 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
            >
              <option value="ALL">All Roles</option>
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="users-service-filter" className="md:col-span-2 flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-surface-variant">Division</span>
            <select
              id="users-service-filter"
              value={serviceFilter}
              onChange={(e) => {
                setServiceFilter(e.target.value as 'ALL' | ServiceType);
                setPage(1);
              }}
              className="w-full px-2.5 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
            >
              <option value="ALL">All Divisions</option>
              <option value="POLICE">Police</option>
              <option value="FIRE">Fire</option>
              <option value="HOSPITAL">Hospital / EMS</option>
              <option value="COAST_GUARD">Coast Guard</option>
            </select>
          </label>

          <label htmlFor="users-status-filter" className="md:col-span-2 flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-surface-variant">Status</span>
            <select
              id="users-status-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE');
                setPage(1);
              }}
              className="w-full px-2.5 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active Only</option>
              <option value="INACTIVE">Deactivated Only</option>
            </select>
          </label>

          <div className="md:col-span-1 flex justify-end">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setRoleFilter('ALL');
                setStatusFilter('ALL');
                setServiceFilter('ALL');
                setPage(1);
              }}
              className="w-full px-2.5 py-2 rounded-sm bg-surface-container-high border border-outline-variant hover:border-fire font-label text-label-sm text-on-surface cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>
      </section>

      {/* Responsive Operator Directory Table */}
      <section className="cmd-card border border-outline rounded overflow-hidden">
        <header className="px-gutter-lg py-3.5 border-b border-outline flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="operator-directory-caption" className="font-title text-title-md text-on-surface">
              Operator Accounts Directory
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              {filteredUsers.length} matching operator{filteredUsers.length === 1 ? '' : 's'} ·
              Passwords are stored as salted bcrypt hashes and never exposed.
            </p>
          </div>
          <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
            {isRemoteApiConfigured ? 'API: /api/users' : 'Local Simulation Store'}
          </span>
        </header>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="operator-directory-caption"
          className="overflow-x-auto"
        >
          <table className="w-full border-collapse text-left">
            <thead className="bg-surface-container-low border-b border-outline">
              <tr>
                <th scope="col" className={`${cellPad} font-label text-label-sm text-on-surface-variant uppercase`}>
                  Operator
                </th>
                <th scope="col" className={`${cellPad} font-label text-label-sm text-on-surface-variant uppercase`}>
                  Role
                </th>
                <th scope="col" className={`${cellPad} font-label text-label-sm text-on-surface-variant uppercase`}>
                  Service
                </th>
                <th scope="col" className={`${cellPad} font-label text-label-sm text-on-surface-variant uppercase`}>
                  Status
                </th>
                <th scope="col" className={`${cellPad} font-label text-label-sm text-on-surface-variant uppercase`}>
                  Sector &amp; Terminal
                </th>
                <th scope="col" className={`${cellPad} font-label text-label-sm text-on-surface-variant uppercase text-right`}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline">
              {paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-gutter-lg py-10 text-center">
                    <div className="flex flex-col items-center gap-2 text-on-surface-variant">
                      <AppIcon name="search_off" className="text-[28px]" />
                      <p className="font-body text-body-md">
                        No operators match your current search and filter criteria.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((user) => {
                  const isSelf = user.id === currentUser.id;
                  const isLastActiveAdmin =
                    user.role === 'Admin' && user.active && activeAdminCount <= 1;
                  const service = user.serviceType ?? getUserServiceType(user.role);
                  const meta = ROLE_META[user.role];

                  return (
                    <tr
                      key={user.id}
                      className="hover:bg-surface-container-high/50 transition-colors"
                    >
                      <th scope="row" className={`${cellPad} font-normal`}>
                        <div className="flex flex-col">
                          <span className="font-title text-title-md text-on-surface flex items-center gap-1.5">
                            <span>{user.name}</span>
                            {isSelf && (
                              <span className="px-1.5 py-0.5 rounded bg-surface-container-highest font-label text-[10px] text-coastguard">
                                YOU
                              </span>
                            )}
                          </span>
                          <span className="font-label tabular-nums text-mono-sm text-on-surface-variant">
                            {user.email}
                            {user.username ? ` · @${user.username}` : ''}
                          </span>
                        </div>
                      </th>

                      <td className={cellPad}>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-sm ${meta.badgeClass}`}
                        >
                          <AppIcon name={meta.icon} className="text-[13px]" />
                          {user.role}
                        </span>
                      </td>

                      <td className={cellPad}>
                        {service === 'ALL' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-surface-container-highest text-on-surface border border-outline-variant font-label text-label-sm">
                            MULTI-AGENCY
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-sm font-label text-label-sm ${getServiceBadgeClass(
                              service
                            )}`}
                          >
                            {service}
                          </span>
                        )}
                      </td>

                      <td className={cellPad}>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                            user.active
                              ? 'bg-hospital-container text-on-hospital-container border border-hospital/40'
                              : 'bg-fire-container text-on-fire-container border border-fire/40'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              user.active ? 'bg-hospital' : 'bg-fire'
                            }`}
                          />
                          {user.active ? 'Active' : 'Deactivated'}
                        </span>
                      </td>

                      <td className={cellPad}>
                        <div className="flex flex-col max-w-[260px]">
                          <span className="font-body text-body-sm text-on-surface truncate">
                            {user.sector}
                          </span>
                          <span className="font-label tabular-nums text-[11px] text-on-surface-variant truncate">
                            {user.terminal}
                          </span>
                        </div>
                      </td>

                      <td className={`${cellPad} text-right`}>
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingUser(user)}
                            className="px-2.5 py-1 rounded-sm bg-surface-container-high border border-outline-variant hover:border-coastguard font-label text-[12px] text-on-surface cursor-pointer"
                          >
                            View
                          </button>

                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(user)}
                                className="px-2.5 py-1 rounded-sm bg-surface-container-high border border-outline-variant hover:border-warning font-label text-[12px] text-on-surface cursor-pointer"
                              >
                                Edit
                              </button>

                              <button
                                type="button"
                                onClick={() => openRoleModal(user)}
                                className="px-2.5 py-1 rounded-sm bg-surface-container-high border border-outline-variant hover:border-police font-label text-[12px] text-on-surface cursor-pointer"
                              >
                                Role
                              </button>

                              <button
                                type="button"
                                disabled={isSelf || isLastActiveAdmin}
                                title={
                                  isSelf
                                    ? 'You cannot deactivate your own active session'
                                    : isLastActiveAdmin
                                    ? 'Cannot deactivate the last active Admin'
                                    : user.active
                                    ? 'Deactivate account'
                                    : 'Reactivate account'
                                }
                                onClick={() => handleToggleStatus(user)}
                                className="px-2.5 py-1 rounded-sm bg-surface-container-high border border-outline-variant hover:border-hospital disabled:opacity-40 disabled:cursor-not-allowed font-label text-[12px] text-on-surface cursor-pointer"
                              >
                                {user.active ? 'Suspend' : 'Activate'}
                              </button>

                              {user.active && (
                                <button
                                  type="button"
                                  disabled={isSelf || isLastActiveAdmin}
                                  title={
                                    isSelf
                                      ? 'You cannot remove your own active account'
                                      : isLastActiveAdmin
                                      ? 'Cannot deactivate the last active Admin'
                                      : 'Deactivate operator account'
                                  }
                                  onClick={() => {
                                    setDeleteTarget(user);
                                    setDeleteError('');
                                  }}
                                  className="px-2.5 py-1 rounded-sm bg-fire-container border border-fire/40 text-on-fire-container hover:bg-fire hover:text-on-fire disabled:opacity-40 disabled:cursor-not-allowed font-label text-[12px] cursor-pointer"
                                >
                                  Deactivate
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationControls
          page={safePage}
          pageSize={PAGE_SIZE}
          totalItems={filteredUsers.length}
          itemLabel="operators"
          onPageChange={setPage}
        />
      </section>

      {/* View Operator Details Modal */}
      <ModalDialog
        open={Boolean(viewingUser)}
        onClose={() => setViewingUser(null)}
        titleId="view-operator-title"
        size="md"
      >
        {viewingUser && (
          <>
            <header className="flex items-start justify-between p-gutter-lg border-b border-outline">
              <div>
                <h2 id="view-operator-title" className="font-title text-title-lg text-on-surface">
                  {viewingUser.name}
                </h2>
                <p className="font-label tabular-nums text-mono-sm text-on-surface-variant mt-0.5">
                  {viewingUser.email} · ID: {viewingUser.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingUser(null)}
                aria-label="Close operator details"
                className="p-1.5 rounded-sm text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
              >
                <AppIcon name="close" className="text-[18px]" />
              </button>
            </header>
            <div className="p-gutter-lg flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-sm bg-surface-container-lowest border border-outline">
                  <p className="font-label text-label-sm text-on-surface-variant">Assigned Role</p>
                  <p className="font-title text-title-md text-on-surface mt-1">
                    {viewingUser.role}
                  </p>
                </div>
                <div className="p-3 rounded-sm bg-surface-container-lowest border border-outline">
                  <p className="font-label text-label-sm text-on-surface-variant">Account Status</p>
                  <p
                    className={`font-title text-title-md mt-1 ${
                      viewingUser.active ? 'text-hospital' : 'text-fire'
                    }`}
                  >
                    {viewingUser.active ? 'Active & Authorized' : 'Deactivated (Blocked)'}
                  </p>
                </div>
                <div className="p-3 rounded-sm bg-surface-container-lowest border border-outline">
                  <p className="font-label text-label-sm text-on-surface-variant">Service Division</p>
                  <p className="font-body text-body-md text-on-surface mt-1">
                    {viewingUser.serviceType ?? getUserServiceType(viewingUser.role)}
                  </p>
                </div>
                <div className="p-3 rounded-sm bg-surface-container-lowest border border-outline">
                  <p className="font-label text-label-sm text-on-surface-variant">Terminal</p>
                  <p className="font-label tabular-nums text-mono-sm text-on-surface mt-1">
                    {viewingUser.terminal}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-sm bg-surface-container-lowest border border-outline">
                <p className="font-label text-label-sm text-on-surface-variant">Assigned Sector</p>
                <p className="font-body text-body-md text-on-surface mt-1">{viewingUser.sector}</p>
              </div>

              <div className="p-3 rounded-sm bg-surface-container-lowest border border-outline">
                <p className="font-label text-label-sm text-on-surface-variant mb-2">
                  Authorized RBAC Capabilities
                </p>
                <ul className="flex flex-col gap-1.5">
                  {getRolePermissionSummary(viewingUser.role).map((perm) => (
                    <li
                      key={perm}
                      className="flex items-center gap-2 font-body text-body-sm text-on-surface"
                    >
                      <AppIcon name="check_circle" className="text-[15px] text-hospital" />
                      <span>{perm}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex justify-end pt-2 border-t border-outline">
                <button
                  type="button"
                  onClick={() => setViewingUser(null)}
                  className="px-4 py-2 rounded-sm bg-surface-container-high border border-outline-variant font-label text-label-md text-on-surface cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </>
        )}
      </ModalDialog>

      {/* Create Operator Modal (Admin only) */}
      <ModalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        titleId="create-operator-title"
        describedBy="create-operator-desc"
        size="md"
      >
        <header className="flex items-start justify-between p-gutter-lg border-b border-outline">
          <div>
            <h2 id="create-operator-title" className="font-title text-title-lg text-on-surface">
              Provision Authorized Operator
            </h2>
            <p id="create-operator-desc" className="font-body text-body-sm text-on-surface-variant mt-0.5">
              Admin-only account creation across all six command roles. Passwords are hashed with bcrypt.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(false)}
            aria-label="Close create dialog"
            className="p-1.5 rounded-sm text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
          >
            <AppIcon name="close" className="text-[18px]" />
          </button>
        </header>

        <form onSubmit={handleCreateSubmit} method="post" className="p-gutter-lg flex flex-col gap-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label htmlFor="admin-create-name" className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">Full Name</span>
              <input
                id="admin-create-name"
                type="text"
                required
                minLength={2}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Sgt. Priya Nair"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
              />
            </label>

            <label htmlFor="admin-create-username" className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">Username</span>
              <input
                id="admin-create-username"
                type="text"
                autoCapitalize="none"
                spellCheck={false}
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="pnair"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-sm"
              />
            </label>
          </div>

          <label htmlFor="admin-create-email" className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface">Email Address</span>
            <input
              id="admin-create-email"
              type="email"
              required
              autoCapitalize="none"
              spellCheck={false}
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="p.nair@aegis-sim.edu"
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label htmlFor="admin-create-password" className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">Initial Password</span>
              <input
                id="admin-create-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 8 characters"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
              />
            </label>

            <label htmlFor="admin-create-confirm" className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">Confirm Password</span>
              <input
                id="admin-create-confirm"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newConfirm}
                onChange={(e) => setNewConfirm(e.target.value)}
                placeholder="Re-enter password"
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
              />
            </label>
          </div>

          <label htmlFor="admin-create-role" className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface">Assigned Role</span>
            <select
              id="admin-create-role"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
            >
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r} ({ROLE_META[r].divisionLabel})
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label htmlFor="admin-create-sector" className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">Sector</span>
              <input
                id="admin-create-sector"
                type="text"
                value={newSector}
                onChange={(e) => setNewSector(e.target.value)}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
              />
            </label>

            <label htmlFor="admin-create-terminal" className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">Terminal ID</span>
              <input
                id="admin-create-terminal"
                type="text"
                value={newTerminal}
                onChange={(e) => setNewTerminal(e.target.value)}
                className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-sm"
              />
            </label>
          </div>

          {createError && (
            <p
              role="alert"
              className="p-2.5 rounded-sm bg-fire-container border border-fire/40 font-body text-body-sm text-on-fire-container"
            >
              {createError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-outline">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-sm bg-surface-container-high border border-outline-variant font-label text-label-md text-on-surface cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createBusy}
              className="px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-fire disabled:opacity-60 font-label text-label-md cursor-pointer"
            >
              {createBusy ? 'Provisioning...' : 'Provision Operator'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Edit Operator Details Modal (Admin only) */}
      <ModalDialog
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        titleId="edit-operator-title"
        size="sm"
      >
        {editingUser && (
          <>
            <header className="flex items-start justify-between p-gutter-lg border-b border-outline">
              <div>
                <h2 id="edit-operator-title" className="font-title text-title-lg text-on-surface">
                  Edit Operator Details
                </h2>
                <p className="font-label tabular-nums text-mono-sm text-on-surface-variant mt-0.5">
                  {editingUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                aria-label="Close edit dialog"
                className="p-1.5 rounded-sm text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
              >
                <AppIcon name="close" className="text-[18px]" />
              </button>
            </header>
            <form onSubmit={handleEditSubmit} className="p-gutter-lg flex flex-col gap-3.5">
              <label htmlFor="edit-op-name" className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">Full Name</span>
                <input
                  id="edit-op-name"
                  type="text"
                  required
                  minLength={2}
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    setEditError('');
                  }}
                  className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
                />
              </label>

              <label htmlFor="edit-op-sector" className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">Assigned Sector</span>
                <input
                  id="edit-op-sector"
                  type="text"
                  required
                  value={editSector}
                  onChange={(e) => {
                    setEditSector(e.target.value);
                    setEditError('');
                  }}
                  className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
                />
              </label>

              <label htmlFor="edit-op-terminal" className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">Terminal</span>
                <input
                  id="edit-op-terminal"
                  type="text"
                  required
                  value={editTerminal}
                  onChange={(e) => {
                    setEditTerminal(e.target.value);
                    setEditError('');
                  }}
                  className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-label tabular-nums text-mono-sm"
                />
              </label>

              {editError && (
                <p
                  role="alert"
                  className="p-2.5 rounded-sm bg-fire-container border border-fire/40 font-body text-body-sm text-on-fire-container"
                >
                  {editError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-outline">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-sm bg-surface-container-high border border-outline-variant font-label text-label-md text-on-surface cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-label-md cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </>
        )}
      </ModalDialog>

      {/* Change Role Modal (Admin only) */}
      <ModalDialog
        open={Boolean(roleUser)}
        onClose={() => setRoleUser(null)}
        titleId="change-role-title"
        size="sm"
      >
        {roleUser && (
          <>
            <header className="flex items-start justify-between p-gutter-lg border-b border-outline">
              <div>
                <h2 id="change-role-title" className="font-title text-title-lg text-on-surface">
                  Assign Operator Role
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                  {roleUser.name} ({roleUser.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoleUser(null)}
                aria-label="Close role dialog"
                className="p-1.5 rounded-sm text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
              >
                <AppIcon name="close" className="text-[18px]" />
              </button>
            </header>
            <form onSubmit={handleRoleSubmit} className="p-gutter-lg flex flex-col gap-3.5">
              <label htmlFor="assign-role-select" className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">Target Role</span>
                <select
                  id="assign-role-select"
                  value={pendingRole}
                  onChange={(e) => {
                    setPendingRole(e.target.value as UserRole);
                    setRoleError('');
                  }}
                  className="w-full px-3 py-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-sm"
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              <div className="p-3 rounded-sm bg-surface-container-lowest border border-outline">
                <p className="font-label text-label-sm text-on-surface-variant">
                  Resulting Division &amp; Scope
                </p>
                <p className="font-title text-title-sm text-on-surface mt-1">
                  {ROLE_META[pendingRole].divisionLabel}
                </p>
                <p className="font-body text-[12px] text-on-surface-variant mt-1">
                  {ROLE_META[pendingRole].summary}
                </p>
              </div>

              {roleError && (
                <p
                  role="alert"
                  className="p-2.5 rounded-sm bg-fire-container border border-fire/40 font-body text-body-sm text-on-fire-container"
                >
                  {roleError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-outline">
                <button
                  type="button"
                  onClick={() => setRoleUser(null)}
                  className="px-4 py-2 rounded-sm bg-surface-container-high border border-outline-variant font-label text-label-md text-on-surface cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-label-md cursor-pointer"
                >
                  Update Role
                </button>
              </div>
            </form>
          </>
        )}
      </ModalDialog>

      {/* Deactivate Confirmation AlertDialog (Admin only) */}
      <ModalDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        titleId="deactivate-operator-title"
        describedBy="deactivate-operator-desc"
        variant="alert"
      >
        {deleteTarget && (
          <div className="p-gutter-lg flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-sm bg-fire-container text-on-fire-container border border-fire/40 flex items-center justify-center shrink-0">
                <AppIcon name="warning" className="text-[20px]" />
              </span>
              <div>
                <h2 id="deactivate-operator-title" className="font-title text-title-lg text-on-surface">
                  Deactivate Operator Account?
                </h2>
                <p id="deactivate-operator-desc" className="font-body text-body-sm text-on-surface-variant mt-1">
                  Deactivating <strong className="text-on-surface">{deleteTarget.name}</strong> ({deleteTarget.email}) will immediately revoke their JWT access and block login while preserving incident audit references.
                </p>
              </div>
            </div>

            {deleteError && (
              <p
                role="alert"
                className="p-2.5 rounded-sm bg-fire-container border border-fire/40 font-body text-body-sm text-on-fire-container"
              >
                {deleteError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-outline">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-sm bg-surface-container-high border border-outline-variant font-label text-label-md text-on-surface cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-sm bg-fire text-on-fire hover:brightness-110 font-label text-label-md cursor-pointer"
              >
                Confirm Deactivation
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </AppShell>
  );
}
