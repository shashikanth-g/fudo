import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';

export interface StepIndicatorProps {
  steps: readonly string[];
  currentStep: number; // 1-indexed (1, 2, 3, ...)
}

export function StepIndicator({ steps, currentStep }: StepIndicatorProps) {
  const { colors, radius, spacing, typography } = useTheme();

  return (
    <View style={[styles.container, { paddingHorizontal: spacing.md, paddingVertical: spacing.sm }]}>
      <View style={styles.stepsRow}>
        {steps.map((label, index) => {
          const stepNumber = index + 1;
          const isCompleted = stepNumber < currentStep;
          const isCurrent = stepNumber === currentStep;

          return (
            <React.Fragment key={label}>
              {/* Connecting line between steps */}
              {index > 0 && (
                <View
                  style={[
                    styles.connectorLine,
                    {
                      backgroundColor: isCompleted || isCurrent ? colors.primary : colors.border,
                    },
                  ]}
                />
              )}

              {/* Step Circle & Label */}
              <View style={styles.stepItem}>
                <View
                  accessibilityRole="text"
                  accessibilityLabel={`Step ${stepNumber} of ${steps.length}: ${label}. ${
                    isCompleted ? 'Completed' : isCurrent ? 'Current step' : 'Upcoming step'
                  }`}
                  style={[
                    styles.circle,
                    {
                      borderRadius: radius.full,
                      backgroundColor:
                        isCompleted || isCurrent ? colors.primary : colors.surfaceSubtle,
                      borderColor:
                        isCompleted || isCurrent ? colors.primary : colors.border,
                    },
                  ]}
                >
                  {isCompleted ? (
                    <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                  ) : (
                    <Text
                      style={[
                        styles.stepNumber,
                        {
                          color: isCurrent ? '#FFFFFF' : colors.textMuted,
                          fontFamily: typography.fontFamily.semiBold,
                          fontSize: typography.sizes.xs,
                        },
                      ]}
                    >
                      {stepNumber}
                    </Text>
                  )}
                </View>

                <Text
                  numberOfLines={1}
                  style={[
                    styles.stepLabel,
                    {
                      color: isCurrent
                        ? colors.text
                        : isCompleted
                        ? colors.textMuted
                        : colors.textMuted,
                      fontFamily: isCurrent
                        ? typography.fontFamily.semiBold
                        : typography.fontFamily.medium,
                      fontSize: typography.sizes.xs,
                      marginTop: spacing.xs,
                    },
                  ]}
                >
                  {label}
                </Text>
              </View>
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  stepsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  connectorLine: {
    flex: 1,
    height: 2,
    marginHorizontal: 4,
    marginBottom: 20, // offset for label height
  },
  stepItem: {
    alignItems: 'center',
    minWidth: 64,
  },
  circle: {
    width: 28,
    height: 28,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumber: {},
  stepLabel: {
    textAlign: 'center',
  },
});
