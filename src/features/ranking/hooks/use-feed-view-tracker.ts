import { useEffect, useRef } from 'react';
import { useSession } from '@/features/auth';
import { recordPostView } from '../api';
import { UseFeedViewTrackerParams } from '../types';

const PHOTO_THRESHOLD_MS = 2000;
const VIDEO_THRESHOLD_MS = 3000;

interface ActiveTrackingState {
  postId: string;
  thresholdMs: number;
  accumulatedMs: number;
  lastTickStartMs: number | null;
  firstReportedMs: number | null;
  finalSent: boolean;
}

/**
 * Tracks real on-screen / active-playback watch time for the currently visible post.
 * - Photo threshold: 2000ms
 * - Video threshold: 3000ms of actual playing time (not paused)
 * - Counts only while tab is focused, app is active, and no sheet/modal covers the feed
 * - Skips signed-out users and caller's own posts
 * - Sends initial view once per post per feed session (Set cleared when user changes)
 * - Sends ONE final update on leaving the item if total watched >= 2x first reported time
 */
export function useFeedViewTracker({
  activeItem,
  isActiveAllowed,
  isVideoPlaying,
  sessionKey,
}: UseFeedViewTrackerParams): void {
  const { user } = useSession();
  const userId = user?.id ?? null;

  const reportedPostsRef = useRef<Set<string>>(new Set());
  const prevUserIdRef = useRef<string | null>(userId);
  const prevSessionKeyRef = useRef<string | undefined>(sessionKey);

  const activeTrackingRef = useRef<ActiveTrackingState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const flushAndFinalizeCurrent = () => {
    clearTimer();
    const state = activeTrackingRef.current;
    if (!state) return;

    if (state.lastTickStartMs !== null) {
      state.accumulatedMs += Math.max(0, Date.now() - state.lastTickStartMs);
      state.lastTickStartMs = null;
    }

    if (
      userId &&
      state.firstReportedMs !== null &&
      !state.finalSent &&
      state.accumulatedMs >= state.firstReportedMs * 2
    ) {
      state.finalSent = true;
      void recordPostView(state.postId, state.accumulatedMs);
    }

    activeTrackingRef.current = null;
  };

  // Clear per-session reported Set when signed-in user or feed session changes
  useEffect(() => {
    if (prevUserIdRef.current !== userId || prevSessionKeyRef.current !== sessionKey) {
      reportedPostsRef.current.clear();
      prevUserIdRef.current = userId;
      prevSessionKeyRef.current = sessionKey;
    }
  }, [userId, sessionKey]);

  const activePostId = activeItem?.postId ?? null;
  const activeAuthorId = activeItem?.authorId ?? null;
  const activeMediaType = activeItem?.mediaType ?? 'photo';

  // Handle item transitions (leaving previous item, entering new item)
  useEffect(() => {
    if (activeTrackingRef.current && activeTrackingRef.current.postId !== activePostId) {
      flushAndFinalizeCurrent();
    }

    if (activePostId && userId && activeAuthorId !== userId) {
      if (!activeTrackingRef.current || activeTrackingRef.current.postId !== activePostId) {
        const thresholdMs =
          activeMediaType === 'video' ? VIDEO_THRESHOLD_MS : PHOTO_THRESHOLD_MS;
        activeTrackingRef.current = {
          postId: activePostId,
          thresholdMs,
          accumulatedMs: 0,
          lastTickStartMs: null,
          firstReportedMs: null,
          finalSent: false,
        };
      }
    } else if (!activePostId || !userId || activeAuthorId === userId) {
      flushAndFinalizeCurrent();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePostId, activeAuthorId, activeMediaType, userId]);

  // Handle counting start / pause / resume based on visibility & playback
  const isCounting = Boolean(
    userId &&
      activePostId &&
      activeAuthorId !== userId &&
      isActiveAllowed &&
      (activeMediaType !== 'video' || isVideoPlaying)
  );

  useEffect(() => {
    const state = activeTrackingRef.current;
    if (!state || state.postId !== activePostId) {
      clearTimer();
      return;
    }

    if (isCounting) {
      if (state.lastTickStartMs === null) {
        state.lastTickStartMs = Date.now();
      }

      if (
        state.firstReportedMs === null &&
        !reportedPostsRef.current.has(state.postId)
      ) {
        clearTimer();
        const remainingMs = Math.max(0, state.thresholdMs - state.accumulatedMs);
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          const current = activeTrackingRef.current;
          if (!current || current.postId !== state.postId) return;

          if (current.lastTickStartMs !== null) {
            current.accumulatedMs += Math.max(0, Date.now() - current.lastTickStartMs);
            current.lastTickStartMs = Date.now();
          }

          if (
            current.firstReportedMs === null &&
            !reportedPostsRef.current.has(current.postId) &&
            current.accumulatedMs >= current.thresholdMs
          ) {
            reportedPostsRef.current.add(current.postId);
            current.firstReportedMs = current.accumulatedMs;
            void recordPostView(current.postId, current.accumulatedMs);
          }
        }, remainingMs);
      }
    } else {
      clearTimer();
      if (state.lastTickStartMs !== null) {
        state.accumulatedMs += Math.max(0, Date.now() - state.lastTickStartMs);
        state.lastTickStartMs = null;
      }
    }

    return () => {
      clearTimer();
    };
  }, [isCounting, activePostId]);

  // Finalize on unmount
  useEffect(() => {
    return () => {
      flushAndFinalizeCurrent();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
