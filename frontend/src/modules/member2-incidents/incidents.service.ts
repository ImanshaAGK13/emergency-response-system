import { apiRequest } from '../../services/apiClient';
import type { Incident } from '../../types/aegis';

export type SaveIncidentPayload = Omit<Incident, 'id' | 'reportedAt' | 'mapX' | 'mapY'> & {
  id?: string;
};

export const incidentsService = {
  list: (accessToken?: string) =>
    apiRequest<Incident[]>('/api/incidents', { accessToken }),

  getById: (id: string, accessToken?: string) =>
    apiRequest<Incident>(`/api/incidents/${encodeURIComponent(id)}`, { accessToken }),

  create: (payload: SaveIncidentPayload, accessToken?: string) =>
    apiRequest<Incident>('/api/incidents', {
      method: 'POST',
      body: JSON.stringify(payload),
      accessToken,
    }),

  update: (id: string, payload: Partial<SaveIncidentPayload>, accessToken?: string) =>
    apiRequest<Incident>(`/api/incidents/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
      accessToken,
    }),

  archive: (id: string, archived: boolean, accessToken?: string) =>
    apiRequest<Incident>(`/api/incidents/${encodeURIComponent(id)}/archive`, {
      method: 'PATCH',
      body: JSON.stringify({ archived }),
      accessToken,
    }),

  remove: (id: string, accessToken?: string) =>
    apiRequest<void>(`/api/incidents/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      accessToken,
    }),
};
