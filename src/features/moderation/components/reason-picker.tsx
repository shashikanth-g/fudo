import React, { memo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ALL_REPORT_REASONS } from '@/config/reports';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { ReportReason } from '../types';

interface ReasonPickerProps {
  selectedReason: ReportReason | string;
  onSelectReason: (reason: ReportReason) => void;
  allowedReasons?: ReportReason[];
}

export const ReasonPicker = memo(function ReasonPicker({
  selectedReason,
  onSelectReason,
  allowedReasons = ALL_REPORT_REASONS,
}: ReasonPickerProps) {
  const { colors, radius, spacing, typography } = useTheme();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.scrollContainer, { paddingHorizontal: spacing.xs }]}
    >
      {allowedReasons.map(reason => {
        const isSelected = selectedReason === reason;
        const reasonInfo = strings.reports.reasons[reason] ?? {
          title: reason,
          description: '',
        };

        return (
          <TouchableOpacity
            key={reason}
            onPress={() => onSelectReason(reason)}
            activeOpacity={0.7}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={reasonInfo.title}
            style={[
              styles.chip,
              {
                borderRadius: radius.full,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs,
                marginRight: spacing.xs,
                backgroundColor: isSelected ? colors.primary : colors.surfaceSubtle,
                borderColor: isSelected ? colors.primary : colors.border,
              },
            ]}
          >
            {isSelected && (
              <Ionicons
                name="checkmark-circle"
                size={14}
                color="#FFFFFF"
                style={{ marginRight: 4 }}
              />
            )}
            <Text
              style={{
                color: isSelected ? '#FFFFFF' : colors.text,
                fontFamily: isSelected
                  ? typography.fontFamily.semiBold
                  : typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
                lineHeight: typography.lineHeights.xs,
              }}
            >
              {reasonInfo.title}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  scrollContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
});
