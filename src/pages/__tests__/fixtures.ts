import type { ReportDetail, ReportStatus, ReportSummary } from '@/reports/types';
import type { User } from '@/auth/types';

export const user: User = { id: 'test-user', username: 'Участник', email: 'test@example.com', emailVerifiedAt: '2026-01-01T00:00:00Z', avatarUrl: null, firstName: 'Вилена', hasPassword: true, role: 'user', totalStitches: 12345, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };
export function report(status: ReportStatus, id: string = status): ReportSummary {
  return { id, status, codeWord: `Слово ${id}`, stitchesNormalized: 250 };
}
export function detail(summary: ReportSummary): ReportDetail {
  return { ...summary, createdAt: '2026-11-15T12:00:00Z', approvedAt: summary.status === 'approved' ? '2026-11-16T12:00:00Z' : null, reviewerComment: summary.status === 'rejected' ? 'Не видно кодовое слово' : null, userComment: null };
}
