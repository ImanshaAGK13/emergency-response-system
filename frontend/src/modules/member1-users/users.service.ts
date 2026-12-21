import { apiRequest } from '../../services/apiClient';
import type { AuthSession, OperatorUser, ServiceType, UserRole } from '../../types/aegis';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  username?: string;
  email: string;
  password: string;
  role: UserRole;
  sector?: string;
  terminal?: string;
}

export interface ListUsersFilters {
  search?: string;
  role?: UserRole | 'ALL';
  serviceType?: ServiceType | 'ALL';
  active?: boolean;
}

export const usersService = {
  login: (payload: LoginPayload) =>
    apiRequest<{ user: OperatorUser; session: AuthSession }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  register: (payload: RegisterPayload) =>
    apiRequest<{ user: OperatorUser; session: AuthSession }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: (accessToken: string) =>
    apiRequest<{ message?: string }>('/api/auth/logout', {
      method: 'POST',
      accessToken,
    }),

  refreshSession: (accessToken: string) =>
    apiRequest<{ user: OperatorUser; session: AuthSession }>('/api/auth/refresh', {
      method: 'POST',
      accessToken,
    }),

  getProfile: (accessToken: string) =>
    apiRequest<OperatorUser & { permissions?: string[] }>('/api/auth/me', { accessToken }),

  updateProfile: (
    payload: Partial<Pick<OperatorUser, 'name' | 'sector' | 'terminal'>>,
    accessToken: string
  ) =>
    apiRequest<OperatorUser>('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
      accessToken,
    }),

  changePassword: (
    payload: { currentPassword: string; newPassword: string },
    accessToken: string
  ) =>
    apiRequest<{ user: OperatorUser; session: AuthSession }>('/api/auth/me/password', {
      method: 'PATCH',
      body: JSON.stringify(payload),
      accessToken,
    }),

  listUsers: (accessToken: string, filters?: ListUsersFilters) => {
    const params = new URLSearchParams();
    if (filters?.search?.trim()) params.set('search', filters.search.trim());
    if (filters?.role && filters.role !== 'ALL') params.set('role', filters.role);
    if (filters?.serviceType && filters.serviceType !== 'ALL') {
      params.set('serviceType', filters.serviceType);
    }
    if (typeof filters?.active === 'boolean') {
      params.set('isActive', String(filters.active));
    }
    const qs = params.toString();
    return apiRequest<OperatorUser[]>(`/api/users${qs ? `?${qs}` : ''}`, { accessToken });
  },

  getUserById: (userId: string, accessToken: string) =>
    apiRequest<OperatorUser>(`/api/users/${encodeURIComponent(userId)}`, { accessToken }),

  createUser: (payload: RegisterPayload, accessToken: string) =>
    apiRequest<OperatorUser>('/api/users', {
      method: 'POST',
      body: JSON.stringify(payload),
      accessToken,
    }),

  updateRole: (userId: string, role: UserRole, accessToken: string) =>
    apiRequest<OperatorUser>(`/api/users/${encodeURIComponent(userId)}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
      accessToken,
    }),

  toggleActive: (userId: string, active: boolean, accessToken: string) =>
    apiRequest<OperatorUser>(`/api/users/${encodeURIComponent(userId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ active, isActive: active }),
      accessToken,
    }),

  updateUser: (
    userId: string,
    payload: Partial<Pick<OperatorUser, 'name' | 'username' | 'sector' | 'terminal' | 'role' | 'active'>>,
    accessToken: string
  ) =>
    apiRequest<OperatorUser>(`/api/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
      accessToken,
    }),

  deleteUser: (userId: string, accessToken: string) =>
    apiRequest<OperatorUser | void>(`/api/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
      accessToken,
    }),
};
