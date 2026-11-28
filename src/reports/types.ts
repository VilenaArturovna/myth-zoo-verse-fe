export type ReportStatus = 'draft' | 'pending' | 'inReview' | 'approved' | 'rejected';

// GET /reports/my returns this array in createdAt DESC order, without pagination.
export interface ReportSummary {
  id: string;
  status: ReportStatus;
  codeWord: string;
  stitchesNormalized: number;
  createdAt?: string | null;
  submittedAt?: string | null;
  approvedAt?: string | null;
}

// Only owner-facing fields from GET /reports/:id are retained by the frontend.
export interface ReportDetail extends ReportSummary {
  createdAt: string;
  startPhotoKey?: string | null;
  finishPhotoKey?: string | null;
  screenshotPhotoKey?: string | null;
  crosses?: number;
  halfCrosses?: number;
  backstitch?: number;
  petits?: number;
  beads?: number;
  approvedAt: string | null;
  userComment: string | null;
  reviewerComment: string | null;
}
