import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { SearchSuggestionResult } from '@/types/database';
import { searchSuggestions } from '../api';

/**
 * Hook to fetch autocomplete suggestions for dishes and places.
 * Debounces typing by 300 ms and executes only when the query has 2+ characters.
 * Silently returns an empty array on error or when below 2 characters.
 */
export function useSearchSuggestions(query: string) {
  const [debouncedQuery, setDebouncedQuery] = useState(query);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(query);
    }, 300);

    return () => {
      clearTimeout(handler);
    };
  }, [query]);

  const trimmed = debouncedQuery.trim();
  const isEnabled = trimmed.length >= 2;

  const { data, isLoading } = useQuery<SearchSuggestionResult[]>({
    queryKey: ['searchSuggestions', trimmed],
    queryFn: () => searchSuggestions(trimmed),
    enabled: isEnabled,
    staleTime: 1000 * 60, // 1 minute
  });

  return {
    suggestions: isEnabled ? (data ?? []) : [],
    isLoading: isEnabled && isLoading,
  };
}
