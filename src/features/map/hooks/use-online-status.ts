import { useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';

/**
 * Hook to track whether the device is currently online.
 * Returns true if connected and reachable, false otherwise.
 */
export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(true);

  useEffect(() => {
    // Initial status check
    NetInfo.fetch().then(state => {
      setIsOnline(Boolean(state.isConnected && (state.isInternetReachable ?? true)));
    });

    const unsubscribe = NetInfo.addEventListener(state => {
      setIsOnline(Boolean(state.isConnected && (state.isInternetReachable ?? true)));
    });

    return () => {
      unsubscribe();
    };
  }, []);

  return isOnline;
}
