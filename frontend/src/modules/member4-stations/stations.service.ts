import { apiRequest } from '../../services/apiClient';
import type { Station } from '../../types/aegis';

export type SaveStationPayload = Omit<Station, 'id' | 'mapX' | 'mapY'> & { id?: string };

export const stationsService = {
  list: (accessToken?: string) =>
    apiRequest<Station[]>('/api/stations', { accessToken }),

  create: (payload: SaveStationPayload, accessToken?: string) =>
    apiRequest<Station>('/api/stations', {
      method: 'POST',
      body: JSON.stringify(payload),
      accessToken,
    }),

  update: (id: string, payload: Partial<SaveStationPayload>, accessToken?: string) =>
    apiRequest<Station>(`/api/stations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
      accessToken,
    }),

  remove: (id: string, accessToken?: string) =>
    apiRequest<void>(`/api/stations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      accessToken,
    }),
};
