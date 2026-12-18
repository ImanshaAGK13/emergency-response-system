import { apiRequest } from '../../services/apiClient';
import type { AuthSession, OperatorUser, UserRole } from '../../types/aegis';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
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

  getProfile: (accessToken: string) =>
    apiRequest<OperatorUser>('/api/auth/me', { accessToken }),

  listUsers: (accessToken: string) =>
    apiRequest<OperatorUser[]>('/api/users', { accessToken }),

  updateRole: (userId: string, role: UserRole, accessToken: string) =>
    apiRequest<OperatorUser>(`/api/users/${encodeURIComponent(userId)}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
      accessToken,
    }),

  toggleActive: (userId: string, active: boolean, accessToken: string) =>
    apiRequest<OperatorUser>(`/api/users/${encodeURIComponent(userId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
      accessToken,
    }),

  updateUser: (
    userId: string,
    payload: Partial<Pick<OperatorUser, 'name' | 'sector' | 'terminal' | 'role'>>,
    accessToken: string
  ) =>
    apiRequest<OperatorUser>(`/api/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
      accessToken,
    }),

  deleteUser: (userId: string, accessToken: string) =>
    apiRequest<void>(`/api/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
      accessToken,
    }),
};
