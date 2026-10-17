import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import { SuggestPlaceParams } from '@/types/database';

export function mapSuggestionErrorMessage(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('network') ||
    lower.includes('fetch failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('offline')
  ) {
    return strings.suggestions.errors.offline;
  }

  if (lower.includes('daily suggestion limit reached')) {
    return strings.suggestions.errors.dailyLimit;
  }

  if (lower.includes('place name must be between')) {
    return strings.suggestions.errors.nameRequired;
  }

  if (lower.includes('area must be at most')) {
    return strings.suggestions.errors.areaTooLong;
  }

  if (lower.includes('note must be at most')) {
    return strings.suggestions.errors.noteTooLong;
  }

  return rawMessage || strings.suggestions.errors.generic;
}

export async function suggestPlace(params: SuggestPlaceParams): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('suggest_place', {
      p_name: params.p_name,
      p_area: params.p_area ?? null,
      p_note: params.p_note ?? null,
    });

    if (error) {
      throw new Error(mapSuggestionErrorMessage(error.message));
    }

    return data as string;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.suggestions.errors.generic);
  }
}
