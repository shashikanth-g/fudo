/**
 * In-memory store for the ordered list of user IDs in the current story feed.
 * Allows StoryViewer to navigate seamlessly to the next/previous user without complex route state.
 */

let activeFeedUserIds: string[] = [];

export function setStoryFeedUserIds(userIds: string[]): void {
  activeFeedUserIds = [...userIds];
}

export function getStoryFeedUserIds(): string[] {
  return activeFeedUserIds;
}

export function getNextStoryUserId(currentUserId: string): string | null {
  const index = activeFeedUserIds.indexOf(currentUserId);
  if (index === -1 || index >= activeFeedUserIds.length - 1) {
    return null;
  }
  return activeFeedUserIds[index + 1];
}

export function getPrevStoryUserId(currentUserId: string): string | null {
  const index = activeFeedUserIds.indexOf(currentUserId);
  if (index <= 0) {
    return null;
  }
  return activeFeedUserIds[index - 1];
}

export function clearStoryFeedUserIds(): void {
  activeFeedUserIds = [];
}
