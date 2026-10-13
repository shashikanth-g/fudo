import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components';
import {
  DIET_OPTIONS,
  PRICE_TIER_LABELS,
  RATING_OPTIONS,
  strings,
} from '@/config';
import { useTheme } from '@/theme';
import { DietType, PriceTier } from '@/types/database';

export interface FiltersSheetProps {
  visible: boolean;
  tiers: PriceTier[];
  diets: DietType[];
  minRating: number;
  onApply: (filters: {
    tiers: PriceTier[];
    diets: DietType[];
    minRating: number;
  }) => void;
  onClose: () => void;
}

const ALL_TIERS: PriceTier[] = [1, 2, 3, 4, 5];

export const FiltersSheet = memo(function FiltersSheet({
  visible,
  tiers,
  diets,
  minRating,
  onApply,
  onClose,
}: FiltersSheetProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const [draftTiers, setDraftTiers] = useState<PriceTier[]>(tiers);
  const [draftDiets, setDraftDiets] = useState<DietType[]>(diets);
  const [draftRating, setDraftRating] = useState<number>(minRating);

  const slideAnim = useRef(new Animated.Value(500)).current;

  useEffect(() => {
    if (visible) {
      setDraftTiers(tiers);
      setDraftDiets(diets);
      setDraftRating(minRating);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start();
    } else {
      slideAnim.setValue(500);
    }
  }, [visible, tiers, diets, minRating, slideAnim]);

  const handleClose = useCallback(() => {
    Animated.timing(slideAnim, {
      toValue: 500,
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

  const handleToggleDiet = useCallback((diet: DietType) => {
    setDraftDiets(prev =>
      prev.includes(diet) ? prev.filter(d => d !== diet) : [...prev, diet]
    );
  }, []);

  const handleReset = useCallback(() => {
    setDraftTiers([]);
    setDraftDiets([]);
    setDraftRating(0);
  }, []);

  const handleApply = useCallback(() => {
    Animated.timing(slideAnim, {
      toValue: 500,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      onApply({
        tiers: draftTiers,
        diets: draftDiets,
        minRating: draftRating,
      });
      onClose();
    });
  }, [slideAnim, onApply, draftTiers, draftDiets, draftRating, onClose]);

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
              paddingTop: spacing.md,
              maxHeight: '85%',
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          {/* Handle */}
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
          <View
            style={[
              styles.header,
              {
                paddingHorizontal: spacing.lg,
                marginBottom: spacing.sm,
              },
            ]}
          >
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
              {strings.map.filtersButton}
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

          {/* Scrollable Filters Content */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
            ]}
          >
            {/* 1. Price Section (Multi-Select) */}
            <View style={{ marginBottom: spacing.lg }}>
              <Text
                style={[
                  styles.sectionHeader,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                    marginBottom: spacing.sm,
                  },
                ]}
              >
                {strings.map.priceTitle}
              </Text>

              <View style={styles.chipsWrap}>
                {ALL_TIERS.map(tier => {
                  const isSelected = draftTiers.includes(tier);

                  return (
                    <TouchableOpacity
                      key={`filter-tier-${tier}`}
                      activeOpacity={0.7}
                      onPress={() => handleToggleTier(tier)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isSelected }}
                      accessibilityLabel={`Price ${PRICE_TIER_LABELS[tier]}`}
                      style={[
                        styles.chipOption,
                        {
                          borderColor: isSelected ? colors.primary : colors.border,
                          backgroundColor: isSelected
                            ? colors.primaryMuted
                            : colors.surfaceSubtle,
                          borderRadius: radius.md,
                          paddingHorizontal: spacing.md,
                          paddingVertical: spacing.xs + 2,
                          marginRight: spacing.sm,
                          marginBottom: spacing.sm,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipLabel,
                          {
                            color: isSelected ? colors.primary : colors.text,
                            fontFamily: isSelected
                              ? typography.fontFamily.semiBold
                              : typography.fontFamily.medium,
                            fontSize: typography.sizes.xs,
                          },
                        ]}
                      >
                        {PRICE_TIER_LABELS[tier]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* 2. Rating Section (Single Select: Any, 3.5+, 4+, 4.5+) */}
            <View style={{ marginBottom: spacing.lg }}>
              <Text
                style={[
                  styles.sectionHeader,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                    marginBottom: spacing.sm,
                  },
                ]}
              >
                {strings.map.ratingTitle}
              </Text>

              <View style={styles.chipsWrap}>
                {RATING_OPTIONS.map(opt => {
                  const isSelected = draftRating === opt.id;

                  return (
                    <TouchableOpacity
                      key={`filter-rating-${opt.id}`}
                      activeOpacity={0.7}
                      onPress={() => setDraftRating(opt.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`Rating ${opt.label}`}
                      style={[
                        styles.chipOption,
                        styles.ratingChip,
                        {
                          borderColor: isSelected ? colors.primary : colors.border,
                          backgroundColor: isSelected
                            ? colors.primaryMuted
                            : colors.surfaceSubtle,
                          borderRadius: radius.md,
                          paddingHorizontal: spacing.md,
                          paddingVertical: spacing.xs + 2,
                          marginRight: spacing.sm,
                          marginBottom: spacing.sm,
                        },
                      ]}
                    >
                      {opt.id > 0 && (
                        <Ionicons
                          name="star"
                          size={12}
                          color={isSelected ? colors.primary : colors.textMuted}
                          style={{ marginRight: 4 }}
                        />
                      )}
                      <Text
                        style={[
                          styles.chipLabel,
                          {
                            color: isSelected ? colors.primary : colors.text,
                            fontFamily: isSelected
                              ? typography.fontFamily.semiBold
                              : typography.fontFamily.medium,
                            fontSize: typography.sizes.xs,
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* 3. Diet Section (Multi-Select: Veg, Non-veg, Both) */}
            <View style={{ marginBottom: spacing.md }}>
              <Text
                style={[
                  styles.sectionHeader,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                    marginBottom: spacing.sm,
                  },
                ]}
              >
                {strings.map.dietTitle}
              </Text>

              <View style={styles.chipsWrap}>
                {DIET_OPTIONS.map(opt => {
                  const isSelected = draftDiets.includes(opt.id);

                  return (
                    <TouchableOpacity
                      key={`filter-diet-${opt.id}`}
                      activeOpacity={0.7}
                      onPress={() => handleToggleDiet(opt.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isSelected }}
                      accessibilityLabel={`Diet ${opt.label}`}
                      style={[
                        styles.chipOption,
                        {
                          borderColor: isSelected ? colors.primary : colors.border,
                          backgroundColor: isSelected
                            ? colors.primaryMuted
                            : colors.surfaceSubtle,
                          borderRadius: radius.md,
                          paddingHorizontal: spacing.md,
                          paddingVertical: spacing.xs + 2,
                          marginRight: spacing.sm,
                          marginBottom: spacing.sm,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipLabel,
                          {
                            color: isSelected ? colors.primary : colors.text,
                            fontFamily: isSelected
                              ? typography.fontFamily.semiBold
                              : typography.fontFamily.medium,
                            fontSize: typography.sizes.xs,
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          {/* Action Buttons: Reset & Apply */}
          <View
            style={[
              styles.actionsRow,
              {
                paddingHorizontal: spacing.lg,
                paddingTop: spacing.sm,
                paddingBottom: spacing.xl,
                borderTopColor: colors.border,
                borderTopWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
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
  scrollContent: {},
  sectionHeader: {},
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chipOption: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingChip: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  chipLabel: {},
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
