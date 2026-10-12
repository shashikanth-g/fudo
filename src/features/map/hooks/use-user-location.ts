import { useEffect, useState } from 'react';
import * as Location from 'expo-location';
import { UserLocationResult } from '../types';

/**
 * Requests foreground location permission once and gets current location once.
 * Balanced accuracy, zero continuous tracking, never stored or uploaded.
 */
export function useUserLocation(): UserLocationResult {
  const [result, setResult] = useState<UserLocationResult>({
    status: 'loading',
    coords: null,
  });

  useEffect(() => {
    let isMounted = true;

    async function fetchLocation() {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();

        if (!isMounted) return;

        if (status !== Location.PermissionStatus.GRANTED) {
          setResult({
            status: 'denied',
            coords: null,
          });
          return;
        }

        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        if (!isMounted) return;

        setResult({
          status: 'granted',
          coords: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          },
        });
      } catch {
        if (isMounted) {
          setResult({
            status: 'denied',
            coords: null,
          });
        }
      }
    }

    fetchLocation();

    return () => {
      isMounted = false;
    };
  }, []);

  return result;
}
