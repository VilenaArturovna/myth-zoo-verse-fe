import type { ForecastResponse, StatisticsResponse } from './analyticsModel';
export const statisticsFixture: StatisticsResponse = {
  period: { from: '2026-11-01', to: '2026-11-30', groupBy: 'day', timeZone: 'UTC', asOf: '2026-11-28' },
  summary: { hasEntries: false, entryCount: '0', normalizedStitches: '0', percentageDelta: null, time: { recordedMinutes: '0', initialMinutes: '0', diaryMinutes: '0', entriesWithoutTime: '0', entriesWithZeroTime: '0', allEntriesHaveTime: null }, hourlySpeed: { rate: null, reason: 'insufficient_data' } }, buckets: [],
};
export const forecastFixture: ForecastResponse = {
  asOf: '2026-11-28', timeZone: 'UTC',
  project: { date: null, days: null, approximate: true, remaining: null, tempo: null, reason: 'insufficient_data', detail: 'unknown_plan' },
  user: { date: null, days: null, approximate: true, remaining: null, tempo: null, reason: 'insufficient_data', detail: 'unknown_plan' },
};
