import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { adminListReports } from '../api';
import { AdminReportItem, ReportStatus, ReportTargetType } from '../types';

const PAGE_SIZE = 20;

export function useAdminReports(
  status: ReportStatus | 'all' = 'open',
  targetType: ReportTargetType | null = null
) {
  const { user } = useSession();
  const userId = user?.id;

  const query = useInfiniteQuery<AdminReportItem[]>({
    queryKey: ['admin', 'reports', userId, status, targetType ?? 'all'],
    queryFn: ({ pageParam = 0 }) =>
      adminListReports({
        status,
        targetType,
        pageSize: PAGE_SIZE,
        pageOffset: pageParam as number,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < PAGE_SIZE) {
        return undefined;
      }
      return allPages.length * PAGE_SIZE;
    },
    enabled: Boolean(userId),
    staleTime: 1000 * 30,
  });

  const reports = useMemo(() => {
    if (!query.data?.pages) return [];
    const seen = new Set<string>();
    const deduplicated: AdminReportItem[] = [];

    for (const page of query.data.pages) {
      for (const item of page) {
        if (!seen.has(item.report_id)) {
          seen.add(item.report_id);
          deduplicated.push(item);
        }
      }
    }

    return deduplicated;
  }, [query.data]);

  return {
    ...query,
    reports,
  };
}
