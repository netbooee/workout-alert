import { describe, expect, it } from 'vitest';

import { refreshSummary } from './refresh-summary';

describe('refreshSummary', () => {
  it('says plainly when Apple Health had nothing', () => {
    expect(refreshSummary({ workoutsUpserted: 0, daysUpserted: 0 })).toMatch(/^No workouts or activity found/);
  });

  it('counts workouts and days', () => {
    expect(refreshSummary({ workoutsUpserted: 3, daysUpserted: 14 })).toBe(
      'Synced 3 workouts and 14 days of activity from Apple Health.',
    );
  });

  it('uses the singular for one', () => {
    expect(refreshSummary({ workoutsUpserted: 1, daysUpserted: 0 })).toBe('Synced 1 workout from Apple Health.');
    expect(refreshSummary({ workoutsUpserted: 0, daysUpserted: 1 })).toBe(
      'Synced 1 day of activity from Apple Health.',
    );
  });
});
