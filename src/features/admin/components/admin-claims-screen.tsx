import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, Button, SegmentedControl, StatusChip } from '@/components';
import { strings } from '@/config';
import { useRefreshHandler } from '@/lib/refresh';
import { useTheme } from '@/theme';
import { AdminListClaimsResult, ClaimStatus } from '@/types/database';
import { useAdminClaims, useAdminReviewClaim } from '../hooks';
import { AdminHeader } from './admin-header';
import { AdminOfflineBanner } from './admin-offline-banner';
import { confirmAdminAction } from './confirm-dialog';
import { ReasonSheet } from './reason-sheet';

function formatDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return isoString;
  }
}

export function AdminClaimsScreen() {
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();

  const [statusTab, setStatusTab] = useState<ClaimStatus>('pending');
  const [selectedClaim, setSelectedClaim] =
    useState<AdminListClaimsResult | null>(null);
  const [verifyOwner, setVerifyOwner] = useState(true);
  const [showRejectSheet, setShowRejectSheet] = useState(false);

  const {
    claims,
    isLoading,
    isRefetching,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isError,
  } = useAdminClaims(statusTab);

  const handleRefresh = useRefreshHandler(refetch);

  const reviewClaimMutation = useAdminReviewClaim();

  const tabOptions = useMemo(
    () => [
      { value: 'pending' as const, label: strings.admin.claims.tabs.pending },
      { value: 'approved' as const, label: strings.admin.claims.tabs.approved },
      { value: 'rejected' as const, label: strings.admin.claims.tabs.rejected },
    ],
    []
  );

  const handleCall = async (phone: string) => {
    const cleanPhone = phone.trim();
    if (!cleanPhone) return;

    const url = `tel:${cleanPhone}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert(
          strings.common.error,
          strings.admin.errors.telNotSupported
        );
      }
    } catch {
      Alert.alert(
        strings.common.error,
        strings.admin.errors.telNotSupported
      );
    }
  };

  const handleApprove = () => {
    if (!selectedClaim || reviewClaimMutation.isPending) return;

    const confirmMsg = strings.admin.claims.approveConfirmMessage
      .replace('{claimant}', `@${selectedClaim.claimant_username}`)
      .replace('{place}', selectedClaim.place_name);

    confirmAdminAction({
      title: strings.admin.claims.approveConfirmTitle,
      message: confirmMsg,
      confirmLabel: strings.admin.claims.approveButton,
      onConfirm: async () => {
        try {
          await reviewClaimMutation.mutateAsync({
            p_claim_id: selectedClaim.id,
            p_decision: 'approve',
            p_verify: verifyOwner,
          });
          setSelectedClaim(null);
        } catch (err: unknown) {
          const msg =
            err instanceof Error ? err.message : strings.admin.errors.generic;
          Alert.alert(strings.common.error, msg);
        }
      },
    });
  };

  const handleRejectConfirm = (reason: string) => {
    if (!selectedClaim || reviewClaimMutation.isPending) return;

    confirmAdminAction({
      title: strings.admin.claims.rejectConfirmTitle,
      message: strings.admin.claims.rejectConfirmMessage,
      confirmLabel: strings.admin.claims.rejectButton,
      isDestructive: true,
      onConfirm: async () => {
        try {
          await reviewClaimMutation.mutateAsync({
            p_claim_id: selectedClaim.id,
            p_decision: 'reject',
            p_reason: reason,
          });
          setShowRejectSheet(false);
          setSelectedClaim(null);
        } catch (err: unknown) {
          const msg =
            err instanceof Error ? err.message : strings.admin.errors.generic;
          Alert.alert(strings.common.error, msg);
        }
      },
    });
  };

  const renderItem = ({ item }: { item: AdminListClaimsResult }) => {
    const dateStr = formatDate(item.created_at);

    return (
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => {
          setSelectedClaim(item);
          setVerifyOwner(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={`Claim for ${item.place_name} by @${item.claimant_username}`}
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.md,
            padding: spacing.md,
            marginBottom: spacing.sm,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={{ flex: 1, marginRight: spacing.sm }}>
            <Text
              numberOfLines={1}
              style={[
                styles.placeName,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.base,
                },
              ]}
            >
              {item.place_name}
            </Text>

            <View style={[styles.claimantRow, { marginTop: 4, alignItems: 'center' }]}>
              <Avatar
                name={item.claimant_username}
                size="sm"
                style={{ marginRight: spacing.xs }}
              />
              <Text
                style={[
                  styles.claimantText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {strings.admin.claims.claimantPrefix}{' '}
                <Text style={{ color: colors.primary }}>
                  @{item.claimant_username}
                </Text>
              </Text>

              {item.claimant_is_verified && (
                <Ionicons
                  name="shield-checkmark"
                  size={12}
                  color={colors.primary}
                  style={{ marginLeft: 4 }}
                />
              )}
            </View>
          </View>

          <StatusChip status={item.status} />
        </View>

        {item.note && (
          <Text
            numberOfLines={2}
            style={[
              styles.cardNote,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
                backgroundColor: colors.surfaceSubtle,
                borderRadius: radius.sm,
                padding: spacing.xs + 2,
                marginTop: spacing.sm,
              },
            ]}
          >
            {item.note}
          </Text>
        )}

        <View style={[styles.cardFooter, { marginTop: spacing.sm }]}>
          <Text
            style={[
              styles.cardDate,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {dateStr}
          </Text>

          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdminHeader title={strings.admin.claims.title} />

      {/* Segmented Filter */}
      <View
        style={[
          styles.segmentedContainer,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingHorizontal: spacing.md,
            paddingBottom: spacing.sm,
          },
        ]}
      >
        <SegmentedControl
          options={tabOptions}
          selected={statusTab}
          onChange={setStatusTab}
        />
      </View>

      <FlatList
        data={claims}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={[styles.listContent, { padding: spacing.md }]}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={<AdminOfflineBanner />}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) {
            fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          isLoading ? (
            <View style={[styles.centerBox, { paddingVertical: spacing.xxl }]}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : isError ? (
            <View style={[styles.centerBox, { paddingVertical: spacing.xxl }]}>
              <Ionicons
                name="alert-circle-outline"
                size={44}
                color={colors.danger}
                style={{ marginBottom: spacing.xs }}
              />
              <Text
                style={[
                  styles.emptyTitle,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.base,
                  },
                ]}
              >
                {strings.admin.errors.generic}
              </Text>
              <Button
                title={strings.common.retry}
                onPress={() => refetch()}
                variant="secondary"
                style={{ marginTop: spacing.md }}
              />
            </View>
          ) : (
            <View style={[styles.centerBox, { paddingVertical: spacing.xxl }]}>
              <Ionicons
                name="shield-outline"
                size={48}
                color={colors.textMuted}
                style={{ marginBottom: spacing.xs }}
              />
              <Text
                style={[
                  styles.emptyTitle,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.base,
                  },
                ]}
              >
                {strings.admin.claims.emptyTitle}
              </Text>
              <Text
                style={[
                  styles.emptySubtitle,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                    marginTop: spacing.xs,
                  },
                ]}
              >
                {strings.admin.claims.emptySubtitle.replace(
                  '{status}',
                  statusTab
                )}
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          isFetchingNextPage ? (
            <View style={[styles.footerLoader, { paddingVertical: spacing.md }]}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : (
            <View style={{ height: spacing.xl }} />
          )
        }
      />

      {/* Claim Detail Modal */}
      {selectedClaim && (
        <Modal
          visible={Boolean(selectedClaim)}
          transparent
          animationType="slide"
          onRequestClose={() => setSelectedClaim(null)}
        >
          <TouchableWithoutFeedback onPress={() => setSelectedClaim(null)}>
            <View style={styles.modalOverlay}>
              <TouchableWithoutFeedback>
                <View
                  style={[
                    styles.modalContainer,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderTopLeftRadius: radius.lg,
                      borderTopRightRadius: radius.lg,
                      padding: spacing.lg,
                    },
                  ]}
                >
                  <View style={styles.modalHeader}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.modalTitle,
                        {
                          color: colors.text,
                          fontFamily: typography.fontFamily.bold,
                          fontSize: typography.sizes.lg,
                          flex: 1,
                        },
                      ]}
                    >
                      {selectedClaim.place_name}
                    </Text>

                    <TouchableOpacity
                      onPress={() => setSelectedClaim(null)}
                      accessibilityRole="button"
                      accessibilityLabel={strings.common.close}
                      style={{ padding: 4 }}
                    >
                      <Ionicons
                        name="close"
                        size={22}
                        color={colors.textMuted}
                      />
                    </TouchableOpacity>
                  </View>

                  <ScrollView style={{ maxHeight: 380, marginTop: spacing.md }}>
                    {/* Status & Claimant */}
                    <View style={styles.detailRow}>
                      <View style={styles.claimantDetailRow}>
                        <Text
                          style={[
                            styles.detailLabel,
                            {
                              color: colors.textMuted,
                              fontFamily: typography.fontFamily.medium,
                              fontSize: typography.sizes.sm,
                            },
                          ]}
                        >
                          Claimant:{' '}
                        </Text>
                        <Text
                          style={[
                            styles.claimantName,
                            {
                              color: colors.text,
                              fontFamily: typography.fontFamily.bold,
                              fontSize: typography.sizes.sm,
                            },
                          ]}
                        >
                          @{selectedClaim.claimant_username}
                        </Text>
                        {selectedClaim.claimant_is_verified && (
                          <View
                            style={[
                              styles.verifiedTag,
                              {
                                backgroundColor: colors.primaryMuted,
                                borderColor: colors.primary,
                                borderRadius: radius.full,
                                paddingHorizontal: 6,
                                paddingVertical: 1,
                                marginLeft: 6,
                              },
                            ]}
                          >
                            <Text
                              style={{
                                color: colors.primary,
                                fontSize: 10,
                                fontFamily: typography.fontFamily.bold,
                              }}
                            >
                              {strings.admin.claims.verifiedClaimant}
                            </Text>
                          </View>
                        )}
                      </View>

                      <StatusChip status={selectedClaim.status} />
                    </View>

                    {/* View Place Profile Button */}
                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={() => {
                        const pId = selectedClaim.place_id;
                        setSelectedClaim(null);
                        router.push(`/place/${pId}` as Href);
                      }}
                      style={[
                        styles.placeLinkBtn,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          borderColor: colors.border,
                          borderRadius: radius.md,
                          padding: spacing.sm,
                          marginTop: spacing.md,
                        },
                      ]}
                    >
                      <Ionicons
                        name="storefront-outline"
                        size={18}
                        color={colors.primary}
                        style={{ marginRight: spacing.xs }}
                      />
                      <Text
                        style={[
                          styles.placeLinkText,
                          {
                            color: colors.primary,
                            fontFamily: typography.fontFamily.semiBold,
                            fontSize: typography.sizes.sm,
                          },
                        ]}
                      >
                        {strings.admin.claims.viewPlaceButton}
                      </Text>
                    </TouchableOpacity>

                    {/* Note */}
                    <View style={{ marginTop: spacing.md }}>
                      <Text
                        style={[
                          styles.detailLabel,
                          {
                            color: colors.textMuted,
                            fontFamily: typography.fontFamily.medium,
                            fontSize: typography.sizes.xs,
                          },
                        ]}
                      >
                        {strings.admin.claims.claimNoteLabel}
                      </Text>
                      <Text
                        style={[
                          styles.noteText,
                          {
                            color: colors.text,
                            fontFamily: typography.fontFamily.regular,
                            fontSize: typography.sizes.sm,
                            backgroundColor: colors.surfaceSubtle,
                            borderRadius: radius.sm,
                            padding: spacing.sm,
                            marginTop: 4,
                          },
                        ]}
                      >
                        {selectedClaim.note || 'No note provided.'}
                      </Text>
                    </View>

                    {/* Contact Phone & Call */}
                    <View style={{ marginTop: spacing.md }}>
                      <Text
                        style={[
                          styles.detailLabel,
                          {
                            color: colors.textMuted,
                            fontFamily: typography.fontFamily.medium,
                            fontSize: typography.sizes.xs,
                          },
                        ]}
                      >
                        {strings.admin.claims.contactPhoneLabel}
                      </Text>

                      <View
                        style={[
                          styles.phoneRow,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            borderRadius: radius.sm,
                            padding: spacing.sm,
                            marginTop: 4,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.phoneText,
                            {
                              color: selectedClaim.contact_phone
                                ? colors.text
                                : colors.textMuted,
                              fontFamily: typography.fontFamily.semiBold,
                              fontSize: typography.sizes.sm,
                              flex: 1,
                            },
                          ]}
                        >
                          {selectedClaim.contact_phone ||
                            strings.admin.claims.phoneUnavailable}
                        </Text>

                        {selectedClaim.contact_phone && (
                          <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={() =>
                              handleCall(selectedClaim.contact_phone!)
                            }
                            accessibilityRole="button"
                            accessibilityLabel={strings.admin.claims.callButton}
                            style={[
                              styles.callBtn,
                              {
                                backgroundColor: colors.success,
                                borderRadius: radius.full,
                                paddingHorizontal: spacing.sm,
                                paddingVertical: 4,
                              },
                            ]}
                          >
                            <Ionicons
                              name="call"
                              size={12}
                              color="#FFFFFF"
                              style={{ marginRight: 4 }}
                            />
                            <Text
                              style={{
                                color: '#FFFFFF',
                                fontFamily: typography.fontFamily.bold,
                                fontSize: typography.sizes.xs,
                              }}
                            >
                              {strings.admin.claims.callButton}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>

                    {/* Pending Actions */}
                    {selectedClaim.status === 'pending' && (
                      <View style={{ marginTop: spacing.lg }}>
                        {/* Verify Owner Switch */}
                        <View
                          style={[
                            styles.switchRow,
                            {
                              backgroundColor: colors.surfaceSubtle,
                              borderColor: colors.border,
                              borderRadius: radius.md,
                              padding: spacing.sm,
                              marginBottom: spacing.md,
                            },
                          ]}
                        >
                          <View style={{ flex: 1, marginRight: spacing.sm }}>
                            <Text
                              style={[
                                styles.switchTitle,
                                {
                                  color: colors.text,
                                  fontFamily: typography.fontFamily.semiBold,
                                  fontSize: typography.sizes.sm,
                                },
                              ]}
                            >
                              {strings.admin.claims.verifyOwnerSwitch}
                            </Text>
                            <Text
                              style={[
                                styles.switchHint,
                                {
                                  color: colors.textMuted,
                                  fontFamily: typography.fontFamily.regular,
                                  fontSize: typography.sizes.xs,
                                  marginTop: 2,
                                },
                              ]}
                            >
                              {strings.admin.claims.verifyOwnerHint}
                            </Text>
                          </View>

                          <Switch
                            value={verifyOwner}
                            onValueChange={setVerifyOwner}
                            trackColor={{
                              false: colors.border,
                              true: colors.primary,
                            }}
                          />
                        </View>

                        {/* Approve & Reject Buttons */}
                        <Button
                          title={strings.admin.claims.approveButton}
                          onPress={handleApprove}
                          variant="primary"
                          loading={reviewClaimMutation.isPending}
                          disabled={reviewClaimMutation.isPending}
                          leftIcon={
                            <Ionicons
                              name="checkmark-circle-outline"
                              size={18}
                              color="#FFFFFF"
                            />
                          }
                          style={{ marginBottom: spacing.sm }}
                        />

                        <Button
                          title={strings.admin.claims.rejectButton}
                          onPress={() => setShowRejectSheet(true)}
                          variant="outline"
                          disabled={reviewClaimMutation.isPending}
                          leftIcon={
                            <Ionicons
                              name="close-circle-outline"
                              size={18}
                              color={colors.danger}
                            />
                          }
                          textStyle={{ color: colors.danger }}
                          style={{ borderColor: colors.danger }}
                        />
                      </View>
                    )}
                  </ScrollView>
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </Modal>
      )}

      {/* Reject Reason Sheet */}
      <ReasonSheet
        visible={showRejectSheet}
        title={strings.admin.claims.rejectConfirmTitle}
        subtitle={strings.admin.claims.rejectConfirmMessage}
        placeholder={strings.admin.claims.reasonPlaceholder}
        submitLabel={strings.admin.claims.rejectButton}
        isLoading={reviewClaimMutation.isPending}
        onClose={() => setShowRejectSheet(false)}
        onSubmit={handleRejectConfirm}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  segmentedContainer: {
    borderBottomWidth: 1,
  },
  listContent: {
    paddingBottom: 40,
  },
  card: {
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  placeName: {},
  claimantRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  claimantText: {},
  cardNote: {},
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardDate: {},
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {},
  emptySubtitle: {},
  footerLoader: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    borderTopWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {},
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  claimantDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailLabel: {},
  claimantName: {},
  verifiedTag: {
    borderWidth: 1,
  },
  placeLinkBtn: {
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeLinkText: {},
  noteText: {},
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  phoneText: {},
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  switchRow: {
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchTitle: {},
  switchHint: {},
});
