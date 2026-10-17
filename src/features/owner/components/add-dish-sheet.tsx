import React, { memo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { strings } from '@/config';
import { PriceTierChips } from '@/features/places/components/optional-chips';
import { useTheme } from '@/theme';
import { PriceTier } from '@/types/database';

export interface AddDishSheetProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (params: {
    dishName: string;
    priceTier: PriceTier | null;
    isPopular: boolean;
  }) => Promise<void>;
  isSubmitting: boolean;
}

export const AddDishSheet = memo(function AddDishSheet({
  visible,
  onClose,
  onSubmit,
  isSubmitting,
}: AddDishSheetProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const [dishName, setDishName] = useState('');
  const [priceTier, setPriceTier] = useState<PriceTier | null>(null);
  const [isPopular, setIsPopular] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const trimmedName = dishName.trim();
  const isValid = trimmedName.length >= 2 && trimmedName.length <= 60;

  const handleClose = () => {
    if (isSubmitting) return;
    setDishName('');
    setPriceTier(null);
    setIsPopular(true);
    setError(null);
    onClose();
  };

  const handleSubmit = async () => {
    if (!isValid) {
      setError(strings.owner.manage.errors.dishNameLength);
      return;
    }
    setError(null);

    try {
      await onSubmit({
        dishName: trimmedName,
        priceTier,
        isPopular,
      });
      // Reset only after success
      setDishName('');
      setPriceTier(null);
      setIsPopular(true);
      onClose();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError(strings.owner.manage.errors.generic);
      }
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={styles.backdropDismiss} onPress={handleClose} />

        <View
          style={[
            styles.sheetContent,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              padding: spacing.lg,
              borderTopColor: colors.border,
            },
          ]}
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <Text
              style={[
                styles.sheetTitle,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.lg,
                },
              ]}
            >
              {strings.owner.manage.dishes.sheetTitleNew}
            </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleClose}
              disabled={isSubmitting}
              style={[styles.closeButton, { padding: spacing.xs }]}
            >
              <MaterialCommunityIcons
                name="close"
                size={22}
                color={colors.textMuted}
              />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Dish Name Input */}
            <View style={{ marginTop: spacing.md }}>
              <View style={styles.labelRow}>
                <Text
                  style={[
                    styles.inputLabel,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.owner.manage.dishes.dishNameLabel}
                </Text>
                <Text
                  style={[
                    styles.charCounter,
                    {
                      color:
                        trimmedName.length > 60
                          ? colors.danger
                          : colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {trimmedName.length}/60
                </Text>
              </View>

              <TextInput
                value={dishName}
                onChangeText={text => {
                  setDishName(text);
                  if (error) setError(null);
                }}
                placeholder={strings.owner.manage.dishes.dishNamePlaceholder}
                placeholderTextColor={colors.textMuted}
                maxLength={60}
                editable={!isSubmitting}
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: error ? colors.danger : colors.border,
                    borderRadius: radius.md,
                    color: colors.text,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.base,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm + 2,
                    marginTop: spacing.xs,
                  },
                ]}
              />

              {error ? (
                <Text
                  style={[
                    styles.errorText,
                    {
                      color: colors.danger,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                      marginTop: spacing.xs,
                    },
                  ]}
                >
                  {error}
                </Text>
              ) : null}
            </View>

            {/* Price Tier Selector */}
            <View style={{ marginTop: spacing.lg }}>
              <Text
                style={[
                  styles.inputLabel,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                    marginBottom: spacing.xs,
                  },
                ]}
              >
                {strings.owner.manage.dishes.dishPriceLabel}
              </Text>
              <PriceTierChips
                selected={priceTier}
                onSelect={setPriceTier}
              />
            </View>

            {/* Popular Switch */}
            <View
              style={[
                styles.switchRow,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  marginTop: spacing.md,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.switchTextContainer}>
                <Text
                  style={[
                    styles.switchLabel,
                    {
                      color: colors.text,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.sm,
                    },
                  ]}
                >
                  {strings.owner.manage.dishes.popularSwitch}
                </Text>
                <Text
                  style={[
                    styles.switchHint,
                    {
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                      marginTop: 2,
                    },
                  ]}
                >
                  {strings.owner.manage.dishes.emptySubtitle}
                </Text>
              </View>

              <Switch
                value={isPopular}
                onValueChange={setIsPopular}
                disabled={isSubmitting}
                trackColor={{
                  false: colors.border,
                  true: colors.primary,
                }}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleSubmit}
              disabled={!isValid || isSubmitting}
              style={[
                styles.submitButton,
                {
                  backgroundColor: isValid && !isSubmitting ? colors.primary : colors.surfaceSubtle,
                  borderRadius: radius.md,
                  paddingVertical: spacing.md,
                  marginTop: spacing.xl,
                  marginBottom: spacing.xl,
                },
              ]}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text
                  style={[
                    styles.submitButtonText,
                    {
                      color: isValid ? '#FFFFFF' : colors.textMuted,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.base,
                    },
                  ]}
                >
                  {strings.owner.manage.dishes.addButton}
                </Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  backdropDismiss: {
    flex: 1,
  },
  sheetContent: {
    borderTopWidth: 1,
    maxHeight: '85%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {},
  closeButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
    minHeight: 44,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputLabel: {},
  charCounter: {},
  textInput: {
    borderWidth: 1,
  },
  errorText: {},
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  switchTextContainer: {
    flex: 1,
    marginRight: 12,
  },
  switchLabel: {},
  switchHint: {},
  submitButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  submitButtonText: {},
});
