import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@/theme';

export interface AdminListItemProps {
  children: React.ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: object;
}

export function AdminListItem({
  children,
  onPress,
  accessibilityLabel,
  style,
}: AdminListItemProps) {
  const { colors, radius, spacing } = useTheme();

  const isTappable = Boolean(onPress);
  const Container = isTappable ? TouchableOpacity : View;

  return (
    <Container
      activeOpacity={0.75}
      onPress={onPress}
      accessibilityRole={isTappable ? 'button' : 'text'}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing.md,
          marginBottom: spacing.sm,
        },
        style,
      ]}
    >
      {children}
    </Container>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
});
