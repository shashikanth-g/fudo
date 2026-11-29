import { MetricChange, PlaceViewHoursRow } from '../types';

/**
 * Formats a metric count into compact human-readable text.
 * 0 -> '0'
 * 999 -> '999'
 * 1200 -> '1.2K'
 * 10500 -> '10.5K'
 * 1000000 -> '1M'
 */
export function formatMetricNumber(count: number | null | undefined): string {
  if (count == null || count <= 0) return '0';
  if (count < 1000) return String(count);
  if (count < 1000000) {
    const k = count / 1000;
    const formatted = k.toFixed(k % 1 >= 0.05 ? 1 : 0);
    return `${formatted}K`;
  }
  const m = count / 1000000;
  const formatted = m.toFixed(m % 1 >= 0.05 ? 1 : 0);
  return `${formatted}M`;
}

/**
 * Calculates percentage change between current and previous analytical periods.
 * - Previous 0 and Current > 0: "New" (positive)
 * - Previous 0 and Current 0: "–" (neutral)
 * - Previous > 0: "+X%" (positive) or "-X%" (negative) rounded to whole percent
 */
export function calculateChange(current: number, previous: number): MetricChange {
  if (previous === 0 && current === 0) {
    return { label: '–', type: 'neutral' };
  }
  if (previous === 0 && current > 0) {
    return { label: 'New', type: 'positive' };
  }
  if (previous > 0) {
    const percent = Math.round(((current - previous) / previous) * 100);
    if (percent > 0) {
      return { label: `+${percent}%`, type: 'positive' };
    }
    if (percent < 0) {
      return { label: `${percent}%`, type: 'negative' };
    }
    return { label: '0%', type: 'neutral' };
  }
  return { label: '–', type: 'neutral' };
}

/**
 * Converts a 24-hour integer (0..23) to 12-hour format with am/pm.
 * 0 -> '12 am'
 * 6 -> '6 am'
 * 12 -> '12 pm'
 * 18 -> '6 pm'
 * 23 -> '11 pm'
 */
export function formatHour12(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  if (normalized === 0) return '12 am';
  if (normalized < 12) return `${normalized} am`;
  if (normalized === 12) return '12 pm';
  return `${normalized - 12} pm`;
}

/**
 * Finds the three consecutive hours with the highest total views.
 * Returns null if all views are zero.
 */
export function findBusiestHoursWindow(
  hours: PlaceViewHoursRow[]
): { start: string; end: string } | null {
  if (!hours || hours.length === 0) return null;

  const totalViews = hours.reduce((sum, h) => sum + (h.views || 0), 0);
  if (totalViews === 0) return null;

  // Build a lookup for all 24 hours
  const viewsByHour = new Array(24).fill(0);
  for (const h of hours) {
    if (h.hour >= 0 && h.hour < 24) {
      viewsByHour[h.hour] = h.views || 0;
    }
  }

  let maxWindowSum = -1;
  let bestStartHour = 0;

  for (let start = 0; start < 24; start++) {
    const h1 = viewsByHour[start];
    const h2 = viewsByHour[(start + 1) % 24];
    const h3 = viewsByHour[(start + 2) % 24];
    const windowSum = h1 + h2 + h3;

    if (windowSum > maxWindowSum) {
      maxWindowSum = windowSum;
      bestStartHour = start;
    }
  }

  const endHour = (bestStartHour + 2) % 24;

  return {
    start: formatHour12(bestStartHour),
    end: formatHour12(endHour),
  };
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Formats a calendar day ISO string (YYYY-MM-DD) into a concise axis label.
 * For 7 days: Day name (e.g., 'Mon')
 * For 30 days: Day + Month (e.g., '1 Nov')
 */
export function formatDayLabel(dayIso: string, periodDays: number): string {
  try {
    const parts = dayIso.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const monthIndex = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const date = new Date(year, monthIndex, day);

      if (periodDays <= 7) {
        return DAY_NAMES[date.getDay()] ?? dayIso;
      }
      return `${day} ${MONTH_NAMES[monthIndex] ?? ''}`;
    }
    return dayIso;
  } catch {
    return dayIso;
  }
}
