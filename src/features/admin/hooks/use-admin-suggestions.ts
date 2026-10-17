import { useMemo } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { AdminSuggestionItem, SuggestionStatus } from '@/types/database';
import { listAdminSuggestions } from '../api';

const PAGE_SIZE = 20;

/**
 * Infinite query hook for listing place suggestions for admin moderation.
 */
export function useAdminSuggestions(status: SuggestionStatus = 'new') {
  const { session } = useSession();
  const userId = session?.user?.id;

  const query = useInfiniteQuery<AdminSuggestionItem[]>({
    queryKey: ['admin-suggestions', userId, status],
    queryFn: ({ pageParam = 0 }) =>
      listAdminSuggestions({
        p_status: status,
        p_page_size: PAGE_SIZE,
        p_page_offset: pageParam as number,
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

  const suggestions = useMemo(() => {
    if (!query.data?.pages) return [];
    const seen = new Set<string>();
    const deduplicated: AdminSuggestionItem[] = [];

    for (const page of query.data.pages) {
      for (const item of page) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          deduplicated.push(item);
        }
      }
    }

    return deduplicated;
  }, [query.data]);

  return {
    ...query,
    suggestions,
  };
}

/**
 * Query hook to count new suggestions for the admin overview badge.
 */
export function useAdminNewSuggestionsCount() {
  const { session } = useSession();
  const userId = session?.user?.id;

  return useQuery<number>({
    queryKey: ['admin-suggestions', userId, 'count-new'],
    queryFn: async () => {
      const items = await listAdminSuggestions({
        p_status: 'new',
        p_page_size: 50,
        p_page_offset: 0,
      });
      return items.length;
    },
    enabled: Boolean(userId),
    staleTime: 1000 * 30,
  });
}
