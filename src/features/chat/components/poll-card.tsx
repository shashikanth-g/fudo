import React, { memo, useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTrackPlaceEvent } from '@/features/insights';
import { useTheme } from '@/theme';
import { ChatMessageItem } from '@/types/database';
import { useClosePoll, usePoll, useVotePoll } from '../hooks/use-poll';
import { ChatRowErrorBoundary } from './chat-row-error-boundary';
import { CountdownText } from './countdown-text';
import { PollOptionRow } from './poll-option-row';
import { VotersSheet } from './voters-sheet';

interface PollCardProps {
  message: ChatMessageItem;
  isScreenFocused?: boolean;
  readReceipt?: { text: string; accessibilityLabel: string } | null;
}

export async function openMapNavigation(lat: number, lng: number): Promise<void> {
  const appleUrl = `http://maps.apple.com/?daddr=${lat},${lng}&dirflg=d`;
  const googleUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  const url = Platform.OS === 'ios' ? appleUrl : googleUrl;

  try {
    const supported = await Linking.canOpenURL(url);
    if (supported) {
      await Linking.openURL(url);
    } else {
      await Linking.openURL(googleUrl);
    }
  } catch {
    Alert.alert(strings.common.error, strings.place?.cannotOpenMap || 'Could not open maps application.');
  }
}

export const PollCard = memo(function PollCard({
  message,
  isScreenFocused = true,
  readReceipt,
}: PollCardProps) {
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();

  const pollId = message.poll_id;
  const {
    data: poll,
    isLoading,
    isError,
    error,
    refetch,
  } = usePoll(pollId, isScreenFocused);

  const { vote, isVoting } = useVotePoll(pollId);
  const closePollMutation = useClosePoll(pollId);

  // Voters sheet state
  const [votersOption, setVotersOption] = useState<{
    id: string;
    title: string;
  } | null>(null);

  // Starter name text
  const starterName = message.is_mine
    ? strings.chat.startedVoteYou
    : message.sender_display_name
    ? strings.chat.startedVoteUser.replace('{name}', message.sender_display_name)
    : message.sender_username
    ? strings.chat.startedVoteUser.replace('{name}', `@${message.sender_username}`)
    : strings.chat.startedVoteUser.replace(
        '{name}',
        strings.chat.systemEvents?.someone || 'Someone'
      );

  const handleOpenVoters = useCallback((optionId: string, optionTitle: string) => {
    setVotersOption({ id: optionId, title: optionTitle });
  }, []);

  const handleCloseVoters = useCallback(() => {
    setVotersOption(null);
  }, []);

  const handleConfirmClose = useCallback(() => {
    if (!pollId) return;

    Alert.alert(
      strings.chat.endVoteConfirmTitle,
      strings.chat.endVoteConfirmMessage,
      [
        { text: strings.common.cancel, style: 'cancel' },
        {
          text: strings.chat.endVoteConfirmAction,
          style: 'destructive',
          onPress: async () => {
            try {
              await closePollMutation.mutateAsync();
            } catch (err: unknown) {
              const msg =
                err instanceof Error ? err.message : strings.chat.errors.generic;
              Alert.alert(strings.common.error, msg);
            }
          },
        },
      ]
    );
  }, [pollId, closePollMutation]);

  const handleOpenPlace = useCallback(
    (placeId: string | null) => {
      if (!placeId) return;
      router.push(`/place/${placeId}` as Href);
    },
    [router]
  );

  const { track } = useTrackPlaceEvent();

  const handleNavigate = useCallback((lat: number | null, lng: number | null, placeId?: string | null) => {
    if (placeId) {
      track(placeId, 'directions');
    }
    if (lat == null || lng == null) return;
    void openMapNavigation(lat, lng);
  }, [track]);

  return (
    <ChatRowErrorBoundary>
      <View style={styles.outerContainer}>
        {/* Starter Name Label */}
        <Text
          numberOfLines={1}
          style={[
            styles.starterLabel,
            {
              color: colors.textMuted,
              fontFamily: typography.fontFamily.medium,
              fontSize: typography.sizes.xs,
              marginBottom: spacing.xs,
            },
          ]}
        >
          {starterName}
        </Text>

        {/* Card Body */}
        <View
          style={[
            styles.cardBody,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.lg,
              padding: spacing.md,
            },
          ]}
        >
          {isLoading && !poll ? (
            <View style={[styles.loadingBox, { paddingVertical: spacing.lg }]}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : isError ? (
            <View style={[styles.errorBox, { paddingVertical: spacing.sm }]}>
              <Text
                style={[
                  styles.errorText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {error?.message.includes("no longer in this group")
                  ? strings.chat.youLeftGroupNotice
                  : strings.chat.errors.generic}
              </Text>
              {!error?.message.includes("no longer in this group") && (
                <TouchableOpacity
                  onPress={() => void refetch()}
                  style={[
                    styles.retryBtn,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderRadius: radius.full,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.xs,
                      marginTop: spacing.xs,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: colors.text,
                      fontFamily: typography.fontFamily.semiBold,
                      fontSize: typography.sizes.xs,
                    }}
                  >
                    {strings.common.retry}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : !poll ? null : (
            <>
              {/* Poll Header: Title */}
              <Text
                style={[
                  styles.pollTitle,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.base,
                    marginBottom: 4,
                  },
                ]}
              >
                {poll.title}
              </Text>

              {/* Status Line: Countdown / Closed + Total Votes */}
              <View style={styles.statusLine}>
                <CountdownText
                  closesAt={poll.closesAt}
                  status={poll.status}
                  style={[
                    styles.statusText,
                    {
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.statusBullet,
                    {
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.regular,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {' · '}
                </Text>
                <Text
                  style={[
                    styles.totalVotesText,
                    {
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {poll.totalVotes === 1
                    ? strings.chat.pollVoteCountOne
                    : strings.chat.pollVoteCount.replace(
                        '{count}',
                        String(poll.totalVotes)
                      )}
                </Text>
              </View>

              {/* Options List */}
              <View style={[styles.optionsList, { marginVertical: spacing.xs }]}>
                {poll.options.map(opt => (
                  <PollOptionRow
                    key={`opt-${opt.optionId}`}
                    pollId={poll.pollId}
                    item={opt}
                    totalVotes={poll.totalVotes}
                    isOpen={poll.status === 'open'}
                    isClosed={poll.status === 'closed'}
                    isMyVote={opt.optionId === poll.myOptionId}
                    isVoting={isVoting}
                    onSelectOption={vote}
                    onOpenVoters={handleOpenVoters}
                  />
                ))}
              </View>

              {/* Closed State Results & Winner summary */}
              {poll.status === 'closed' && (
                <View
                  style={[
                    styles.winnerSection,
                    {
                      borderTopColor: colors.border,
                      borderTopWidth: StyleSheet.hairlineWidth,
                      paddingTop: spacing.sm,
                      marginTop: spacing.xs,
                    },
                  ]}
                >
                  {poll.totalVotes === 0 ? (
                    <Text
                      style={[
                        styles.noVotesText,
                        {
                          color: colors.textMuted,
                          fontFamily: typography.fontFamily.regular,
                          fontSize: typography.sizes.sm,
                          textAlign: 'center',
                        },
                      ]}
                    >
                      {strings.chat.pollNoVotes}
                    </Text>
                  ) : (
                    (() => {
                      const winners = poll.options.filter(o => o.isWinner);
                      if (winners.length === 0) return null;

                      const isTie = winners.length > 1;
                      const winnerText = isTie
                        ? strings.chat.pollTie.replace(
                            '{names}',
                            winners.map(w => w.placeName).join(' & ')
                          )
                        : strings.chat.pollDecided.replace(
                            '{name}',
                            winners[0].placeName
                          );

                      const firstWinner = winners[0];

                      return (
                        <View style={styles.winnerSummaryBlock}>
                          <Text
                            style={[
                              styles.decidedText,
                              {
                                color: colors.text,
                                fontFamily: typography.fontFamily.bold,
                                fontSize: typography.sizes.sm,
                                textAlign: 'center',
                                marginBottom: spacing.sm,
                              },
                            ]}
                          >
                            {winnerText}
                          </Text>

                          {/* Action Buttons under Single Winner */}
                          {!isTie && (
                            <View style={styles.winnerActionsRow}>
                              {Boolean(firstWinner.placeId) && (
                                <TouchableOpacity
                                  activeOpacity={0.75}
                                  onPress={() => handleOpenPlace(firstWinner.placeId)}
                                  accessibilityRole="button"
                                  accessibilityLabel={strings.chat.openPlace}
                                  style={[
                                    styles.winnerActionBtn,
                                    {
                                      backgroundColor: colors.surfaceSubtle,
                                      borderColor: colors.border,
                                      borderRadius: radius.full,
                                      paddingHorizontal: spacing.md,
                                      paddingVertical: spacing.xs + 2,
                                      marginRight: spacing.sm,
                                    },
                                  ]}
                                >
                                  <Ionicons
                                    name="restaurant-outline"
                                    size={14}
                                    color={colors.text}
                                    style={{ marginRight: 4 }}
                                  />
                                  <Text
                                    style={[
                                      styles.winnerActionBtnText,
                                      {
                                        color: colors.text,
                                        fontFamily: typography.fontFamily.semiBold,
                                        fontSize: typography.sizes.xs,
                                      },
                                    ]}
                                  >
                                    {strings.chat.openPlace}
                                  </Text>
                                </TouchableOpacity>
                              )}

                              {firstWinner.placeLat != null &&
                                firstWinner.placeLng != null && (
                                  <TouchableOpacity
                                    activeOpacity={0.75}
                                    onPress={() =>
                                      handleNavigate(
                                        firstWinner.placeLat,
                                        firstWinner.placeLng,
                                        firstWinner.placeId
                                      )
                                    }
                                    accessibilityRole="button"
                                    accessibilityLabel={strings.chat.navigate}
                                    style={[
                                      styles.winnerActionBtn,
                                      {
                                        backgroundColor: colors.primary,
                                        borderRadius: radius.full,
                                        paddingHorizontal: spacing.md,
                                        paddingVertical: spacing.xs + 2,
                                      },
                                    ]}
                                  >
                                    <Ionicons
                                      name="navigate-outline"
                                      size={14}
                                      color="#FFFFFF"
                                      style={{ marginRight: 4 }}
                                    />
                                    <Text
                                      style={[
                                        styles.winnerActionBtnText,
                                        {
                                          color: '#FFFFFF',
                                          fontFamily: typography.fontFamily.semiBold,
                                          fontSize: typography.sizes.xs,
                                        },
                                      ]}
                                    >
                                      {strings.chat.navigate}
                                    </Text>
                                  </TouchableOpacity>
                                )}
                            </View>
                          )}
                        </View>
                      );
                    })()
                  )}
                </View>
              )}

              {/* End Vote Now Button (only for creator or admin while open) */}
              {poll.canClose && poll.status === 'open' && (
                <View
                  style={[
                    styles.footerActions,
                    {
                      borderTopColor: colors.border,
                      borderTopWidth: StyleSheet.hairlineWidth,
                      paddingTop: spacing.xs + 2,
                      marginTop: spacing.xs,
                      alignItems: 'center',
                    },
                  ]}
                >
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handleConfirmClose}
                    disabled={closePollMutation.isPending}
                    accessibilityRole="button"
                    accessibilityLabel={strings.chat.endVoteNow}
                    style={styles.endVoteBtn}
                  >
                    {closePollMutation.isPending ? (
                      <ActivityIndicator size="small" color={colors.danger} />
                    ) : (
                      <Text
                        style={[
                          styles.endVoteText,
                          {
                            color: colors.danger,
                            fontFamily: typography.fontFamily.medium,
                            fontSize: typography.sizes.xs,
                          },
                        ]}
                      >
                        {strings.chat.endVoteNow}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
        </View>

        {/* Read Receipt (under the poll card) */}
        {Boolean(readReceipt) && (
          <View style={[styles.readReceiptContainer, { alignItems: 'flex-end', paddingHorizontal: 4 }]}>
            <Text
              accessibilityRole="text"
              accessibilityLabel={readReceipt?.accessibilityLabel}
              style={[
                styles.readReceiptText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs - 1,
                  marginTop: 2,
                },
              ]}
            >
              {readReceipt?.text}
            </Text>
          </View>
        )}

        {/* Voters Sheet */}
        <VotersSheet
          visible={Boolean(votersOption)}
          pollId={pollId ?? null}
          optionId={votersOption?.id ?? null}
          optionTitle={votersOption?.title ?? ''}
          onClose={handleCloseVoters}
        />
      </View>
    </ChatRowErrorBoundary>
  );
});

const styles = StyleSheet.create({
  outerContainer: {
    width: '100%',
    paddingHorizontal: 8,
    marginVertical: 6,
  },
  starterLabel: {
    paddingHorizontal: 4,
  },
  readReceiptContainer: {
    marginTop: 2,
  },
  readReceiptText: {},
  cardBody: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  loadingBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    textAlign: 'center',
  },
  retryBtn: {},
  pollTitle: {},
  statusLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusText: {},
  statusBullet: {},
  totalVotesText: {},
  optionsList: {},
  winnerSection: {},
  noVotesText: {
    paddingVertical: 4,
  },
  winnerSummaryBlock: {
    alignItems: 'center',
  },
  decidedText: {},
  winnerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  winnerActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  winnerActionBtnText: {},
  footerActions: {},
  endVoteBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  endVoteText: {},
});
