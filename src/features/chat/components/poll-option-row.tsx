import React, { memo } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '@/components';
import { PLACE_TYPE_LABELS, PRICE_TIER_LABELS, strings } from '@/config';
import { useTheme } from '@/theme';
import { PlaceType, PriceTier } from '@/types/database';
import { PollOptionItem } from '../api';
import { usePollVoters } from '../hooks/use-poll';

interface PollOptionRowProps {
  pollId: string;
  item: PollOptionItem;
  totalVotes: number;
  isOpen: boolean;
  isClosed: boolean;
  isMyVote: boolean;
  isVoting: boolean;
  onSelectOption: (optionId: string | null) => void;
  onOpenVoters: (optionId: string, optionTitle: string) => void;
}

export const PollOptionRow = memo(function PollOptionRow({
  pollId,
  item,
  totalVotes,
  isOpen,
  isClosed,
  isMyVote,
  isVoting,
  onSelectOption,
  onOpenVoters,
}: PollOptionRowProps) {
  const { colors, radius, spacing, typography } = useTheme();

  // Read from voters cache if already loaded (disabled: true prevents automatic fetch)
  const { data: cachedVoters } = usePollVoters(pollId, item.optionId, false);
  const tinyVoters = cachedVoters ? cachedVoters.slice(0, 3) : [];

  const percentage =
    totalVotes > 0 ? Math.round((item.votes / totalVotes) * 100) : 0;

  // Metadata labels
  const typeLabel = item.placeType
    ? PLACE_TYPE_LABELS[item.placeType as PlaceType] || item.placeType
    : null;

  const priceLabel =
    item.placePriceTier != null
      ? PRICE_TIER_LABELS[item.placePriceTier as PriceTier] || null
      : null;

  let ratingLabel: string | null = null;
  if (item.placeRatingAvg != null && item.placeRatingCount != null) {
    if (item.placeRatingCount > 0) {
      ratingLabel = `★ ${item.placeRatingAvg.toFixed(1)} (${item.placeRatingCount})`;
    } else {
      ratingLabel = strings.craves?.newRating || 'New';
    }
  }

  const subtitleParts = [typeLabel, priceLabel, ratingLabel].filter(Boolean);
  const subtitleText = subtitleParts.join(' · ');

  const handleRowPress = () => {
    if (!isOpen || isVoting) return;
    if (isMyVote) {
      onSelectOption(null); // Deselect vote
    } else {
      onSelectOption(item.optionId);
    }
  };

  const handleVotesPress = () => {
    onOpenVoters(item.optionId, item.placeName);
  };

  const voteLabelText =
    item.votes === 1
      ? strings.chat.pollVoteCountOne
      : strings.chat.pollVoteCount.replace('{count}', String(item.votes));

  const accessibilityLabel = `${item.placeName}, ${item.votes} votes${
    isMyVote ? ', your vote' : ''
  }${item.isWinner ? ', winner' : ''}`;

  return (
    <TouchableOpacity
      activeOpacity={isOpen ? 0.75 : 1}
      onPress={handleRowPress}
      disabled={!isOpen || isVoting}
      accessibilityRole="radio"
      accessibilityState={{ selected: isMyVote }}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.container,
        {
          borderRadius: radius.md,
          backgroundColor:
            isClosed && item.isWinner
              ? colors.pollWinnerBg
              : colors.surfaceSubtle,
          borderColor:
            isClosed && item.isWinner
              ? colors.pollWinnerBorder
              : isMyVote
              ? colors.primary
              : colors.border,
          borderWidth: isClosed && item.isWinner || isMyVote ? 1.5 : 1,
          marginVertical: spacing.xs,
        },
      ]}
    >
      {/* Percentage Fill Bar */}
      {percentage > 0 && (
        <View
          style={[
            styles.fillBar,
            {
              width: `${percentage}%`,
              backgroundColor: isMyVote
                ? colors.pollBarFillSelected
                : colors.pollBarFill,
              borderRadius: radius.md - 2,
            },
          ]}
        />
      )}

      {/* Row Content Overlay */}
      <View style={[styles.contentRow, { padding: spacing.sm + 2 }]}>
        {/* Place Thumbnail */}
        {item.placeCoverUrl ? (
          <Image
            source={{ uri: item.placeCoverUrl }}
            style={[styles.thumbnail, { borderRadius: radius.sm }]}
            contentFit="cover"
          />
        ) : (
          <View
            style={[
              styles.thumbnailPlaceholder,
              {
                borderRadius: radius.sm,
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            <Ionicons name="restaurant" size={16} color={colors.textMuted} />
          </View>
        )}

        {/* Text Info */}
        <View style={styles.textContainer}>
          <View style={styles.titleLine}>
            <Text
              numberOfLines={1}
              style={[
                styles.placeName,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {item.placeName}
            </Text>

            {isClosed && item.isWinner && (
              <View
                style={[
                  styles.winnerChip,
                  {
                    backgroundColor: colors.pollWinnerBadge,
                    borderRadius: radius.full,
                    paddingHorizontal: spacing.xs + 2,
                    marginLeft: spacing.xs,
                  },
                ]}
              >
                <Ionicons
                  name="trophy"
                  size={11}
                  color={colors.pollWinnerBadgeText}
                  style={{ marginRight: 2 }}
                />
                <Text
                  style={[
                    styles.winnerChipText,
                    {
                      color: colors.pollWinnerBadgeText,
                      fontFamily: typography.fontFamily.bold,
                      fontSize: typography.sizes.xs - 2,
                    },
                  ]}
                >
                  {strings.chat.winner}
                </Text>
              </View>
            )}
          </View>

          {Boolean(subtitleText) && (
            <Text
              numberOfLines={1}
              style={[
                styles.subtitle,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  marginTop: 2,
                },
              ]}
            >
              {subtitleText}
            </Text>
          )}

          {/* Tiny Voter Avatars (if cached) */}
          {tinyVoters.length > 0 && (
            <View style={styles.tinyAvatarsRow}>
              {tinyVoters.map((voter, idx) => (
                <View
                  key={`voter-${voter.user_id}`}
                  style={[
                    styles.tinyAvatarWrapper,
                    {
                      marginLeft: idx > 0 ? -6 : 0,
                      borderColor: colors.surface,
                    },
                  ]}
                >
                  <Avatar
                    url={voter.avatar_url}
                    name={voter.display_name || voter.username || 'U'}
                    size={16}
                  />
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Votes Count Pill & Radio Circle */}
        <View style={styles.rightGroup}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleVotesPress}
            style={[
              styles.votesPill,
              {
                paddingHorizontal: spacing.xs + 4,
                paddingVertical: 2,
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.full,
                marginRight: spacing.sm,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`${voteLabelText}, view voters`}
          >
            <Text
              style={[
                styles.votesPillText,
                {
                  color: isMyVote ? colors.primary : colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.xs,
                },
              ]}
            >
              {item.votes}
            </Text>
          </TouchableOpacity>

          {/* Radio Indicator */}
          <View
            style={[
              styles.radioCircle,
              {
                borderColor: isMyVote ? colors.primary : colors.border,
                backgroundColor: colors.surface,
              },
            ]}
          >
            {isMyVote && (
              <View
                style={[
                  styles.radioDot,
                  { backgroundColor: colors.primary },
                ]}
              />
            )}
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
  },
  fillBar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 1,
  },
  thumbnail: {
    width: 40,
    height: 40,
  },
  thumbnailPlaceholder: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    flex: 1,
    marginLeft: 10,
    marginRight: 6,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  placeName: {
    flexShrink: 1,
  },
  winnerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 1,
  },
  winnerChipText: {
    textTransform: 'uppercase',
  },
  subtitle: {},
  tinyAvatarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  tinyAvatarWrapper: {
    borderRadius: 9999,
    borderWidth: 1,
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  votesPill: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  votesPillText: {},
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
