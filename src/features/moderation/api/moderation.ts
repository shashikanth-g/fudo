import { supabase } from '@/lib/supabase';
import {
  AdminAppealItem,
  AdminBanUserPayload,
  AdminLiftSanctionPayload,
  AdminListAppealsPayload,
  AdminModerateContentPayload,
  AdminResolveAppealPayload,
  AdminSuspendUserPayload,
  AdminUserModerationSummaryPayload,
  AdminUserModerationSummaryResult,
  AdminWarnUserPayload,
  GetMyNoticesPayload,
  GetMyRestrictionResult,
  MarkNoticesReadPayload,
  MyNoticeItem,
  SubmitAppealPayload,
} from '../types';
import { mapModerationError } from '../utils/error-mapper';

export async function adminModerateContent(
  payload: AdminModerateContentPayload
): Promise<string> {
  const { data, error } = await supabase.rpc('admin_moderate_content', {
    p_report_id: payload.reportId,
    p_action: payload.action,
    p_reason: payload.reason,
    p_note: payload.note ?? null,
  });

  if (error) {
    throw new Error(mapModerationError(error));
  }
  return data as string;
}

export async function adminWarnUser(
  payload: AdminWarnUserPayload
): Promise<string> {
  const { data, error } = await supabase.rpc('admin_warn_user', {
    p_user_id: payload.userId,
    p_reason: payload.reason,
    p_message: payload.message,
    p_report_id: payload.reportId ?? null,
  });

  if (error) {
    throw new Error(mapModerationError(error));
  }
  return data as string;
}

export async function adminSuspendUser(
  payload: AdminSuspendUserPayload
): Promise<string> {
  const { data, error } = await supabase.rpc('admin_suspend_user', {
    p_user_id: payload.userId,
    p_days: payload.days,
    p_reason: payload.reason,
    p_message: payload.message,
    p_report_id: payload.reportId ?? null,
  });

  if (error) {
    throw new Error(mapModerationError(error));
  }
  return data as string;
}

export async function adminBanUser(
  payload: AdminBanUserPayload
): Promise<string> {
  const { data, error } = await supabase.rpc('admin_ban_user', {
    p_user_id: payload.userId,
    p_reason: payload.reason,
    p_message: payload.message,
    p_report_id: payload.reportId ?? null,
  });

  if (error) {
    throw new Error(mapModerationError(error));
  }
  return data as string;
}

export async function adminLiftSanction(
  payload: AdminLiftSanctionPayload
): Promise<void> {
  const { error } = await supabase.rpc('admin_lift_sanction', {
    p_sanction_id: payload.sanctionId,
    p_note: payload.note ?? null,
  });

  if (error) {
    throw new Error(mapModerationError(error));
  }
}

export async function adminUserModerationSummary(
  payload: AdminUserModerationSummaryPayload
): Promise<AdminUserModerationSummaryResult> {
  const { data, error } = await supabase.rpc('admin_user_moderation_summary', {
    p_user_id: payload.userId,
  });

  if (error) {
    throw new Error(mapModerationError(error));
  }

  const rows = (data as AdminUserModerationSummaryResult[]) || [];
  if (rows.length > 0) {
    return rows[0];
  }

  return {
    warnings: 0,
    removals: 0,
    suspensions: 0,
    bans: 0,
    active_sanction_id: null,
    active_kind: null,
    active_until: null,
  };
}

export async function adminListAppeals(
  payload: AdminListAppealsPayload
): Promise<AdminAppealItem[]> {
  const { data, error } = await supabase.rpc('admin_list_appeals', {
    p_status: payload.status ?? 'open',
    p_page_size: payload.pageSize ?? 20,
    p_page_offset: payload.pageOffset ?? 0,
  });

  if (error) {
    throw new Error(mapModerationError(error));
  }

  return (data as AdminAppealItem[]) || [];
}

export async function adminOpenAppealCount(): Promise<number> {
  const { data, error } = await supabase.rpc('admin_open_appeal_count');

  if (error) {
    throw new Error(mapModerationError(error));
  }

  return typeof data === 'number' ? data : 0;
}

export async function adminResolveAppeal(
  payload: AdminResolveAppealPayload
): Promise<string> {
  const { data, error } = await supabase.rpc('admin_resolve_appeal', {
    p_appeal_id: payload.appealId,
    p_decision: payload.decision,
    p_note: payload.note,
  });

  if (error) {
    throw new Error(mapModerationError(error));
  }

  return (data as string) || '';
}

export async function getMyRestriction(): Promise<GetMyRestrictionResult | null> {
  const { data, error } = await supabase.rpc('get_my_restriction');

  if (error) {
    throw new Error(mapModerationError(error));
  }

  const rows = (data as GetMyRestrictionResult[]) || [];
  return rows.length > 0 ? rows[0] : null;
}

export async function getMyNotices(
  payload: GetMyNoticesPayload
): Promise<MyNoticeItem[]> {
  const { data, error } = await supabase.rpc('get_my_notices', {
    p_page_size: payload.pageSize ?? 20,
    p_page_offset: payload.pageOffset ?? 0,
  });

  if (error) {
    throw new Error(mapModerationError(error));
  }

  return (data as MyNoticeItem[]) || [];
}

export async function getUnreadNoticeCount(): Promise<number> {
  const { data, error } = await supabase.rpc('get_unread_notice_count');

  if (error) {
    throw new Error(mapModerationError(error));
  }

  return typeof data === 'number' ? data : 0;
}

export async function markNoticesRead(
  payload: MarkNoticesReadPayload
): Promise<number> {
  const { data, error } = await supabase.rpc('mark_notices_read', {
    p_ids: payload.ids ?? null,
  });

  if (error) {
    throw new Error(mapModerationError(error));
  }

  return typeof data === 'number' ? data : 0;
}

export async function submitAppeal(
  payload: SubmitAppealPayload
): Promise<string> {
  const { data, error } = await supabase.rpc('submit_appeal', {
    p_notice_id: payload.noticeId,
    p_message: payload.message,
  });

  if (error) {
    throw new Error(mapModerationError(error));
  }

  return data as string;
}
