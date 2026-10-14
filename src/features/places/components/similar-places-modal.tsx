import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components';
import { PLACE_TYPE_LABELS, strings } from '@/config';
import { useProfile } from '@/features/auth';
import { useTheme } from '@/theme';
import { FindSimilarPlacesResult } from '@/types/database';

export interface SimilarPlacesModalProps {
  visible: boolean;
  places: FindSimilarPlacesResult[];
  onContinue: () => void;
  onCancel: () => void;
}

export function SimilarPlacesModal({
  visible,
  places,
  onContinue,
  onCancel,
}: SimilarPlacesModalProps) {
  const router = useRouter();
  const { colors, radius, spacing, typography } = useTheme();
  const { data: profile } = useProfile();
  const isOwner = profile?.account_type === 'owner';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onCancel}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.container,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              padding: spacing.lg,
              maxHeight: '80%',
            },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <Ionicons
                name="alert-circle-outline"
                size={22}
                color={colors.primary}
                style={{ marginRight: spacing.xs }}
              />
              <Text
                style={[
                  styles.title,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.bold,
                    fontSize: typography.sizes.lg,
                  },
                ]}
              >
                {strings.addPlace.duplicateModal.title}
              </Text>
            </View>
            <Text
              style={[
                styles.subtitle,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.sm,
                  marginTop: spacing.xs,
                  lineHeight: typography.lineHeights.sm,
                },
              ]}
            >
              {strings.addPlace.duplicateModal.subtitle}
            </Text>
          </View>

          {/* Similar Places List */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingVertical: spacing.sm }}
          >
            {places.map(place => (
              <View
                key={place.id}
                style={[
                  styles.placeCard,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                    padding: spacing.md,
                    marginBottom: spacing.sm,
                  },
                ]}
              >
                <View style={styles.placeInfo}>
                  <Text
                    style={[
                      styles.placeName,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.semiBold,
                        fontSize: typography.sizes.base,
                      },
                    ]}
                  >
                    {place.name}
                  </Text>
                  <Text
                    style={[
                      styles.placeMeta,
                      {
                        color: colors.textMuted,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.xs,
                        marginTop: 2,
                      },
                    ]}
                  >
                    {PLACE_TYPE_LABELS[place.place_type] || place.place_type} •{' '}
                    {strings.addPlace.duplicateModal.distanceAway.replace(
                      '{distance}',
                      Math.round(place.distance_m).toString()
                    )}
                  </Text>
                  {place.address ? (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.placeAddress,
                        {
                          color: colors.textMuted,
                          fontFamily: typography.fontFamily.regular,
                          fontSize: typography.sizes.xs,
                          marginTop: 2,
                        },
                      ]}
                    >
                      {place.address}
                    </Text>
                  ) : null}
                </View>

                {/* Actions */}
                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      onCancel();
                      router.push(`/place/${place.id}`);
                    }}
                    style={[
                      styles.actionBtn,
                      {
                        borderColor: colors.border,
                        borderRadius: radius.full,
                        paddingHorizontal: spacing.md,
                        paddingVertical: spacing.xs,
                        marginRight: spacing.xs,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.actionBtnText,
                        {
                          color: colors.text,
                          fontFamily: typography.fontFamily.medium,
                          fontSize: typography.sizes.xs,
                        },
                      ]}
                    >
                      {strings.addPlace.duplicateModal.viewPlace}
                    </Text>
                  </TouchableOpacity>

                  {isOwner && !place.has_owner && (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => {
                        onCancel();
                        router.push(`/place/${place.id}/claim`);
                      }}
                      style={[
                        styles.actionBtn,
                        {
                          backgroundColor: colors.primary,
                          borderColor: colors.primary,
                          borderRadius: radius.full,
                          paddingHorizontal: spacing.md,
                          paddingVertical: spacing.xs,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.actionBtnText,
                          {
                            color: '#FFFFFF',
                            fontFamily: typography.fontFamily.semiBold,
                            fontSize: typography.sizes.xs,
                          },
                        ]}
                      >
                        {strings.addPlace.duplicateModal.claimPlace}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}
          </ScrollView>

          {/* Bottom Action */}
          <View style={{ marginTop: spacing.md }}>
            <Button
              title={strings.addPlace.duplicateModal.differentPlace}
              onPress={onContinue}
              variant="primary"
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  container: {
    width: '100%',
  },
  header: {
    marginBottom: 8,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {},
  subtitle: {},
  placeCard: {
    borderWidth: 1,
  },
  placeInfo: {
    marginBottom: 8,
  },
  placeName: {},
  placeMeta: {},
  placeAddress: {},
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  actionBtn: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {},
});
