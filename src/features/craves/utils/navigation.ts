import { Alert, Linking, Platform } from 'react-native';
import { strings } from '@/config';

/**
 * Opens navigation directions to coordinates:
 * Uses Apple Maps on iOS with Google Maps URL fallback, and Google Maps on other platforms.
 */
export async function openPlaceDirections(
  lat: number,
  lng: number
): Promise<void> {
  const appleUrl = `http://maps.apple.com/?daddr=${lat},${lng}&dirflg=d`;
  const googleUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  const url = Platform.OS === 'ios' ? appleUrl : googleUrl;

  try {
    const supported = await Linking.canOpenURL(url);
    if (supported) {
      await Linking.openURL(url);
    } else {
      await Linking.openURL(googleUrl);
    }
  } catch {
    Alert.alert(strings.common.error, strings.place.cannotOpenMap);
  }
}

