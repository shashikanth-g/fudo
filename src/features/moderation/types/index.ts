export type {
  ModerationActionKind,
  UserSanctionKind,
  ModerationNoticeKind,
  AppealStatus,
  ModerationActionRow,
  UserSanctionRow,
  ModerationNoticeRow,
  AppealRow,
  AdminModerateContentParams,
  AdminWarnUserParams,
  AdminSuspendUserParams,
  AdminBanUserParams,
  AdminLiftSanctionParams,
  AdminUserModerationSummaryResult,
  AdminListAppealsParams,
  AdminAppealItem,
  AdminResolveAppealParams,
  GetMyRestrictionResult,
  GetMyNoticesParams,
  MyNoticeItem,
  MarkNoticesReadParams,
  SubmitAppealParams,
  ReportReason,
  ReportTargetType,
} from '@/types/database';

export interface AdminModerateContentPayload {
  reportId: string;
  action: 'hide' | 'remove';
  reason: string;
  note?: string | null;
}

export interface AdminWarnUserPayload {
  userId: string;
  reason: string;
  message: string;
  reportId?: string | null;
}

export interface AdminSuspendUserPayload {
  userId: string;
  days: number;
  reason: string;
  message: string;
  reportId?: string | null;
}

export interface AdminBanUserPayload {
  userId: string;
  reason: string;
  message: string;
  reportId?: string | null;
}

export interface AdminLiftSanctionPayload {
  sanctionId: string;
  note?: string | null;
}

export interface AdminUserModerationSummaryPayload {
  userId: string;
}

export interface AdminListAppealsPayload {
  status?: 'open' | 'upheld' | 'overturned' | 'all';
  pageSize?: number;
  pageOffset?: number;
}

export interface AdminResolveAppealPayload {
  appealId: string;
  decision: 'upheld' | 'overturned';
  note: string;
}

export interface GetMyNoticesPayload {
  pageSize?: number;
  pageOffset?: number;
}

export interface MarkNoticesReadPayload {
  ids?: string[] | null;
}

export interface SubmitAppealPayload {
  noticeId: string;
  message: string;
}
