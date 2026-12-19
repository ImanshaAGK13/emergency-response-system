import { describe, expect, it } from 'vitest';
import { normalizeApiPayload } from '../apiClient';

describe('normalizeApiPayload', () => {
  it('unwraps { success, data } envelopes and maps MongoDB _id to id', () => {
    const raw = {
      success: true,
      count: 1,
      data: [
        { _id: '6600a1b2c3', title: 'Harbor Spill', service: 'COAST_GUARD' },
      ],
    };

    const normalized = normalizeApiPayload<Array<{ id: string; title: string }>>(raw);
    expect(normalized).toHaveLength(1);
    expect(normalized[0].id).toBe('6600a1b2c3');
    expect(normalized[0].title).toBe('Harbor Spill');
  });

  it('preserves existing id fields on plain objects', () => {
    const raw = { id: 'DSP-101', _id: '6600ff', stage: 'Assigned' };
    const normalized = normalizeApiPayload<{ id: string; stage: string }>(raw);
    expect(normalized.id).toBe('DSP-101');
    expect(normalized.stage).toBe('Assigned');
  });
});
