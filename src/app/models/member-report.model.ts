export type MemberReportStatus = 'OPEN' | 'ACTIONED' | 'DISMISSED';
export type ReportDecision = 'DISMISS' | 'WARN' | 'SUSPEND' | 'REMOVE';
export type ReportedPersonState = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'DELETED' | 'ERASED';

export interface ReportedPerson {
  id: string;
  name: string;
  profileCode: string | null;
  email: string | null;
  state: ReportedPersonState;
}

export interface MemberReport {
  id: string;
  reason: string;
  status: MemberReportStatus;
  actionTaken: 'WARN' | 'SUSPEND' | 'REMOVE' | null;
  adminNote: string | null;
  handledAt: string | null;
  createdAt: string;
  reporter: ReportedPerson;
  reported: ReportedPerson;
  /** Every report ever made about this member, this one included. */
  totalReportsAboutMember: number;
}

export interface MemberReportDetail extends MemberReport {
  otherReports: MemberReport[];
}

export interface MemberReportPage {
  items: MemberReport[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  openCount: number;
}

/** Deleted accounts and what the erasure job will do with them. */
export interface ErasureOverview {
  enabled: boolean;
  retentionDays: number;
  waiting: number;
  due: number;
  held: number;
  overdue: number;
  accounts: Array<{
    id: string;
    name: string;
    deletedAt: string | null;
    eraseAfter: string | null;
    state: 'WAITING' | 'DUE' | 'HELD';
  }>;
}

export interface ErasureDryRun {
  due: number;
  failed: number;
  previews: Array<{ accountId: string; files: number; filesNotOwned: number; rows: Record<string, number> }>;
}
