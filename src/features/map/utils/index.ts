import { strings } from '@/config';

/**
 * Calculates radius in meters from visible map latitude delta.
 * Formula: clamp(round(latitudeDelta * 111000 / 2), 1000, 20000) metres.
 */
export function calculateRadiusFromRegion(latitudeDelta: number): number {
  const calculated = Math.round((latitudeDelta * 111000) / 2);
  return Math.min(Math.max(calculated, 1000), 20000);
}

/**
 * Parses PostGIS geography Point from GeoJSON, WKT, or EWKB hex string.
 */
export function parsePostGisPoint(
  location: unknown
): { latitude: number; longitude: number } | null {
  if (!location) return null;

  // 1. GeoJSON object
  if (typeof location === 'object' && location !== null) {
    const geo = location as { type?: string; coordinates?: number[] };
    if (
      geo.type === 'Point' &&
      Array.isArray(geo.coordinates) &&
      geo.coordinates.length >= 2
    ) {
      const lng = geo.coordinates[0];
      const lat = geo.coordinates[1];
      if (isValidCoord(lat, lng)) {
        return { latitude: lat, longitude: lng };
      }
    }
  }

  // 2. String (WKT or EWKB hex)
  if (typeof location === 'string') {
    const trimmed = location.trim();

    // WKT: POINT(longitude latitude)
    const wktMatch = trimmed.match(/POINT\s*\(\s*([-\d.]+)\s+([-\d.]+)\s*\)/i);
    if (wktMatch) {
      const lng = parseFloat(wktMatch[1]);
      const lat = parseFloat(wktMatch[2]);
      if (isValidCoord(lat, lng)) {
        return { latitude: lat, longitude: lng };
      }
    }

    // EWKB hex string (e.g. 0101000020E6100000...)
    if (trimmed.length >= 42 && /^[0-9a-fA-F]+$/.test(trimmed)) {
      try {
        const isLittleEndian = trimmed.substring(0, 2).toLowerCase() === '01';
        const typeHex = trimmed.substring(2, 10);
        const hasSrid = typeHex.toLowerCase().includes('20');
        const offset = hasSrid ? 18 : 10;
        const xHex = trimmed.substring(offset, offset + 16);
        const yHex = trimmed.substring(offset + 16, offset + 32);

        const hexToDouble = (hex: string): number => {
          const buffer = new ArrayBuffer(8);
          const bytes = new Uint8Array(buffer);
          for (let i = 0; i < 8; i++) {
            const byte = parseInt(hex.substring(i * 2, i * 2 + 2), 16);
            bytes[isLittleEndian ? i : 7 - i] = byte;
          }
          return new DataView(buffer).getFloat64(0, isLittleEndian);
        };

        const lng = hexToDouble(xHex);
        const lat = hexToDouble(yHex);
        if (isValidCoord(lat, lng)) {
          return { latitude: lat, longitude: lng };
        }
      } catch {
        // Fallback if parsing fails
      }
    }
  }

  return null;
}

function isValidCoord(lat: number, lng: number): boolean {
  return (
    !isNaN(lat) &&
    !isNaN(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Formats distance in meters into friendly km/m string using centralized strings.
 */
export function formatDistance(distanceM: number | null | undefined): string | null {
  if (distanceM == null || isNaN(distanceM)) return null;

  if (distanceM < 1000) {
    return `${Math.round(distanceM)} ${strings.map.metersUnit}`;
  }

  const inKm = (distanceM / 1000).toFixed(1);
  return `${inKm} ${strings.map.kilometersUnit}`;
}
