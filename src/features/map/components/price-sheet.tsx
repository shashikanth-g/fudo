import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components';
import { PRICE_TIER_LABELS, strings } from '@/config';
import { useTheme } from '@/theme';
import { PriceTier } from '@/types/database';

export interface PriceSheetProps {
  visible: boolean;
  selectedTiers: PriceTier[];
  onApply: (tiers: PriceTier[]) => void;
  onClose: () => void;
}

const ALL_TIERS: PriceTier[] = [1, 2, 3, 4, 5];

export const PriceSheet = memo(function PriceSheet({
  visible,
  selectedTiers,
  onApply,
  onClose,
}: PriceSheetProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const [draftTiers, setDraftTiers] = useState<PriceTier[]>(selectedTiers);
  const slideAnim = useRef(new Animated.Value(350)).current;

  useEffect(() => {
    if (visible) {
      setDraftTiers(selectedTiers);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start();
    } else {
      slideAnim.setValue(350);
    }
  }, [visible, selectedTiers, slideAnim]);

  const handleClose = useCallback(() => {
    Animated.timing(slideAnim, {
      toValue: 350,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      onClose();
    });
  }, [slideAnim, onClose]);

  const handleToggleTier = useCallback((tier: PriceTier) => {
    setDraftTiers(prev =>
      prev.includes(tier) ? prev.filter(t => t !== tier) : [...prev, tier]
    );
  }, []);

  const handleReset = useCallback(() => {
    setDraftTiers([]);
  }, []);

  const handleApply = useCallback(() => {
    Animated.timing(slideAnim, {
      toValue: 350,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      onApply(draftTiers);
      onClose();
    });
  }, [slideAnim, onApply, draftTiers, onClose]);

  if (!visible) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={handleClose}
    >
      <View style={styles.modalOverlay}>
        <TouchableWithoutFeedback onPress={handleClose}>
          <View style={styles.backdrop} />
        </TouchableWithoutFeedback>

        <Animated.View
          style={[
            styles.sheetContainer,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              paddingHorizontal: spacing.lg,
              paddingTop: spacing.md,
              paddingBottom: spacing.xl,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          {/* Sheet Handle */}
          <View
            style={[
              styles.handle,
              {
                backgroundColor: colors.border,
                borderRadius: radius.full,
              },
            ]}
          />

          {/* Header */}
          <View style={[styles.header, { marginBottom: spacing.md }]}>
            <Text
              style={[
                styles.title,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.lg,
                },
              ]}
            >
              {strings.map.priceTitle}
            </Text>

            <TouchableOpacity
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel={strings.map.closeSheet}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* 5 Price Tiers List (Multi-Select) */}
          <View style={{ marginBottom: spacing.lg }}>
            {ALL_TIERS.map(tier => {
              const isSelected = draftTiers.includes(tier);

              return (
                <TouchableOpacity
                  key={`price-tier-${tier}`}
                  activeOpacity={0.7}
                  onPress={() => handleToggleTier(tier)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isSelected }}
                  accessibilityLabel={PRICE_TIER_LABELS[tier]}
                  style={[
                    styles.tierRow,
                    {
                      borderColor: isSelected ? colors.primary : colors.border,
                      backgroundColor: isSelected ? colors.primaryMuted : colors.surfaceSubtle,
                      borderRadius: radius.md,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.sm + 2,
                      marginBottom: spacing.xs + 2,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.tierLabel,
                      {
                        color: isSelected ? colors.primary : colors.text,
                        fontFamily: isSelected
                          ? typography.fontFamily.semiBold
                          : typography.fontFamily.medium,
                        fontSize: typography.sizes.sm,
                        flex: 1,
                      },
                    ]}
                  >
                    {PRICE_TIER_LABELS[tier]}
                  </Text>

                  <Ionicons
                    name={isSelected ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={isSelected ? colors.primary : colors.textMuted}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Action Buttons: Reset & Apply */}
          <View style={styles.actionsRow}>
            <Button
              title={strings.map.reset}
              variant="outline"
              onPress={handleReset}
              style={{ flex: 1, marginRight: spacing.sm }}
            />
            <Button
              title={strings.map.apply}
              variant="primary"
              onPress={handleApply}
              style={{ flex: 1, marginLeft: spacing.sm }}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheetContainer: {
    width: '100%',
  },
  handle: {
    width: 36,
    height: 4,
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {},
  tierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  tierLabel: {},
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
