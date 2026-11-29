import { strings } from '@/config';

export function mapInsightsError(error: unknown): string {
  if (!error) return strings.owner.insights.errors.generic;

  const rawMessage = error instanceof Error ? error.message : String(error);

  if (rawMessage.includes('Only the place owner can see insights') || rawMessage.includes('42501')) {
    return strings.owner.insights.errors.onlyOwner;
  }

  if (rawMessage.includes('Choose 7 or 30 days')) {
    return strings.owner.insights.errors.chooseDays;
  }

  if (rawMessage.includes('Not signed in') || rawMessage.includes('28000')) {
    return strings.owner.insights.errors.notSignedIn;
  }

  if (
    rawMessage.toLowerCase().includes('network request failed') ||
    rawMessage.toLowerCase().includes('offline') ||
    rawMessage.toLowerCase().includes('failed to fetch')
  ) {
    return strings.owner.insights.errors.offline;
  }

  return strings.owner.insights.errors.generic;
}
