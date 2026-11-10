import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { CravesFeedScope } from '../types';

export interface ScopeSwitchProps {
  scope: CravesFeedScope;
  onScopeChange: (nextScope: CravesFeedScope) => void;
}

export const ScopeSwitch = memo(function ScopeSwitch({
  scope,
  onScopeChange,
}: ScopeSwitchProps) {
  const { colors, radius, spacing, typography } = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.scrimSubtle,
          borderColor: colors.border,
          borderRadius: radius.full,
          padding: 3,
        },
      ]}
      accessibilityRole="tablist"
      accessibilityLabel={strings.craves.title}
    >
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => onScopeChange('nearby')}
        accessibilityRole="tab"
        accessibilityLabel={strings.craves.nearYou}
        accessibilityState={{ selected: scope === 'nearby' }}
        style={[
          styles.tab,
          {
            borderRadius: radius.full,
            paddingVertical: spacing.xs + 2,
            paddingHorizontal: spacing.md,
          },
          scope === 'nearby' && {
            backgroundColor: colors.surface,
          },
        ]}
      >
        <Text
          style={[
            styles.tabText,
            {
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.sm,
              color: scope === 'nearby' ? colors.text : colors.mediaText,
            },
          ]}
        >
          {strings.craves.nearYou}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => onScopeChange('all')}
        accessibilityRole="tab"
        accessibilityLabel={strings.craves.all}
        accessibilityState={{ selected: scope === 'all' }}
        style={[
          styles.tab,
          {
            borderRadius: radius.full,
            paddingVertical: spacing.xs + 2,
            paddingHorizontal: spacing.md,
          },
          scope === 'all' && {
            backgroundColor: colors.surface,
          },
        ]}
      >
        <Text
          style={[
            styles.tabText,
            {
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.sm,
              color: scope === 'all' ? colors.text : colors.mediaText,
            },
          ]}
        >
          {strings.craves.all}
        </Text>
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: {
    letterSpacing: 0.2,
  },
});

