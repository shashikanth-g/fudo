import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { ClaimStatus, PlaceStatus } from '@/types/database';

export interface StatusChipProps {
  status: PlaceStatus | ClaimStatus;
}

export function StatusChip({ status }: StatusChipProps) {
  const { colors, radius, spacing, typography } = useTheme();

  let label: string;
  let iconName: 'time-outline' | 'checkmark-circle-outline' | 'close-circle-outline';
  let textColor: string;
  let backgroundColor: string;
  let borderColor: string;

  switch (status) {
    case 'approved':
      label = strings.myPlaces.status.approved;
      iconName = 'checkmark-circle-outline';
      textColor = colors.success;
      backgroundColor = colors.surfaceSubtle;
      borderColor = colors.success;
      break;
    case 'rejected':
      label = strings.myPlaces.status.rejected;
      iconName = 'close-circle-outline';
      textColor = colors.danger;
      backgroundColor = colors.surfaceSubtle;
      borderColor = colors.danger;
      break;
    case 'pending':
    default:
      label = strings.myPlaces.status.pending;
      iconName = 'time-outline';
      textColor = colors.primary;
      backgroundColor = colors.primaryMuted;
      borderColor = colors.primary;
      break;
  }

  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={`Status: ${label}`}
      style={[
        styles.chip,
        {
          backgroundColor,
          borderColor,
          borderRadius: radius.full,
          paddingHorizontal: spacing.sm,
          paddingVertical: 2,
        },
      ]}
    >
      <Ionicons name={iconName} size={12} color={textColor} style={{ marginRight: 4 }} />
      <Text
        style={[
          styles.label,
          {
            color: textColor,
            fontFamily: typography.fontFamily.semiBold,
            fontSize: typography.sizes.xs,
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  label: {
    letterSpacing: 0.2,
  },
});
