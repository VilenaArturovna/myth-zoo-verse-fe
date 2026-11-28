const numberFormat = new Intl.NumberFormat('ru-RU');
const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
export function formatNumber(value: number) { return numberFormat.format(value); }
export function pluralizeRu(value: number, forms: readonly [string, string, string]) {
  const count = Math.abs(value);
  if (count % 100 >= 11 && count % 100 <= 14) return forms[2];
  if (count % 10 === 1) return forms[0];
  if (count % 10 >= 2 && count % 10 <= 4) return forms[1];
  return forms[2];
}
export function formatCrosses(value: number) { return `${formatNumber(value)} ${pluralizeRu(value, ['крестик', 'крестика', 'крестиков'])}`; }
export function formatDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : dateFormat.format(date);
}

const reportDateFormat = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
function reportTimestamp(value: string | null | undefined): number | null {
  if (typeof value !== 'string') return null;
  const parts = /^(\d{4})-(\d{2})-(\d{2})(?:T|$)/.exec(value);
  if (!parts) return null;
  const [, yearText, monthText, dayText] = parts;
  const year = Number(yearText), month = Number(monthText), day = Number(dayText);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > days[month - 1]) return null;
  const time = /T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(value);
  if (time && (Number(time[1]) > 23 || Number(time[2]) > 59 || Number(time[3] ?? 0) > 59)) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
}
export function formatDateTime(value: string | null | undefined) {
  const timestamp = reportTimestamp(value);
  return timestamp === null ? null : reportDateFormat.format(timestamp);
}
export function formatReportInterval(createdAt: string | null | undefined, submittedAt: string | null | undefined) {
  const start = reportTimestamp(createdAt), end = reportTimestamp(submittedAt);
  if (start === null || end === null || end < start) return null;
  const minutes = Math.floor((end - start) / 60000);
  if (minutes === 0) return 'менее 1 мин';
  return [Math.floor(minutes / 1440) ? `${Math.floor(minutes / 1440)} д` : '', Math.floor(minutes / 60) % 24 ? `${Math.floor(minutes / 60) % 24} ч` : '', minutes % 60 ? `${minutes % 60} мин` : ''].filter(Boolean).join(' ');
}
