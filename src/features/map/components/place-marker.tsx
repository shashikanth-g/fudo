import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { PlaceItem } from '../types';

export interface PlaceMarkerProps {
  place: PlaceItem;
  isSelected: boolean;
  onPress: (place: PlaceItem) => void;
}

export const PlaceMarker = memo(function PlaceMarker({
  place,
  isSelected,
  onPress,
}: PlaceMarkerProps) {
  const { colors } = useTheme();

  const markerLat = place.place_lat ?? place.latitude;
  const markerLng = place.place_lng ?? place.longitude;

  if (markerLat == null || markerLng == null) {
    return null;
  }

  return (
    <Marker
      coordinate={{
        latitude: markerLat,
        longitude: markerLng,
      }}
      tracksViewChanges={false}
      onPress={e => {
        e.stopPropagation();
        onPress(place);
      }}
      accessibilityLabel={place.name}
    >
      <View
        style={[
          styles.markerOuter,
          {
            backgroundColor: isSelected ? colors.primary : colors.surface,
            borderColor: colors.primary,
            transform: [{ scale: isSelected ? 1.2 : 1.0 }],
          },
        ]}
      >
        <Ionicons
          name="restaurant"
          size={13}
          color={isSelected ? colors.surface : colors.primary}
        />
      </View>
    </Marker>
  );
});

const styles = StyleSheet.create({
  markerOuter: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
});
