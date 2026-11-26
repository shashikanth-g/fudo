import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import {
  AdminReportItem,
  ReportReason,
  ReportStatus,
  ReportTargetType,
} from '../types';

export function mapReportErrorMessage(err: unknown): string {
  if (!err) return strings.reports.errors.generic;

  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message: unknown }).message)
      : String(err);

  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : undefined;

  if (__DEV__) {
    console.warn(
      `[Reports API Error]${rawCode ? ` (code: ${rawCode})` : ''}:`,
      rawMessage,
      err
    );
  }

  const lower = rawMessage.toLowerCase();

  if (lower.includes('network') || lower.includes('offline') || lower.includes('failed to fetch')) {
    return strings.reports.errors.offline;
  }
  if (lower.includes('already reported')) {
    return strings.reports.errors.alreadyReported;
  }
  if (lower.includes('cannot report your own content')) {
    return strings.reports.errors.selfReport;
  }
  if (lower.includes('content is not available')) {
    return strings.reports.errors.notAvailable;
  }
  if (lower.includes('too many reports')) {
    return strings.reports.errors.rateLimit;
  }
  if (lower.includes('valid reason')) {
    return strings.reports.errors.chooseReason;
  }
  if (lower.includes('details are too long')) {
    return strings.reports.errors.detailsTooLong;
  }
  if (lower.includes('invalid report type')) {
    return strings.reports.errors.invalidType;
  }
  if (lower.includes('42501') || lower.includes('not authorized')) {
    return strings.reports.errors.notAuthorized;
  }
  if (lower.includes('note is required')) {
    return strings.reports.errors.noteRequired;
  }
  if (lower.includes('report not found')) {
    return strings.reports.errors.notFound;
  }
  if (lower.includes('28000') || lower.includes('not signed in')) {
    return strings.reports.errors.notSignedIn;
  }

  return rawMessage || strings.reports.errors.generic;
}

export interface ReportContentPayload {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details?: string | null;
}

export async function reportContent({
  targetType,
  targetId,
  reason,
  details,
}: ReportContentPayload): Promise<string> {
  const { data, error } = await supabase.rpc('report_content', {
    p_target_type: targetType,
    p_target_id: targetId,
    p_reason: reason,
    p_details: details ?? null,
  });

  if (error) {
    throw new Error(mapReportErrorMessage(error));
  }

  return data as string;
}

export interface AdminListReportsPayload {
  status?: ReportStatus | 'all';
  targetType?: ReportTargetType | null;
  pageSize?: number;
  pageOffset?: number;
}

export async function adminListReports({
  status = 'open',
  targetType = null,
  pageSize = 20,
  pageOffset = 0,
}: AdminListReportsPayload = {}): Promise<AdminReportItem[]> {
  const { data, error } = await supabase.rpc('admin_list_reports', {
    p_status: status,
    p_target_type: targetType ?? null,
    p_page_size: pageSize,
    p_page_offset: pageOffset,
  });

  if (error) {
    throw new Error(mapReportErrorMessage(error));
  }

  return (data as AdminReportItem[]) || [];
}

export interface AdminSetReportStatusPayload {
  reportId: string;
  status: 'reviewing' | 'dismissed';
  note?: string | null;
}

export async function adminSetReportStatus({
  reportId,
  status,
  note,
}: AdminSetReportStatusPayload): Promise<string> {
  const { data, error } = await supabase.rpc('admin_set_report_status', {
    p_report_id: reportId,
    p_status: status,
    p_note: note ?? null,
  });

  if (error) {
    throw new Error(mapReportErrorMessage(error));
  }

  return data as string;
}

export async function adminOpenReportCount(): Promise<number> {
  const { data, error } = await supabase.rpc('admin_open_report_count');

  if (error) {
    throw new Error(mapReportErrorMessage(error));
  }

  return typeof data === 'number' ? data : 0;
}
