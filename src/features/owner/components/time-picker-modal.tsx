import React, { memo, useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { strings } from '@/config';
import { useTheme } from '@/theme';

export interface TimePickerModalProps {
  visible: boolean;
  initialTime?: string; // "HH:MM" in 24h format
  title?: string;
  onConfirm: (time: string) => void;
  onClose: () => void;
}

const HOURS: string[] = Array.from({ length: 24 }, (_, i) =>
  i.toString().padStart(2, '0')
);

const MINUTES: string[] = ['00', '15', '30', '45'];

/**
 * Converts 24h "HH:MM" string to a friendly 12h label (e.g. "09:30" -> "9:30 AM").
 */
function format12h(timeStr: string): string {
  const [hStr, mStr] = timeStr.split(':');
  const h = parseInt(hStr || '0', 10);
  const m = mStr || '00';
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${ampm}`;
}

export const TimePickerModal = memo(function TimePickerModal({
  visible,
  initialTime = '09:00',
  title = strings.owner.manage.hours.selectTime,
  onConfirm,
  onClose,
}: TimePickerModalProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const [selectedHour, setSelectedHour] = useState<string>('09');
  const [selectedMinute, setSelectedMinute] = useState<string>('00');

  useEffect(() => {
    if (visible && initialTime) {
      const [h, m] = initialTime.split(':');
      if (h) setSelectedHour(h.padStart(2, '0'));
      if (m) {
        // Snap to nearest 15 if needed
        const mNum = parseInt(m, 10);
        if (mNum >= 38) setSelectedMinute('45');
        else if (mNum >= 23) setSelectedMinute('30');
        else if (mNum >= 8) setSelectedMinute('15');
        else setSelectedMinute('00');
      }
    }
  }, [visible, initialTime]);

  const handleConfirm = () => {
    onConfirm(`${selectedHour}:${selectedMinute}`);
    onClose();
  };

  const previewTime = `${selectedHour}:${selectedMinute}`;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.modalContent,
            {
              backgroundColor: colors.surface,
              borderRadius: radius.lg,
              padding: spacing.lg,
              borderColor: colors.border,
            },
          ]}
          onPress={e => e.stopPropagation()}
        >
          {/* Header */}
          <Text
            style={[
              styles.title,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.lg,
                marginBottom: spacing.xs,
              },
            ]}
          >
            {title}
          </Text>

          {/* Current Selection Preview */}
          <View
            style={[
              styles.previewContainer,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.md,
                paddingVertical: spacing.sm,
                marginVertical: spacing.md,
                borderColor: colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.previewTime,
                {
                  color: colors.primary,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.xxl,
                },
              ]}
            >
              {previewTime}
            </Text>
            <Text
              style={[
                styles.preview12h,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.sm,
                  marginTop: 2,
                },
              ]}
            >
              {format12h(previewTime)}
            </Text>
          </View>

          {/* Column Labels */}
          <View style={styles.columnLabelsRow}>
            <Text
              style={[
                styles.columnLabel,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {strings.owner.manage.hours.hour}
            </Text>
            <Text
              style={[
                styles.columnLabel,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {strings.owner.manage.hours.minute}
            </Text>
          </View>

          {/* Pickers Columns */}
          <View style={styles.pickersRow}>
            {/* Hours List */}
            <ScrollView
              style={[
                styles.pickerColumn,
                {
                  borderColor: colors.border,
                  borderRadius: radius.md,
                },
              ]}
              contentContainerStyle={{ paddingVertical: spacing.xs }}
              showsVerticalScrollIndicator
            >
              {HOURS.map(hour => {
                const isSelected = selectedHour === hour;
                return (
                  <TouchableOpacity
                    key={hour}
                    activeOpacity={0.7}
                    onPress={() => setSelectedHour(hour)}
                    style={[
                      styles.pickerItem,
                      {
                        backgroundColor: isSelected
                          ? colors.primary
                          : 'transparent',
                        borderRadius: radius.sm,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pickerItemText,
                        {
                          color: isSelected ? '#FFFFFF' : colors.text,
                          fontFamily: isSelected
                            ? typography.fontFamily.bold
                            : typography.fontFamily.regular,
                          fontSize: typography.sizes.base,
                        },
                      ]}
                    >
                      {hour}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Minutes List */}
            <ScrollView
              style={[
                styles.pickerColumn,
                {
                  borderColor: colors.border,
                  borderRadius: radius.md,
                },
              ]}
              contentContainerStyle={{ paddingVertical: spacing.xs }}
              showsVerticalScrollIndicator={false}
            >
              {MINUTES.map(minute => {
                const isSelected = selectedMinute === minute;
                return (
                  <TouchableOpacity
                    key={minute}
                    activeOpacity={0.7}
                    onPress={() => setSelectedMinute(minute)}
                    style={[
                      styles.pickerItem,
                      {
                        backgroundColor: isSelected
                          ? colors.primary
                          : 'transparent',
                        borderRadius: radius.sm,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pickerItemText,
                        {
                          color: isSelected ? '#FFFFFF' : colors.text,
                          fontFamily: isSelected
                            ? typography.fontFamily.bold
                            : typography.fontFamily.regular,
                          fontSize: typography.sizes.base,
                        },
                      ]}
                    >
                      {minute}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Actions */}
          <View style={[styles.buttonsRow, { marginTop: spacing.lg }]}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={onClose}
              style={[
                styles.button,
                {
                  borderColor: colors.border,
                  borderWidth: 1,
                  borderRadius: radius.md,
                  marginRight: spacing.sm,
                },
              ]}
            >
              <Text
                style={[
                  styles.buttonText,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.common.cancel}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleConfirm}
              style={[
                styles.button,
                {
                  backgroundColor: colors.primary,
                  borderRadius: radius.md,
                },
              ]}
            >
              <Text
                style={[
                  styles.buttonText,
                  {
                    color: '#FFFFFF',
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {strings.common.ok}
              </Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    width: '100%',
    maxWidth: 340,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  title: {
    textAlign: 'center',
  },
  previewContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  previewTime: {
    letterSpacing: 1,
  },
  preview12h: {},
  columnLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 6,
  },
  columnLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  pickersRow: {
    flexDirection: 'row',
    height: 180,
    gap: 12,
  },
  pickerColumn: {
    flex: 1,
    borderWidth: 1,
    paddingHorizontal: 4,
  },
  pickerItem: {
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 2,
    minHeight: 44,
  },
  pickerItemText: {},
  buttonsRow: {
    flexDirection: 'row',
  },
  button: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  buttonText: {},
});
