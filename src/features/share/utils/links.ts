import { webBaseUrl } from '@/config';

/**
 * Strict RFC 4122 UUID regex (v1-v5).
 * Only matches 8-4-4-4-12 hex characters separated by hyphens.
 */
export const STRICT_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface ParsedIncomingLink {
  type: 'post' | 'place' | 'user';
  id: string;
}

/**
 * Builds public web share URL for a post.
 * Format: https://anioku.com/p/{id}
 */
export function buildPostLink(id: string): string {
  return `${webBaseUrl}/p/${id}`;
}

/**
 * Builds public web share URL for a place.
 * Format: https://anioku.com/place/{id}
 */
export function buildPlaceLink(id: string): string {
  return `${webBaseUrl}/place/${id}`;
}

/**
 * Builds public web share URL for a user profile.
 * Format: https://anioku.com/u/{id}
 */
export function buildProfileLink(id: string): string {
  return `${webBaseUrl}/u/${id}`;
}

/**
 * Parses incoming URL or path and validates its target.
 * Accepts:
 * (a) App custom scheme links (e.g. fudo://p/{id}, fudo://place/{id}, fudo://u/{id})
 * (b) Public HTTPS links on webBaseUrl (e.g. https://anioku.com/p/{id})
 * (c) Expo Go links (e.g. exp://<ip>:8081/--/p/{id})
 * (d) Raw relative path strings (e.g. /p/{id})
 *
 * Returns { type: 'post' | 'place' | 'user', id } ONLY when the ID matches a strict UUID regex.
 * Returns null for anything else. Never throws.
 */
export function parseIncomingLink(
  rawUrl: string | null | undefined
): ParsedIncomingLink | null {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return null;
  }

  try {
    let clean = rawUrl.trim();
    if (!clean) return null;

    // 1. Strip query strings and hash anchors
    const queryIndex = clean.indexOf('?');
    if (queryIndex !== -1) {
      clean = clean.substring(0, queryIndex);
    }
    const hashIndex = clean.indexOf('#');
    if (hashIndex !== -1) {
      clean = clean.substring(0, hashIndex);
    }

    let path = '';

    // 2. Case A: Expo Go format: exp://.../--/path
    const expoGoMarker = '/--/';
    const expoIndex = clean.indexOf(expoGoMarker);
    if (expoIndex !== -1) {
      path = clean.substring(expoIndex + expoGoMarker.length);
    }
    // 3. Case B: Custom Scheme: fudo:// or fudo:///
    else if (/^fudo:\/+/i.test(clean)) {
      path = clean.replace(/^fudo:\/+/i, '');
    }
    // 4. Case C: Web URL: https://anioku.com/...
    else if (/^https?:\/\//i.test(clean)) {
      try {
        const parsedUrl = new URL(clean);
        const host = parsedUrl.hostname.toLowerCase();
        // Host must strictly match anioku.com or www.anioku.com
        if (host === 'anioku.com' || host === 'www.anioku.com') {
          path = parsedUrl.pathname;
        } else {
          return null;
        }
      } catch {
        // Fallback prefix string check if URL constructor fails
        const withoutProto = clean.replace(/^https?:\/\//i, '');
        if (
          withoutProto.startsWith('anioku.com') ||
          withoutProto.startsWith('www.anioku.com')
        ) {
          path = withoutProto.replace(/^[^/]+/, '');
        } else {
          return null;
        }
      }
    }
    // 5. Case D: Relative path
    else {
      path = clean;
    }

    // Normalize path: leading slash, no trailing slashes
    path = '/' + path.replace(/^\/+/, '').replace(/\/+$/, '');

    // Split path into segments
    const segments = path.split('/').filter(Boolean);
    if (segments.length !== 2) {
      return null;
    }

    const [prefix, rawId] = segments;
    const lowerPrefix = prefix.toLowerCase();
    const id = rawId.toLowerCase();

    // Verify strict UUID
    if (!STRICT_UUID_REGEX.test(id)) {
      return null;
    }

    // Map allowed path prefixes
    if (lowerPrefix === 'p' || lowerPrefix === 'post') {
      return { type: 'post', id };
    }
    if (lowerPrefix === 'place') {
      return { type: 'place', id };
    }
    if (lowerPrefix === 'u' || lowerPrefix === 'user') {
      return { type: 'user', id };
    }

    return null;
  } catch {
    return null;
  }
}

