import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';

/**
 * Connects @react-native-community/netinfo to TanStack React Query's onlineManager.
 * Automatically pauses/resumes queries and triggers refetches when the connection returns.
 */
export function setupOnlineManager(): void {
  onlineManager.setEventListener(setOnline => {
    return NetInfo.addEventListener(state => {
      setOnline(Boolean(state.isConnected && (state.isInternetReachable ?? true)));
    });
  });
}
