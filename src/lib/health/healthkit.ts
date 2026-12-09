// Thin wrapper over @kingstinct/react-native-healthkit: permissions and the
// queries we sync. Everything returned here is plain data (no native proxies).

import {
  AuthorizationRequestStatus,
  getRequestStatusForAuthorization,
  isHealthDataAvailable,
  queryStatisticsCollectionForQuantity,
  queryWorkoutSamplesWithAnchor,
  requestAuthorization,
  WorkoutActivityType,
  WorkoutTypeIdentifier,
  type QuantityTypeIdentifier,
  type StatisticsOptions,
} from '@kingstinct/react-native-healthkit';

import type { DailyStat, HealthWorkoutInput } from '@/lib/health/mapping';
import { PERMISSION_TIMEOUT_MS, QUERY_TIMEOUT_MS, withTimeout } from '@/lib/health/timeout';
import { startOfDay } from '@/lib/week';

const READ_TYPES = [
  WorkoutTypeIdentifier,
  'HKQuantityTypeIdentifierStepCount',
  'HKQuantityTypeIdentifierActiveEnergyBurned',
  'HKQuantityTypeIdentifierAppleExerciseTime',
  'HKQuantityTypeIdentifierHeartRate',
  'HKQuantityTypeIdentifierRestingHeartRate',
] as const;

export function healthAvailable(): boolean {
  try {
    return isHealthDataAvailable();
  } catch {
    return false;
  }
}

/**
 * Shows the Health permission sheet, but only when iOS says the question
 * hasn't been answered yet; iOS remembers the answer. iOS never reveals whether
 * read access was denied, so a denied permission simply looks like no data.
 *
 * Every call is time-limited: on some devices (iPad running this iPhone app)
 * HealthKit never calls back, and we must not wait on it forever.
 */
export async function requestHealthPermissions(): Promise<void> {
  const status = await withTimeout(getRequestStatusForAuthorization({ toRead: READ_TYPES }), QUERY_TIMEOUT_MS);
  if (status === AuthorizationRequestStatus.unnecessary) return;
  await withTimeout(requestAuthorization({ toRead: READ_TYPES }), PERMISSION_TIMEOUT_MS);
}

export interface WorkoutChanges {
  workouts: HealthWorkoutInput[];
  deletedIds: string[];
  newAnchor: string;
}

/** Workouts added or deleted since `anchor` (or since `since` on the first sync). */
export async function fetchWorkoutChanges(since: Date, anchor?: string): Promise<WorkoutChanges> {
  const res = await withTimeout(
    queryWorkoutSamplesWithAnchor({
      limit: 0,
      anchor,
      filter: { date: { startDate: since } },
    }),
    QUERY_TIMEOUT_MS,
  );

  const workouts: HealthWorkoutInput[] = [];
  for (const w of res.workouts) {
    let avgHeartRate: number | undefined;
    let maxHeartRate: number | undefined;
    try {
      const hr = await withTimeout(w.getStatistic('HKQuantityTypeIdentifierHeartRate', 'count/min'), QUERY_TIMEOUT_MS);
      avgHeartRate = hr?.averageQuantity?.quantity;
      maxHeartRate = hr?.maximumQuantity?.quantity;
    } catch {
      // No heart rate recorded for this workout (e.g. logged manually), or HealthKit didn't answer.
    }
    workouts.push({
      uuid: w.uuid,
      activityType: WorkoutActivityType[w.workoutActivityType] ?? 'other',
      startDate: w.startDate,
      endDate: w.endDate,
      totalEnergyBurned: w.totalEnergyBurned,
      totalDistance: w.totalDistance,
      avgHeartRate,
      maxHeartRate,
      sourceName: w.sourceRevision?.source?.name,
    });
    w.dispose();
  }

  return {
    workouts,
    deletedIds: res.deletedSamples.map((d) => d.uuid),
    newAnchor: res.newAnchor,
  };
}

async function dailyCollection(
  identifier: QuantityTypeIdentifier,
  statistic: StatisticsOptions,
  unit: string,
  since: Date,
): Promise<DailyStat[]> {
  const results = await withTimeout(
    queryStatisticsCollectionForQuantity(
      identifier,
      [statistic],
      startOfDay(new Date()),
      { day: 1 },
      { filter: { date: { startDate: since } }, unit },
    ),
    QUERY_TIMEOUT_MS,
  );
  return results.map((r) => ({
    startDate: r.startDate,
    value: (statistic === 'cumulativeSum' ? r.sumQuantity : r.averageQuantity)?.quantity,
  }));
}

export async function fetchDailyStats(since: Date) {
  const [steps, activeKcal, exerciseMin, restingHr] = await Promise.all([
    dailyCollection('HKQuantityTypeIdentifierStepCount', 'cumulativeSum', 'count', since),
    dailyCollection('HKQuantityTypeIdentifierActiveEnergyBurned', 'cumulativeSum', 'kcal', since),
    dailyCollection('HKQuantityTypeIdentifierAppleExerciseTime', 'cumulativeSum', 'min', since),
    dailyCollection('HKQuantityTypeIdentifierRestingHeartRate', 'discreteAverage', 'count/min', since),
  ]);
  return { steps, activeKcal, exerciseMin, restingHr };
}
