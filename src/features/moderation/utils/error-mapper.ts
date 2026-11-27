import { strings } from '@/config';
import { formatRestrictionDate } from './format-date';

type RestrictionListener = () => void;
const restrictionListeners = new Set<RestrictionListener>();

export function addRestrictionListener(listener: RestrictionListener): () => void {
  restrictionListeners.add(listener);
  return () => {
    restrictionListeners.delete(listener);
  };
}

export function notifyRestrictionError(): void {
  restrictionListeners.forEach(listener => {
    try {
      listener();
    } catch {
      // Ignore listener error
    }
  });
}

export function mapModerationError(
  error: unknown,
  cachedRestrictionEndsAt?: string | null
): string {
  if (!error) return strings.moderation.errors.generic;

  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
      ? error
      : (error as { message?: string })?.message || '';

  const msg = rawMessage.toLowerCase();

  if (msg.includes('your account is suspended')) {
    notifyRestrictionError();
    const formattedDate = cachedRestrictionEndsAt
      ? formatRestrictionDate(cachedRestrictionEndsAt)
      : '';
    if (formattedDate) {
      return strings.moderation.restriction.bannerSuspended.replace('{date}', formattedDate);
    }
    return strings.moderation.restriction.blockedSuspended;
  }

  if (msg.includes('your account is banned')) {
    notifyRestrictionError();
    return strings.moderation.restriction.bannerBanned;
  }

  if (msg.includes('you cannot sanction an admin')) {
    return strings.moderation.errors.cannotSanctionAdmin;
  }

  if (msg.includes('hide is only for posts and comments')) {
    return strings.moderation.errors.hideOnlyPostsComments;
  }

  if (msg.includes('that content no longer exists')) {
    return strings.moderation.errors.contentNoLongerExists;
  }

  if (msg.includes('already handled')) {
    return strings.moderation.errors.alreadyHandled;
  }

  if (msg.includes('choose a valid reason')) {
    return strings.moderation.errors.chooseValidReason;
  }

  if (msg.includes('a message is required')) {
    return strings.moderation.errors.messageRequired;
  }

  if (msg.includes('choose 1, 3, 7 or 30 days')) {
    return strings.moderation.errors.chooseDays;
  }

  if (msg.includes('note is too long')) {
    return strings.moderation.errors.noteTooLong;
  }

  if (msg.includes('a note is required')) {
    return strings.moderation.errors.noteRequired;
  }

  if (msg.includes('invalid decision')) {
    return strings.moderation.errors.invalidDecision;
  }

  if (msg.includes('appeal not found')) {
    return strings.moderation.errors.appealNotFound;
  }

  if (msg.includes('already resolved')) {
    return strings.moderation.errors.alreadyResolved;
  }

  if (msg.includes('sanction not found')) {
    return strings.moderation.errors.sanctionNotFound;
  }

  if (msg.includes('already lifted')) {
    return strings.moderation.errors.alreadyLifted;
  }

  if (msg.includes('use the places screen for places')) {
    return strings.moderation.errors.usePlacesScreen;
  }

  if (msg.includes('use the user actions for profiles')) {
    return strings.moderation.errors.useUserActionsForProfiles;
  }

  if (msg.includes('notice not found')) {
    return strings.moderation.errors.noticeNotFound;
  }

  if (msg.includes('this decision can no longer be appealed')) {
    return strings.moderation.errors.cannotBeAppealed;
  }

  if (msg.includes('you already appealed this')) {
    return strings.moderation.errors.alreadyAppealed;
  }

  if (msg.includes('tell us why in at least 10 characters')) {
    return strings.moderation.errors.tellUsWhyLength;
  }

  if (msg.includes('not authorized') || msg.includes('42501')) {
    return strings.moderation.errors.notAuthorized;
  }

  if (msg.includes('not signed in') || msg.includes('28000')) {
    return strings.moderation.errors.notSignedIn;
  }

  if (
    msg.includes('network') ||
    msg.includes('offline') ||
    msg.includes('failed to fetch') ||
    msg.includes('connection')
  ) {
    return strings.moderation.errors.offline;
  }

  return rawMessage || strings.moderation.errors.generic;
}
