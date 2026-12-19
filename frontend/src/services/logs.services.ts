import { apiRequest } from '../../services/apiClient';
import type { Advisory, AuditEntry, IncidentLog } from '../../types/aegis';

export type PublishAdvisoryPayload = Omit<Advisory, 'id' | 'timestamp'>;

export const logsService = {
  listLogs: (accessToken?: string) =>
    apiRequest<IncidentLog[]>('/api/logs', { accessToken }),

  addLog: (
    payload: { incidentId: string; message: string },
    accessToken?: string
  ) =>
    apiRequest<IncidentLog>('/api/logs', {
      method: 'POST',
      body: JSON.stringify(payload),
      accessToken,
    }),

  listAdvisories: (accessToken?: string) =>
    apiRequest<Advisory[]>('/api/advisories', { accessToken }),

  publishAdvisory: (payload: PublishAdvisoryPayload, accessToken?: string) =>
    apiRequest<Advisory>('/api/advisories', {
      method: 'POST',
      body: JSON.stringify(payload),
      accessToken,
    }),

  removeAdvisory: (id: string, accessToken?: string) =>
    apiRequest<void>(`/api/advisories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      accessToken,
    }),

  listAudit: (accessToken?: string) =>
    apiRequest<AuditEntry[]>('/api/audit', { accessToken }),
};
