// What the "Refresh from Apple Health" button tells people when it finishes.
// No native imports.

export const HEALTH_UNAVAILABLE =
  'Apple Health isn’t available on this device. Your streak still counts workouts you log in Sigamos.';

export function refreshSummary(result: { workoutsUpserted: number; daysUpserted: number }): string {
  const { workoutsUpserted: workouts, daysUpserted: days } = result;
  if (workouts === 0 && days === 0) {
    return 'No workouts or activity found in Apple Health for the last 12 weeks. If that looks wrong, check that Sigamos has access in the Health app.';
  }
  const parts = [];
  if (workouts > 0) parts.push(`${workouts} workout${workouts === 1 ? '' : 's'}`);
  if (days > 0) parts.push(`${days} day${days === 1 ? '' : 's'} of activity`);
  return `Synced ${parts.join(' and ')} from Apple Health.`;
}
