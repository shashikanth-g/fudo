import { strings } from '@/config';
import { supabase } from '@/lib/supabase';
import {
  AdminListActionsParams,
  AdminListActionsResult,
  AdminListClaimsParams,
  AdminListClaimsResult,
  AdminListOwnersParams,
  AdminListOwnersResult,
  AdminListPendingPlacesParams,
  AdminListPendingPlacesResult,
  AdminListPlacesParams,
  AdminListPlacesResult,
  AdminListSuggestionsParams,
  AdminOverviewResult,
  AdminReviewClaimParams,
  AdminReviewPlaceParams,
  AdminReviewSuggestionParams,
  AdminSetVerifiedParams,
  AdminSuggestionItem,
} from '@/types/database';
import { findSimilarPlaces } from '@/features/places/api';

/**
 * Maps raw backend/RPC error messages to localized, user-friendly copy.
 */
export function mapAdminErrorMessage(err: unknown): string {
  if (!err) return strings.admin.errors.generic;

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
      `[Admin API Error]${rawCode ? ` (code: ${rawCode})` : ''}:`,
      rawMessage,
      err
    );
  }

  const lower = rawMessage.toLowerCase();

  if (lower.includes('42501') || lower.includes('not authorized')) {
    return strings.admin.errors.notAuthorized;
  }
  if (lower.includes('at least 3 characters') || lower.includes('reason is required')) {
    return strings.admin.errors.reasonRequired;
  }
  if (lower.includes('already has a verified owner')) {
    return strings.admin.errors.placeAlreadyOwned;
  }
  if (
    lower.includes('only pending claims can be approved') ||
    lower.includes('claim not found')
  ) {
    return strings.admin.errors.claimAlreadyHandled;
  }
  if (
    lower.includes('network') ||
    lower.includes('fetch failed') ||
    lower.includes('failed to fetch')
  ) {
    return strings.admin.errors.networkError;
  }

  return strings.admin.errors.generic;
}

/**
 * Checks whether current authenticated user has administrative privileges.
 */
export async function checkIsAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_admin');
  if (error) {
    throw new Error(mapAdminErrorMessage(error));
  }
  return Boolean(data);
}

/**
 * Fetches high-level operational counts across the system.
 */
export async function getAdminOverview(): Promise<AdminOverviewResult> {
  try {
    const { data, error } = await supabase.rpc('admin_overview');
    if (error) {
      throw new Error(mapAdminErrorMessage(error));
    }
    if (!data || data.length === 0) {
      return {
        pending_places: 0,
        pending_claims: 0,
        approved_places: 0,
        total_users: 0,
        owner_accounts: 0,
        verified_owners: 0,
        total_reviews: 0,
        reviews_last_7_days: 0,
      };
    }
    return data[0] as AdminOverviewResult;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.admin.errors.generic);
  }
}

/**
 * Lists places awaiting review, ordered oldest first.
 */
export async function getAdminPendingPlaces(
  params?: AdminListPendingPlacesParams
): Promise<AdminListPendingPlacesResult[]> {
  try {
    const { data, error } = await supabase.rpc('admin_list_pending_places', {
      p_page_size: params?.p_page_size ?? 20,
      p_page_offset: params?.p_page_offset ?? 0,
    });

    if (error) {
      throw new Error(mapAdminErrorMessage(error));
    }

    return (data ?? []) as AdminListPendingPlacesResult[];
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.admin.errors.generic);
  }
}

/**
 * Lists ownership claims filtered by status.
 */
export async function getAdminClaims(
  params?: AdminListClaimsParams
): Promise<AdminListClaimsResult[]> {
  try {
    const { data, error } = await supabase.rpc('admin_list_claims', {
      p_status: params?.p_status ?? 'pending',
      p_page_size: params?.p_page_size ?? 20,
      p_page_offset: params?.p_page_offset ?? 0,
    });

    if (error) {
      throw new Error(mapAdminErrorMessage(error));
    }

    return (data ?? []) as AdminListClaimsResult[];
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.admin.errors.generic);
  }
}

/**
 * Searches and lists places by name and optional status filter.
 */
export async function getAdminPlaces(
  params?: AdminListPlacesParams
): Promise<AdminListPlacesResult[]> {
  try {
    const { data, error } = await supabase.rpc('admin_list_places', {
      p_query: params?.p_query ?? null,
      p_status: params?.p_status ?? null,
      p_page_size: params?.p_page_size ?? 20,
      p_page_offset: params?.p_page_offset ?? 0,
    });

    if (error) {
      throw new Error(mapAdminErrorMessage(error));
    }

    return (data ?? []) as AdminListPlacesResult[];
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.admin.errors.generic);
  }
}

/**
 * Lists owner profiles and users with owned places.
 */
export async function getAdminOwners(
  params?: AdminListOwnersParams
): Promise<AdminListOwnersResult[]> {
  try {
    const { data, error } = await supabase.rpc('admin_list_owners', {
      p_page_size: params?.p_page_size ?? 20,
      p_page_offset: params?.p_page_offset ?? 0,
    });

    if (error) {
      throw new Error(mapAdminErrorMessage(error));
    }

    return (data ?? []) as AdminListOwnersResult[];
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.admin.errors.generic);
  }
}

/**
 * Approves, rejects, or reopens a place submission.
 */
export async function reviewAdminPlace(
  params: AdminReviewPlaceParams
): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('admin_review_place', {
      p_place_id: params.p_place_id,
      p_decision: params.p_decision,
      p_reason: params.p_reason ?? null,
    });

    if (error) {
      throw new Error(mapAdminErrorMessage(error));
    }

    return (data as string) ?? params.p_decision;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.admin.errors.generic);
  }
}

/**
 * Approves or rejects an ownership claim.
 */
export async function reviewAdminClaim(
  params: AdminReviewClaimParams
): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('admin_review_claim', {
      p_claim_id: params.p_claim_id,
      p_decision: params.p_decision,
      p_verify: params.p_verify ?? true,
      p_reason: params.p_reason ?? null,
    });

    if (error) {
      throw new Error(mapAdminErrorMessage(error));
    }

    return (data as string) ?? params.p_decision;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.admin.errors.generic);
  }
}

/**
 * Sets or removes verification status on a user profile.
 */
export async function setAdminVerified(
  params: AdminSetVerifiedParams
): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc('admin_set_verified', {
      p_profile_id: params.p_profile_id,
      p_verified: params.p_verified,
      p_reason: params.p_reason ?? null,
    });

    if (error) {
      throw new Error(mapAdminErrorMessage(error));
    }

    return Boolean(data);
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.admin.errors.generic);
  }
}

/**
 * Lists chronological admin action audit logs.
 */
export async function getAdminActions(
  params?: AdminListActionsParams
): Promise<AdminListActionsResult[]> {
  try {
    const { data, error } = await supabase.rpc('admin_list_actions', {
      p_page_size: params?.p_page_size ?? 20,
      p_page_offset: params?.p_page_offset ?? 0,
    });

    if (error) {
      throw new Error(mapAdminErrorMessage(error));
    }

    return (data ?? []) as AdminListActionsResult[];
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.admin.errors.generic);
  }
}

/**
 * Lists place suggestions submitted by users for admin moderation.
 */
export async function listAdminSuggestions(
  params?: AdminListSuggestionsParams
): Promise<AdminSuggestionItem[]> {
  try {
    const { data, error } = await supabase.rpc('admin_list_suggestions', {
      p_status: params?.p_status ?? 'new',
      p_page_size: params?.p_page_size ?? 20,
      p_page_offset: params?.p_page_offset ?? 0,
    });

    if (error) {
      throw new Error(mapAdminErrorMessage(error));
    }

    return (data ?? []) as AdminSuggestionItem[];
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.admin.errors.generic);
  }
}

/**
 * Reviews a place suggestion (marks done, dismissed, or moves back to new).
 */
export async function reviewAdminSuggestion(
  params: AdminReviewSuggestionParams
): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('admin_review_suggestion', {
      p_id: params.p_id,
      p_status: params.p_status,
    });

    if (error) {
      throw new Error(mapAdminErrorMessage(error));
    }

    return (data ?? '') as string;
  } catch (err: unknown) {
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(strings.admin.errors.generic);
  }
}

/**
 * Re-exports findSimilarPlaces for duplicate detection in admin views.
 */
export { findSimilarPlaces };
