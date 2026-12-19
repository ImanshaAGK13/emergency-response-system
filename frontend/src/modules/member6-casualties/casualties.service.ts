import { apiRequest } from '../../services/apiClient';
import type { Casualty } from '../../types/aegis';

export type SaveCasualtyPayload = Omit<Casualty, 'id'> & { id?: string };

export const casualtiesService = {
  list: (accessToken?: string) =>
    apiRequest<Casualty[]>('/api/casualties', { accessToken }),

  create: (payload: SaveCasualtyPayload, accessToken?: string) =>
    apiRequest<Casualty>('/api/casualties', {
      method: 'POST',
      body: JSON.stringify(payload),
      accessToken,
    }),

  update: (id: string, payload: Partial<SaveCasualtyPayload>, accessToken?: string) =>
    apiRequest<Casualty>(`/api/casualties/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
      accessToken,
    }),

  remove: (id: string, accessToken?: string) =>
    apiRequest<void>(`/api/casualties/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      accessToken,
    }),
};
