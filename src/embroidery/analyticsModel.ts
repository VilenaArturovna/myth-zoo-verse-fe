export interface ExactRate { value: string; numerator: string; denominator: string }
export interface Tempo {
  unit: 'normalizedStitches' | 'percentagePoints'; period: { from: string; to: string } | null; dayCount: number; dayBasis: 'active' | 'calendar'; volume: string | null; ratePerDay: ExactRate | null; reason: 'insufficient_data' | null; detail: string | null;
}
export interface StatisticsSummary {
  hasEntries: boolean; entryCount: string; normalizedStitches: string | null; percentageDelta: string | null;
  time: { recordedMinutes: string; diaryMinutes: string; initialMinutes: string; entriesWithoutTime: string; entriesWithZeroTime: string; allEntriesHaveTime: boolean | null };
  hourlySpeed: { rate: ExactRate | null; reason: string | null };
}
export interface StatisticsResponse {
  period: { from: string; to: string; groupBy: string; timeZone: string; asOf: string };
  summary: StatisticsSummary; buckets: (StatisticsSummary & { periodStart: string })[]; tempo30?: Tempo;
}
export interface StatisticsParams { period: 'week' | 'month' | 'range'; timeZone: string; date?: string; from?: string; to?: string; groupBy?: 'day' | 'week' | 'month' }
export interface ForecastEstimate {
  date: string | null; days: string | null; approximate: true; remaining: string | null; tempo: Tempo | null;
  reason: 'insufficient_data' | 'zero_rate' | 'completed' | 'not_in_progress' | 'not_applicable' | 'out_of_range' | null; detail: string | null;
}
export interface ForecastResponse { asOf: string; timeZone: string; project: ForecastEstimate; user: ForecastEstimate }
