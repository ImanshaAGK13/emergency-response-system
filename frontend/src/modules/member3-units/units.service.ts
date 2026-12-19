import { apiRequest } from '../../services/apiClient';
import type { ResponseUnit } from '../../types/aegis';

export const unitsService = {
  list: (accessToken?: string) =>
    apiRequest<ResponseUnit[]>('/api/units', { accessToken }),

  create: (unit: ResponseUnit, accessToken?: string) =>
    apiRequest<ResponseUnit>('/api/units', {
      method: 'POST',
      body: JSON.stringify(unit),
      accessToken,
    }),

  update: (code: string, unit: Partial<ResponseUnit>, accessToken?: string) =>
    apiRequest<ResponseUnit>(`/api/units/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      body: JSON.stringify(unit),
      accessToken,
    }),

  remove: (code: string, accessToken?: string) =>
    apiRequest<void>(`/api/units/${encodeURIComponent(code)}`, {
      method: 'DELETE',
      accessToken,
    }),
};
