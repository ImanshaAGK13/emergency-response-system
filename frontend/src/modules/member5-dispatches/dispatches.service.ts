import { apiRequest } from '../../services/apiClient';
import type { DispatchRecord, DispatchStage } from '../../types/aegis';

export interface CreateDispatchPayload {
  incidentId: string;
  unitCode: string;
  assignedTime: string;
  etaMinutes: number;
  routeMode?: 'Land' | 'Marine' | 'Air-Med';
  notes: string;
}

export const dispatchesService = {
  list: (accessToken?: string) =>
    apiRequest<DispatchRecord[]>('/api/dispatches', { accessToken }),

  create: (payload: CreateDispatchPayload, accessToken?: string) =>
    apiRequest<DispatchRecord>('/api/dispatches', {
      method: 'POST',
      body: JSON.stringify(payload),
      accessToken,
    }),

  update: (
    id: string,
    payload: { etaMinutes?: number; notes?: string },
    accessToken?: string
  ) =>
    apiRequest<DispatchRecord>(`/api/dispatches/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
      accessToken,
    }),

  updateStage: (id: string, stage: DispatchStage, accessToken?: string) =>
    apiRequest<DispatchRecord>(`/api/dispatches/${encodeURIComponent(id)}/stage`, {
      method: 'PATCH',
      body: JSON.stringify({ stage }),
      accessToken,
    }),

  cancel: (id: string, accessToken?: string) =>
    apiRequest<void>(`/api/dispatches/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      accessToken,
    }),
};
