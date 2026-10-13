import { useCallback, useMemo, useState } from 'react';
import { DietType, PriceTier } from '@/types/database';
import { CategoryFilterValue, MapFiltersState } from '../types';

export interface UseMapFiltersReturn extends MapFiltersState {
  activeCount: number;
  hasActiveFilters: boolean;
  setQuery: (q: string) => void;
  clearQuery: () => void;
  setSelectedType: (type: CategoryFilterValue) => void;
  setTiers: (tiers: PriceTier[]) => void;
  toggleTier: (tier: PriceTier) => void;
  setDiets: (diets: DietType[]) => void;
  toggleDiet: (diet: DietType) => void;
  setMinRating: (rating: number) => void;
  setOpenNow: (open: boolean) => void;
  toggleOpenNow: () => void;
  applyFilters: (newFilters: {
    tiers: PriceTier[];
    diets: DietType[];
    minRating: number;
  }) => void;
  reset: () => void;
  resetSheetFilters: () => void;
}

/**
 * Hook to manage all map search and filter state in one place.
 */
export function useMapFilters(initialState?: Partial<MapFiltersState>): UseMapFiltersReturn {
  const [query, setQuery] = useState<string>(initialState?.query ?? '');
  const [selectedType, setSelectedType] = useState<CategoryFilterValue>(
    initialState?.selectedType ?? 'all'
  );
  const [tiers, setTiers] = useState<PriceTier[]>(initialState?.tiers ?? []);
  const [diets, setDiets] = useState<DietType[]>(initialState?.diets ?? []);
  const [minRating, setMinRating] = useState<number>(initialState?.minRating ?? 0);
  const [openNow, setOpenNow] = useState<boolean>(initialState?.openNow ?? false);

  const clearQuery = useCallback(() => {
    setQuery('');
  }, []);

  const toggleTier = useCallback((tier: PriceTier) => {
    setTiers(prev => (prev.includes(tier) ? prev.filter(t => t !== tier) : [...prev, tier]));
  }, []);

  const toggleDiet = useCallback((diet: DietType) => {
    setDiets(prev => (prev.includes(diet) ? prev.filter(d => d !== diet) : [...prev, diet]));
  }, []);

  const toggleOpenNow = useCallback(() => {
    setOpenNow(prev => !prev);
  }, []);

  const applyFilters = useCallback(
    (newFilters: { tiers: PriceTier[]; diets: DietType[]; minRating: number }) => {
      setTiers(newFilters.tiers);
      setDiets(newFilters.diets);
      setMinRating(newFilters.minRating);
    },
    []
  );

  const reset = useCallback(() => {
    setQuery('');
    setSelectedType('all');
    setTiers([]);
    setDiets([]);
    setMinRating(0);
    setOpenNow(false);
  }, []);

  const resetSheetFilters = useCallback(() => {
    setTiers([]);
    setDiets([]);
    setMinRating(0);
  }, []);

  // Active count for the filters badge (reflecting filters configured in the sheet)
  const activeCount = useMemo(() => {
    let count = 0;
    if (tiers.length > 0) count += tiers.length;
    if (diets.length > 0) count += diets.length;
    if (minRating > 0) count += 1;
    return count;
  }, [tiers.length, diets.length, minRating]);

  // Overall check if any filter or query is active
  const hasActiveFilters = useMemo(() => {
    return (
      query.trim().length > 0 ||
      selectedType !== 'all' ||
      tiers.length > 0 ||
      diets.length > 0 ||
      minRating > 0 ||
      openNow
    );
  }, [query, selectedType, tiers.length, diets.length, minRating, openNow]);

  return {
    query,
    selectedType,
    tiers,
    diets,
    minRating,
    openNow,
    activeCount,
    hasActiveFilters,
    setQuery,
    clearQuery,
    setSelectedType,
    setTiers,
    toggleTier,
    setDiets,
    toggleDiet,
    setMinRating,
    setOpenNow,
    toggleOpenNow,
    applyFilters,
    reset,
    resetSheetFilters,
  };
}
