/**
 * Formats a count into a concise human-readable string.
 * e.g.:
 * 0 -> '0'
 * 42 -> '42'
 * 999 -> '999'
 * 1000 -> '1K'
 * 1200 -> '1.2K'
 * 10500 -> '10.5K'
 * 1000000 -> '1M'
 */
export function formatCount(count: number | null | undefined): string {
  if (count == null || count <= 0) return '0';
  if (count < 1000) return count.toString();
  if (count < 1000000) {
    const k = count / 1000;
    const formatted = k.toFixed(k % 1 >= 0.05 ? 1 : 0);
    return `${formatted}K`;
  }
  const m = count / 1000000;
  const formatted = m.toFixed(m % 1 >= 0.05 ? 1 : 0);
  return `${formatted}M`;
}

