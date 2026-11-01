import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Href, useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import MapView, { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components';
import { DEFAULT_MAP_DELTA, DIET_TYPE_LABELS, PLACE_TYPE_LABELS, strings } from '@/config';
import { useTheme } from '@/theme';
import {
  useAdminPendingPlaces,
  useAdminPlaceDuplicates,
  useAdminReviewPlace,
} from '../hooks';
import { AdminHeader } from './admin-header';
import { AdminOfflineBanner } from './admin-offline-banner';
import { confirmAdminAction } from './confirm-dialog';
import { ReasonSheet } from './reason-sheet';

export function AdminPlaceReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();

  const [showRejectSheet, setShowRejectSheet] = useState(false);

  const { places, isLoading: isPlacesLoading } = useAdminPendingPlaces();
  const reviewMutation = useAdminReviewPlace();

  const place = useMemo(() => {
    return places.find(p => p.id === id);
  }, [places, id]);

  const {
    data: duplicates,
    isLoading: isDuplicatesLoading,
  } = useAdminPlaceDuplicates(
    place?.name,
    place?.place_lat,
    place?.place_lng
  );

  const handleApprove = () => {
    if (!id || reviewMutation.isPending) return;

    confirmAdminAction({
      title: strings.admin.placeReview.approveConfirmTitle,
      message: strings.admin.placeReview.approveConfirmMessage,
      confirmLabel: strings.admin.placeReview.approveButton,
      onConfirm: async () => {
        try {
          await reviewMutation.mutateAsync({
            p_place_id: id,
            p_decision: 'approve',
          });
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/admin/pending-places' as Href);
          }
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : strings.admin.errors.generic;
          Alert.alert(strings.common.error, msg);
        }
      },
    });
  };

  const handleRejectConfirm = (reason: string) => {
    if (!id || reviewMutation.isPending) return;

    confirmAdminAction({
      title: strings.admin.placeReview.rejectConfirmTitle,
      message: strings.admin.placeReview.rejectConfirmMessage,
      confirmLabel: strings.admin.placeReview.rejectButton,
      isDestructive: true,
      onConfirm: async () => {
        try {
          await reviewMutation.mutateAsync({
            p_place_id: id,
            p_decision: 'reject',
            p_reason: reason,
          });
          setShowRejectSheet(false);
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/admin/pending-places' as Href);
          }
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : strings.admin.errors.generic;
          Alert.alert(strings.common.error, msg);
        }
      },
    });
  };

  if (isPlacesLoading) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <AdminHeader title={strings.admin.placeReview.title} />
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  if (!place) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <AdminHeader title={strings.admin.placeReview.title} />
        <View style={[styles.centerBox, { padding: spacing.xl }]}>
          <Ionicons
            name="alert-circle-outline"
            size={48}
            color={colors.danger}
            style={{ marginBottom: spacing.sm }}
          />
          <Text
            style={[
              styles.errorText,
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
            title={strings.common.close}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/admin/pending-places' as Href))}
            variant="secondary"
            style={{ marginTop: spacing.md }}
          />
        </View>
      </View>
    );
  }

  const roleStr =
    place.submitter_account_type === 'owner'
      ? strings.profile.accountTypes.owner
      : strings.profile.accountTypes.user;

  const byLine = strings.admin.pendingPlaces.bySubmitter
    .replace('{username}', place.submitter_username || 'unknown')
    .replace('{role}', roleStr);

  const lat = place.place_lat ?? 12.9716;
  const lng = place.place_lng ?? 77.5946;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AdminHeader title={place.name} />

      <ScrollView contentContainerStyle={[styles.content, { padding: spacing.md }]}>
        <AdminOfflineBanner />

        {/* Cover Photo */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              overflow: 'hidden',
              marginBottom: spacing.md,
            },
          ]}
        >
          {place.cover_url ? (
            <Image
              source={{ uri: place.cover_url }}
              style={styles.coverImage}
              contentFit="cover"
            />
          ) : (
            <View
              style={[
                styles.coverImage,
                styles.noCoverBox,
                { backgroundColor: colors.surfaceSubtle },
              ]}
            >
              <Ionicons
                name="image-outline"
                size={40}
                color={colors.textMuted}
                style={{ marginBottom: spacing.xs }}
              />
              <Text
                style={[
                  styles.noCoverText,
                  {
                    color: colors.textMuted,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {strings.admin.placeReview.noCover}
              </Text>
            </View>
          )}

          <View style={{ padding: spacing.md }}>
            <Text
              style={[
                styles.titleText,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.xl,
                },
              ]}
            >
              {place.name}
            </Text>

            <Text
              style={[
                styles.bySubmitter,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  marginTop: 2,
                },
              ]}
            >
              {byLine}
            </Text>
          </View>
        </View>

        {/* Place Information Details */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing.md,
              marginBottom: spacing.md,
            },
          ]}
        >
          <Text
            style={[
              styles.sectionTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.base,
                marginBottom: spacing.sm,
              },
            ]}
          >
            {strings.admin.placeReview.placeDetails}
          </Text>

          <View style={styles.detailRow}>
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
              {strings.admin.placeReview.placeType}
            </Text>
            <Text
              style={[
                styles.detailValue,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                },
              ]}
            >
              {PLACE_TYPE_LABELS[place.place_type] || place.place_type}
            </Text>
          </View>

          {place.diet_type && (
            <View style={styles.detailRow}>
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
                {strings.admin.placeReview.dietType}
              </Text>
              <Text
                style={[
                  styles.detailValue,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {DIET_TYPE_LABELS[place.diet_type] || place.diet_type}
              </Text>
            </View>
          )}

          {place.price_tier != null && (
            <View style={styles.detailRow}>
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
                {strings.admin.placeReview.priceTier}
              </Text>
              <Text
                style={[
                  styles.detailValue,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.semiBold,
                    fontSize: typography.sizes.sm,
                  },
                ]}
              >
                {'₹'.repeat(place.price_tier)}
              </Text>
            </View>
          )}

          {place.address && (
            <View style={[styles.detailColumn, { marginTop: spacing.xs }]}>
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
                {strings.admin.placeReview.address}
              </Text>
              <Text
                style={[
                  styles.detailValueBlock,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                    marginTop: 2,
                  },
                ]}
              >
                {place.address}
              </Text>
            </View>
          )}

          {place.description && (
            <View style={[styles.detailColumn, { marginTop: spacing.sm }]}>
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
                {strings.admin.placeReview.description}
              </Text>
              <Text
                style={[
                  styles.detailValueBlock,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.regular,
                    fontSize: typography.sizes.sm,
                    marginTop: 2,
                  },
                ]}
              >
                {place.description}
              </Text>
            </View>
          )}
        </View>

        {/* Non-interactive Map Preview */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              overflow: 'hidden',
              marginBottom: spacing.md,
            },
          ]}
        >
          <View style={{ padding: spacing.md }}>
            <Text
              style={[
                styles.sectionTitle,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.bold,
                  fontSize: typography.sizes.base,
                },
              ]}
            >
              {strings.admin.placeReview.locationOnMap}
            </Text>
          </View>

          <View style={styles.mapContainer} pointerEvents="none">
            <MapView
              style={styles.map}
              scrollEnabled={false}
              zoomEnabled={false}
              pitchEnabled={false}
              rotateEnabled={false}
              initialRegion={{
                latitude: lat,
                longitude: lng,
                latitudeDelta: DEFAULT_MAP_DELTA.latitudeDelta,
                longitudeDelta: DEFAULT_MAP_DELTA.longitudeDelta,
              }}
            >
              <Marker
                coordinate={{
                  latitude: lat,
                  longitude: lng,
                }}
                pinColor={colors.primary}
              />
            </MapView>
          </View>
        </View>

        {/* Duplicates Section */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              padding: spacing.md,
              marginBottom: spacing.lg,
            },
          ]}
        >
          <Text
            style={[
              styles.sectionTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.base,
                marginBottom: spacing.xs,
              },
            ]}
          >
            {strings.admin.placeReview.duplicatesTitle.replace(
              '{count}',
              String(duplicates?.length ?? 0)
            )}
          </Text>

          {isDuplicatesLoading ? (
            <ActivityIndicator
              size="small"
              color={colors.primary}
              style={{ paddingVertical: spacing.md }}
            />
          ) : !duplicates || duplicates.length === 0 ? (
            <Text
              style={[
                styles.noDupsText,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.sm,
                  paddingVertical: spacing.xs,
                },
              ]}
            >
              {strings.admin.placeReview.noDuplicates}
            </Text>
          ) : (
            <View style={{ marginTop: spacing.xs }}>
              {duplicates.map(dup => (
                <TouchableOpacity
                  key={dup.id}
                  activeOpacity={0.7}
                  onPress={() => router.push(`/place/${dup.id}` as Href)}
                  accessibilityRole="button"
                  accessibilityLabel={`View duplicate place ${dup.name}`}
                  style={[
                    styles.dupRow,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.border,
                      borderRadius: radius.sm,
                      padding: spacing.sm,
                      marginBottom: spacing.xs,
                    },
                  ]}
                >
                  <View style={{ flex: 1, marginRight: spacing.sm }}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.dupName,
                        {
                          color: colors.text,
                          fontFamily: typography.fontFamily.semiBold,
                          fontSize: typography.sizes.sm,
                        },
                      ]}
                    >
                      {dup.name}
                    </Text>
                    <Text
                      style={[
                        styles.dupDist,
                        {
                          color: colors.textMuted,
                          fontFamily: typography.fontFamily.regular,
                          fontSize: typography.sizes.xs,
                          marginTop: 2,
                        },
                      ]}
                    >
                      {strings.admin.placeReview.distanceAway.replace(
                        '{distance}',
                        String(Math.round(dup.distance_m))
                      )}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.viewBtn,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        borderRadius: radius.full,
                        paddingHorizontal: spacing.sm,
                        paddingVertical: 4,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.viewBtnText,
                        {
                          color: colors.primary,
                          fontFamily: typography.fontFamily.bold,
                          fontSize: typography.sizes.xs,
                        },
                      ]}
                    >
                      {strings.admin.placeReview.viewDuplicate}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Action Buttons: Approve & Reject */}
        <View style={styles.actionsContainer}>
          <Button
            title={strings.admin.placeReview.approveButton}
            onPress={handleApprove}
            variant="primary"
            loading={reviewMutation.isPending}
            disabled={reviewMutation.isPending}
            leftIcon={
              <Ionicons
                name="checkmark-circle-outline"
                size={20}
                color="#FFFFFF"
              />
            }
            style={{ marginBottom: spacing.sm }}
          />

          <Button
            title={strings.admin.placeReview.rejectButton}
            onPress={() => setShowRejectSheet(true)}
            variant="outline"
            disabled={reviewMutation.isPending}
            leftIcon={
              <Ionicons
                name="close-circle-outline"
                size={20}
                color={colors.danger}
              />
            }
            textStyle={{ color: colors.danger }}
            style={{ borderColor: colors.danger }}
          />
        </View>
      </ScrollView>

      {/* Reject Reason Sheet */}
      <ReasonSheet
        visible={showRejectSheet}
        title={strings.admin.placeReview.rejectConfirmTitle}
        subtitle={strings.admin.placeReview.rejectConfirmMessage}
        placeholder={strings.admin.placeReview.reasonPlaceholder}
        submitLabel={strings.admin.placeReview.rejectButton}
        isLoading={reviewMutation.isPending}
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
  content: {
    paddingBottom: 40,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {},
  card: {
    borderWidth: 1,
  },
  coverImage: {
    width: '100%',
    height: 180,
  },
  noCoverBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  noCoverText: {},
  titleText: {},
  bySubmitter: {},
  sectionTitle: {},
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  detailLabel: {},
  detailValue: {},
  detailColumn: {},
  detailValueBlock: {},
  mapContainer: {
    width: '100%',
    height: 160,
  },
  map: {
    ...StyleSheet.absoluteFill,
  },
  noDupsText: {},
  dupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  dupName: {},
  dupDist: {},
  viewBtn: {
    borderWidth: 1,
  },
  viewBtnText: {},
  actionsContainer: {
    marginTop: 8,
  },
});
