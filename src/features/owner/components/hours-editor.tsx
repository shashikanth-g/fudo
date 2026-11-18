import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { PlaceTimings } from '../types';
import { TimePickerModal } from './time-picker-modal';

export interface HoursEditorProps {
  initialTimings: PlaceTimings | null | undefined;
  onSave?: (timings: PlaceTimings) => Promise<void> | void;
  isSaving?: boolean;
  onChange?: (timings: PlaceTimings) => void;
  showSaveButton?: boolean;
}

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
type DayAbbr = (typeof ALL_DAYS)[number];

const DAY_LABELS: Record<DayAbbr, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

/**
 * Checks if the place is open right now in Asia/Kolkata time zone.
 * Matches 007_search_v2.sql logic exactly.
 */
function checkIsOpenNow(
  openStr: string,
  closeStr: string,
  selectedDays: string[]
): boolean {
  if (!openStr || !closeStr || selectedDays.length === 0) return false;

  try {
    const now = new Date();
    // Get local day and time in Asia/Kolkata
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    let currDay = '';
    let currHour = '';
    let currMin = '';

    for (const p of parts) {
      if (p.type === 'weekday') currDay = p.value;
      if (p.type === 'hour') currHour = p.value;
      if (p.type === 'minute') currMin = p.value;
    }

    // Normalized time "HH:MM"
    const currTimeStr = `${currHour.padStart(2, '0')}:${currMin.padStart(2, '0')}`;

    // Previous day calculation
    const dayIndex = ALL_DAYS.indexOf(currDay as DayAbbr);
    const prevDay = ALL_DAYS[(dayIndex + 6) % 7];

    const isEveryday = selectedDays.some(d => d.toLowerCase() === 'everyday');
    const currDayMatch =
      isEveryday || selectedDays.some(d => d.toLowerCase() === currDay.toLowerCase());
    const prevDayMatch =
      isEveryday || selectedDays.some(d => d.toLowerCase() === prevDay.toLowerCase());

    // Daytime range
    if (openStr < closeStr) {
      return currDayMatch && currTimeStr >= openStr && currTimeStr < closeStr;
    }

    // Overnight range (e.g. 18:00 to 02:00)
    if (openStr > closeStr) {
      return (
        (currDayMatch && currTimeStr >= openStr) ||
        (prevDayMatch && currTimeStr < closeStr)
      );
    }

    // Open 24h
    return currDayMatch;
  } catch {
    return false;
  }
}

/**
 * Parses initial timings safely into open, close, and days array.
 */
function parseInitialTimings(timings: PlaceTimings | null | undefined): {
  open: string;
  close: string;
  days: DayAbbr[];
} {
  const defaultOpen = '09:00';
  const defaultClose = '22:00';

  if (!timings || typeof timings !== 'object') {
    return {
      open: defaultOpen,
      close: defaultClose,
      days: [...ALL_DAYS],
    };
  }

  const open = typeof timings.open === 'string' && timings.open ? timings.open : defaultOpen;
  const close = typeof timings.close === 'string' && timings.close ? timings.close : defaultClose;

  let days: DayAbbr[] = [];
  if (Array.isArray(timings.days)) {
    if (timings.days.some(d => String(d).toLowerCase() === 'everyday')) {
      days = [...ALL_DAYS];
    } else {
      days = ALL_DAYS.filter(d =>
        timings.days?.some(td => String(td).toLowerCase() === d.toLowerCase())
      );
    }
  } else {
    days = [...ALL_DAYS];
  }

  return { open, close, days: days.length > 0 ? days : [...ALL_DAYS] };
}

function serializeTimings(open: string, close: string, days: (DayAbbr | string)[]): string {
  const sortedDays = [...days].sort();
  return JSON.stringify({ open, close, days: sortedDays });
}

export const HoursEditor = memo(function HoursEditor({
  initialTimings,
  onSave,
  isSaving = false,
  onChange,
  showSaveButton = true,
}: HoursEditorProps) {
  const { colors, radius, spacing, typography } = useTheme();

  const parsed = useMemo(() => parseInitialTimings(initialTimings), [initialTimings]);

  const [openTime, setOpenTime] = useState<string>(parsed.open);
  const [closeTime, setCloseTime] = useState<string>(parsed.close);
  const [activeDays, setActiveDays] = useState<DayAbbr[]>(parsed.days);

  const [pickerMode, setPickerMode] = useState<'open' | 'close' | null>(null);

  // Keep latest onChange in a ref (updated inside an effect, not during render, for React Compiler)
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  // Keep last serialized value sent to parent, initialized with initial parsed value so it never fires on mount
  const lastSentRef = useRef<string>(
    serializeTimings(parsed.open, parsed.close, parsed.days.length === 7 ? ['Everyday'] : parsed.days)
  );

  // Sync if initialTimings changes externally from parent
  const prevParsedRef = useRef(parsed);
  useEffect(() => {
    const prevSerialized = serializeTimings(
      prevParsedRef.current.open,
      prevParsedRef.current.close,
      prevParsedRef.current.days.length === 7 ? ['Everyday'] : prevParsedRef.current.days
    );
    const newSerialized = serializeTimings(
      parsed.open,
      parsed.close,
      parsed.days.length === 7 ? ['Everyday'] : parsed.days
    );

    if (prevSerialized !== newSerialized) {
      prevParsedRef.current = parsed;
      setOpenTime(parsed.open);
      setCloseTime(parsed.close);
      setActiveDays(parsed.days);
      lastSentRef.current = newSerialized;
    }
  }, [parsed]);

  // Emit changes to parent safely when user interacts
  const emitChange = useCallback(
    (newOpen: string, newClose: string, newDays: DayAbbr[]) => {
      if (newDays.length === 0) return;
      const formattedDays = newDays.length === 7 ? ['Everyday'] : newDays;
      const serialized = serializeTimings(newOpen, newClose, formattedDays);
      if (serialized !== lastSentRef.current) {
        lastSentRef.current = serialized;
        onChangeRef.current?.({
          open: newOpen,
          close: newClose,
          days: formattedDays,
        });
      }
    },
    []
  );

  // Check if modified compared to initial
  const isDirty = useMemo(() => {
    if (openTime !== parsed.open) return true;
    if (closeTime !== parsed.close) return true;
    if (activeDays.length !== parsed.days.length) return true;
    const initialSet = new Set(parsed.days);
    return !activeDays.every(d => initialSet.has(d));
  }, [openTime, closeTime, activeDays, parsed]);

  const isOvernight = openTime > closeTime;
  const isOpenNow = useMemo(
    () => checkIsOpenNow(openTime, closeTime, activeDays),
    [openTime, closeTime, activeDays]
  );

  const isEveryday = activeDays.length === 7;
  const isWeekdays =
    activeDays.length === 5 &&
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].every(d => activeDays.includes(d as DayAbbr));
  const isWeekends =
    activeDays.length === 2 &&
    ['Sat', 'Sun'].every(d => activeDays.includes(d as DayAbbr));

  const toggleDay = (day: DayAbbr) => {
    setActiveDays(prev => {
      const next = prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day];
      emitChange(openTime, closeTime, next);
      return next;
    });
  };

  const handleSetEveryday = () => {
    const next = [...ALL_DAYS];
    setActiveDays(next);
    emitChange(openTime, closeTime, next);
  };

  const handleSetWeekdays = () => {
    const next: DayAbbr[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    setActiveDays(next);
    emitChange(openTime, closeTime, next);
  };

  const handleSetWeekends = () => {
    const next: DayAbbr[] = ['Sat', 'Sun'];
    setActiveDays(next);
    emitChange(openTime, closeTime, next);
  };

  const handleConfirmTime = (time: string) => {
    if (pickerMode === 'open') {
      setOpenTime(time);
      emitChange(time, closeTime, activeDays);
    } else if (pickerMode === 'close') {
      setCloseTime(time);
      emitChange(openTime, time, activeDays);
    }
  };

  const handleSave = async () => {
    if (activeDays.length === 0) {
      Alert.alert(strings.common.error, 'Please select at least one operating day.');
      return;
    }
    const payload: PlaceTimings = {
      open: openTime,
      close: closeTime,
      days: activeDays.length === 7 ? ['Everyday'] : activeDays,
    };
    if (onSave) {
      await onSave(payload);
    }
  };

  return (
    <View style={styles.container}>
      {/* Live Status Preview Card */}
      <View
        style={[
          styles.previewBanner,
          {
            backgroundColor: isOpenNow
              ? 'rgba(46, 125, 50, 0.1)'
              : 'rgba(211, 47, 47, 0.1)',
            borderColor: isOpenNow
              ? 'rgba(46, 125, 50, 0.3)'
              : 'rgba(211, 47, 47, 0.3)',
            borderRadius: radius.md,
            padding: spacing.md,
            marginBottom: spacing.lg,
          },
        ]}
      >
        <View style={styles.previewLeft}>
          <MaterialCommunityIcons
            name={isOpenNow ? 'store-clock-outline' : 'clock-alert-outline'}
            size={22}
            color={isOpenNow ? colors.success : colors.danger}
          />
          <View style={{ marginLeft: spacing.sm }}>
            <Text
              style={[
                styles.previewTitle,
                {
                  color: isOpenNow ? colors.success : colors.danger,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {isOpenNow
                ? strings.owner.manage.hours.openNow
                : strings.owner.manage.hours.closedNow}
            </Text>
            <Text
              style={[
                styles.previewSubtitle,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  marginTop: 2,
                },
              ]}
            >
              {strings.owner.manage.hours.openStatusPreview} (IST)
            </Text>
          </View>
        </View>
      </View>

      {/* Time Pickers Row */}
      <View style={styles.timesSection}>
        <Text
          style={[
            styles.sectionTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.semiBold,
              fontSize: typography.sizes.base,
              marginBottom: spacing.sm,
            },
          ]}
        >
          {strings.owner.manage.hours.title}
        </Text>

        <View style={styles.timeButtonsRow}>
          {/* Open Time Button */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setPickerMode('open')}
            style={[
              styles.timeButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.md,
                padding: spacing.md,
                marginRight: spacing.sm,
              },
            ]}
          >
            <Text
              style={[
                styles.timeLabel,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {strings.owner.manage.hours.openTime}
            </Text>
            <Text
              style={[
                styles.timeValue,
                {
                  color: colors.primary,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.xl,
                  marginTop: 4,
                },
              ]}
            >
              {openTime}
            </Text>
          </TouchableOpacity>

          {/* Close Time Button */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setPickerMode('close')}
            style={[
              styles.timeButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.md,
                padding: spacing.md,
              },
            ]}
          >
            <Text
              style={[
                styles.timeLabel,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {strings.owner.manage.hours.closeTime}
            </Text>
            <Text
              style={[
                styles.timeValue,
                {
                  color: colors.primary,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.xl,
                  marginTop: 4,
                },
              ]}
            >
              {closeTime}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Overnight Note */}
        {isOvernight ? (
          <View
            style={[
              styles.overnightNote,
              {
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.sm,
                padding: spacing.sm,
                marginTop: spacing.sm,
              },
            ]}
          >
            <MaterialCommunityIcons
              name="weather-night"
              size={16}
              color={colors.primary}
            />
            <Text
              style={[
                styles.overnightText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.xs,
                  marginLeft: 6,
                },
              ]}
            >
              {strings.owner.manage.hours.closesAfterMidnight}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Days Schedule Section */}
      <View style={[styles.daysSection, { marginTop: spacing.xl }]}>
        <View style={styles.daysHeaderRow}>
          <Text
            style={[
              styles.sectionTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.base,
              },
            ]}
          >
            {strings.owner.manage.hours.subtitle}
          </Text>
        </View>

        {/* Day Shortcuts: Every day, Weekdays, Weekends */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm, marginBottom: spacing.xs }}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleSetEveryday}
            style={{
              backgroundColor: isEveryday ? colors.primary : colors.surfaceSubtle,
              borderColor: isEveryday ? colors.primary : colors.border,
              borderWidth: 1,
              borderRadius: radius.full,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs,
            }}
          >
            <Text
              style={{
                color: isEveryday ? '#FFFFFF' : colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
              }}
            >
              {strings.owner.manage.hours.everydayShortcut}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleSetWeekdays}
            style={{
              backgroundColor: isWeekdays ? colors.primary : colors.surfaceSubtle,
              borderColor: isWeekdays ? colors.primary : colors.border,
              borderWidth: 1,
              borderRadius: radius.full,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs,
            }}
          >
            <Text
              style={{
                color: isWeekdays ? '#FFFFFF' : colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
              }}
            >
              {strings.owner.manage.hours.weekdaysShortcut}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleSetWeekends}
            style={{
              backgroundColor: isWeekends ? colors.primary : colors.surfaceSubtle,
              borderColor: isWeekends ? colors.primary : colors.border,
              borderWidth: 1,
              borderRadius: radius.full,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs,
            }}
          >
            <Text
              style={{
                color: isWeekends ? '#FFFFFF' : colors.text,
                fontFamily: typography.fontFamily.semiBold,
                fontSize: typography.sizes.xs,
              }}
            >
              {strings.owner.manage.hours.weekendsShortcut}
            </Text>
          </TouchableOpacity>
        </View>

        {/* List of 7 Days */}
        <View
          style={[
            styles.daysCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              marginTop: spacing.sm,
            },
          ]}
        >
          {ALL_DAYS.map((day, index) => {
            const isDayOpen = activeDays.includes(day);
            const isLast = index === ALL_DAYS.length - 1;

            return (
              <View
                key={day}
                style={[
                  styles.dayRow,
                  {
                    borderBottomColor: colors.border,
                    borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
                    paddingVertical: spacing.sm + 2,
                    paddingHorizontal: spacing.md,
                  },
                ]}
              >
                <View style={styles.dayInfo}>
                  <Text
                    style={[
                      styles.dayName,
                      {
                        color: isDayOpen ? colors.text : colors.textMuted,
                        fontFamily: isDayOpen
                          ? typography.fontFamily.semiBold
                          : typography.fontFamily.regular,
                        fontSize: typography.sizes.sm,
                      },
                    ]}
                  >
                    {DAY_LABELS[day]}
                  </Text>
                  <Text
                    style={[
                      styles.dayTimes,
                      {
                        color: isDayOpen ? colors.textMuted : colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.xs,
                        marginTop: 2,
                      },
                    ]}
                  >
                    {isDayOpen
                      ? `${openTime} - ${closeTime}`
                      : strings.owner.manage.hours.closedDay}
                  </Text>
                </View>

                <Switch
                  value={isDayOpen}
                  onValueChange={() => toggleDay(day)}
                  trackColor={{
                    false: colors.surfaceSubtle,
                    true: colors.primary,
                  }}
                  thumbColor="#FFFFFF"
                />
              </View>
            );
          })}
        </View>
      </View>

      {/* Save Button */}
      {showSaveButton && onSave ? (
        <View style={{ marginTop: spacing.xl, marginBottom: spacing.xxl }}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleSave}
            disabled={!isDirty || isSaving || activeDays.length === 0}
            style={[
              styles.saveButton,
              {
                backgroundColor:
                  isDirty && !isSaving && activeDays.length > 0
                    ? colors.primary
                    : colors.surfaceSubtle,
                borderRadius: radius.md,
                paddingVertical: spacing.md,
                opacity: isDirty && !isSaving && activeDays.length > 0 ? 1 : 0.6,
              },
            ]}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text
                style={[
                  styles.saveButtonText,
                  {
                    color: isDirty && activeDays.length > 0 ? '#FFFFFF' : colors.textMuted,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.base,
                  },
                ]}
              >
                {strings.owner.manage.hours.saveButton}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Time Picker Modal */}
      <TimePickerModal
        visible={pickerMode !== null}
        initialTime={pickerMode === 'open' ? openTime : closeTime}
        title={
          pickerMode === 'open'
            ? strings.owner.manage.hours.openTime
            : strings.owner.manage.hours.closeTime
        }
        onConfirm={handleConfirmTime}
        onClose={() => setPickerMode(null)}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  previewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  previewLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  previewTitle: {},
  previewSubtitle: {},
  timesSection: {},
  sectionTitle: {},
  timeButtonsRow: {
    flexDirection: 'row',
  },
  timeButton: {
    flex: 1,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 70,
  },
  timeLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  timeValue: {
    letterSpacing: 1,
  },
  overnightNote: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  overnightText: {},
  daysSection: {},
  daysHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  copyButton: {},
  copyButtonText: {},
  daysCard: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dayInfo: {},
  dayName: {},
  dayTimes: {},
  saveButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  saveButtonText: {},
});
