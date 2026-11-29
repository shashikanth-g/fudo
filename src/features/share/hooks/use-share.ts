import { useCallback } from 'react';
import { Share } from 'react-native';
import { strings } from '@/config';
import { useTrackPlaceEvent } from '@/features/insights';
import {
  buildPlaceLink,
  buildPostLink,
  buildProfileLink,
} from '../utils/links';

export interface SharePostParams {
  id: string;
  dishName?: string | null;
  placeName?: string | null;
  placeId?: string | null;
}

export interface SharePlaceParams {
  id: string;
  name: string;
}

export interface ShareProfileParams {
  id: string;
  username: string;
}

export function useShare() {
  const { track } = useTrackPlaceEvent();

  const sharePost = useCallback(async (params: SharePostParams) => {
    const link = buildPostLink(params.id);
    let message = '';

    if (params.dishName && params.placeName) {
      message = strings.share.messages.postWithDish
        .replace('{dish}', params.dishName)
        .replace('{place}', params.placeName)
        .replace('{link}', link);
    } else if (params.placeName) {
      message = strings.share.messages.postWithPlace
        .replace('{place}', params.placeName)
        .replace('{link}', link);
    } else {
      message = strings.share.messages.postDefault.replace('{link}', link);
    }

    try {
      const result = await Share.share({
        message,
        url: link,
      });
      if (result.action === Share.sharedAction && params.placeId) {
        track(params.placeId, 'share');
      }
    } catch {
      // User cancelled or share dismissed
    }
  }, [track]);

  const sharePlace = useCallback(async (params: SharePlaceParams) => {
    const link = buildPlaceLink(params.id);
    const message = strings.share.messages.place
      .replace('{place}', params.name)
      .replace('{link}', link);

    try {
      const result = await Share.share({
        message,
        url: link,
      });
      if (result.action === Share.sharedAction && params.id) {
        track(params.id, 'share');
      }
    } catch {
      // User cancelled
    }
  }, [track]);

  const shareProfile = useCallback(async (params: ShareProfileParams) => {
    const link = buildProfileLink(params.id);
    const message = strings.share.messages.profile
      .replace('{username}', params.username)
      .replace('{link}', link);

    try {
      await Share.share({
        message,
        url: link,
      });
    } catch {
      // User cancelled
    }
  }, []);

  return {
    sharePost,
    sharePlace,
    shareProfile,
  };
}

