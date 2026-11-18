import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, { Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, StepIndicator, TextField } from '@/components';
import { DEFAULT_MAP_CENTER, DEFAULT_MAP_DELTA, strings } from '@/config';
import { useProfile, useSession } from '@/features/auth';
import { HoursEditor } from '@/features/owner/components/hours-editor';
import { pickImages, takePhoto, uploadPlaceCover } from '@/lib/media';
import { useTheme } from '@/theme';
import {
  DietType,
  FindSimilarPlacesResult,
  PlaceTimings,
  PlaceType,
  PriceTier,
} from '@/types/database';
import { findSimilarPlaces } from '../api';
import { useSubmitPlace } from '../hooks';
import { DietTypeChips, PriceTierChips } from './optional-chips';
import { PlaceTypeChips } from './place-type-chips';
import { SimilarPlacesModal } from './similar-places-modal';

type Step = 1 | 2 | 3 | 4;

const STEP_LABELS = [
  strings.addPlace.steps.location,
  strings.addPlace.steps.details,
  strings.addPlace.steps.hours,
  strings.addPlace.steps.photo,
] as const;

export function AddPlaceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const { data: profile, isLoading: isProfileLoading } = useProfile();
  const { colors, radius, spacing, typography } = useTheme();
  const submitPlaceMutation = useSubmitPlace();

  // Guard: Owner-only access
  useEffect(() => {
    if (!isProfileLoading && profile && profile.account_type !== 'owner') {
      router.replace('/(tabs)' as Href);
    }
  }, [isProfileLoading, profile, router]);

  // Multi-step navigation state
  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [isSuccess, setIsSuccess] = useState(false);

  // Step 1: Location & Address
  const mapRef = useRef<MapView>(null);
  const [coordinates, setCoordinates] = useState(DEFAULT_MAP_CENTER);
  const [address, setAddress] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const addressEditedByUser = useRef(false);

  // Step 2: Place Details
  const [name, setName] = useState('');
  const [placeType, setPlaceType] = useState<PlaceType | null>(null);
  const [priceTier, setPriceTier] = useState<PriceTier | null>(null);
  const [dietType, setDietType] = useState<DietType | null>(null);
  const [description, setDescription] = useState('');
  const [detailsErrors, setDetailsErrors] = useState<{
    name?: string;
    placeType?: string;
  }>({});

  // Step 3: Hours
  const [timings, setTimings] = useState<PlaceTimings | null>(null);
  const [skipHours, setSkipHours] = useState(false);

  // Step 4: Photo
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Duplicate Check Modal State
  const [similarPlaces, setSimilarPlaces] = useState<FindSimilarPlacesResult[]>([]);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);

  // Pre-fill address via reverse geocode
  const performReverseGeocode = useCallback(
    async (lat: number, lng: number) => {
      try {
        const results = await Location.reverseGeocodeAsync({
          latitude: lat,
          longitude: lng,
        });

        if (results && results.length > 0 && !addressEditedByUser.current) {
          const item = results[0];
          const parts = [
            item.name,
            item.street,
            item.district || item.subregion,
            item.city,
          ].filter(Boolean);
          if (parts.length > 0) {
            setAddress(parts.join(', '));
          }
        }
      } catch {
        // Fail silently if reverse geocode is unavailable
      }
    },
    []
  );

  // Trigger initial reverse geocode on mount
  useEffect(() => {
    let isCancelled = false;
    Location.reverseGeocodeAsync({
      latitude: DEFAULT_MAP_CENTER.latitude,
      longitude: DEFAULT_MAP_CENTER.longitude,
    })
      .then(results => {
        if (!isCancelled && results && results.length > 0 && !addressEditedByUser.current) {
          const item = results[0];
          const parts = [
            item.name,
            item.street,
            item.district || item.subregion,
            item.city,
          ].filter(Boolean);
          if (parts.length > 0) {
            setAddress(parts.join(', '));
          }
        }
      })
      .catch(() => {
        // Fail silently
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  // "Use my current location" handler
  const handleUseCurrentLocation = async () => {
    setIsLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setIsLocating(false);
        return;
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const newCoords = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      };

      setCoordinates(newCoords);
      addressEditedByUser.current = false;
      void performReverseGeocode(newCoords.latitude, newCoords.longitude);

      mapRef.current?.animateToRegion({
        ...newCoords,
        ...DEFAULT_MAP_DELTA,
      });
    } catch {
      // Fail silently
    } finally {
      setIsLocating(false);
    }
  };

  const handleRegionChangeComplete = (region: Region) => {
    setCoordinates({
      latitude: region.latitude,
      longitude: region.longitude,
    });
    void performReverseGeocode(region.latitude, region.longitude);
  };

  // Step 1 -> Step 2 validation
  const handleNextToDetails = () => {
    setCurrentStep(2);
  };

  // Step 2 -> Step 3 validation (Details -> Hours)
  const handleNextToHours = () => {
    const trimmedName = name.trim();
    const errors: { name?: string; placeType?: string } = {};

    if (trimmedName.length < 2 || trimmedName.length > 80) {
      errors.name = strings.addPlace.errors.nameRequired;
    }
    if (!placeType) {
      errors.placeType = strings.addPlace.errors.placeTypeRequired;
    }

    setDetailsErrors(errors);

    if (Object.keys(errors).length === 0) {
      setCurrentStep(3);
    }
  };

  // Step 3: Hours change handler
  const handleHoursChange = useCallback((newTimings: PlaceTimings) => {
    setTimings(prev => (JSON.stringify(prev) === JSON.stringify(newTimings) ? prev : newTimings));
    setSkipHours(prev => (prev ? false : prev));
  }, []);

  // Image Picking
  const handlePickLibrary = async () => {
    const uris = await pickImages(1);
    if (uris.length > 0) {
      setPhotoUri(uris[0]);
    }
  };

  const handleTakePhoto = async () => {
    const uri = await takePhoto();
    if (uri) {
      setPhotoUri(uri);
    }
  };

  // Final submission execution
  const executeSubmission = async () => {
    if (!session?.user?.id) {
      setSubmitError(strings.auth.errors.generic);
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      let uploadedCoverUrl: string | null = null;

      // 1. Upload cover photo if selected
      if (photoUri) {
        uploadedCoverUrl = await uploadPlaceCover(photoUri, session.user.id);
      }

      // 2. Submit place via RPC
      await submitPlaceMutation.mutateAsync({
        p_name: name.trim(),
        p_place_type: placeType as PlaceType,
        p_lat: coordinates.latitude,
        p_lng: coordinates.longitude,
        p_address: address.trim() || null,
        p_description: description.trim() || null,
        p_price_tier: priceTier,
        p_diet_type: dietType,
        p_cover_url: uploadedCoverUrl,
        p_timings: skipHours ? null : timings,
      });

      // 3. Mark success
      setIsSuccess(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : strings.addPlace.errors.generic;
      setSubmitError(msg);
      Alert.alert(strings.common.error, msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submission trigger: first checks for duplicate places
  const handleSubmitPress = async () => {
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const matches = await findSimilarPlaces({
        name: name.trim(),
        lat: coordinates.latitude,
        lng: coordinates.longitude,
        radiusM: 150,
      });

      if (matches.length > 0) {
        setIsSubmitting(false);
        setSimilarPlaces(matches);
        setShowDuplicateModal(true);
        return;
      }

      // No matches -> proceed with submission
      await executeSubmission();
    } catch {
      // If duplicate check failed, proceed with direct submission
      await executeSubmission();
    }
  };

  const handleResetForm = () => {
    setCurrentStep(1);
    setIsSuccess(false);
    setName('');
    setPlaceType(null);
    setPriceTier(null);
    setDietType(null);
    setDescription('');
    setTimings(null);
    setSkipHours(false);
    setPhotoUri(null);
    setSubmitError(null);
    setDetailsErrors({});
  };

  // ---------------------------------------------------------------------------
  // Success Screen
  // ---------------------------------------------------------------------------
  if (isSuccess) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, padding: spacing.xl, paddingTop: Math.max(insets.top, spacing.xl) }]}>
        <View style={styles.successCenter}>
          <View
            style={[
              styles.successCircle,
              {
                backgroundColor: colors.primaryMuted,
                borderRadius: radius.full,
              },
            ]}
          >
            <Ionicons name="checkmark-circle" size={54} color={colors.primary} />
          </View>

          <Text
            style={[
              styles.successTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.xxl,
                marginTop: spacing.lg,
              },
            ]}
          >
            {strings.addPlace.success.title}
          </Text>

          <Text
            style={[
              styles.successMessage,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.base,
                lineHeight: typography.lineHeights.base,
                textAlign: 'center',
                marginTop: spacing.sm,
              },
            ]}
          >
            {strings.addPlace.success.message}
          </Text>

          <View style={[styles.successActions, { marginTop: spacing.xxl }]}>
            <Button
              title={strings.addPlace.success.viewMyPlaces}
              onPress={() => router.replace('/my-places' as Href)}
              variant="primary"
              style={{ marginBottom: spacing.md }}
            />
            <Button
              title={strings.addPlace.success.addAnother}
              onPress={handleResetForm}
              variant="outline"
            />
          </View>
        </View>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // Main Multi-Step Form
  // ---------------------------------------------------------------------------
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      {/* Top Header */}
      <View
        style={[
          styles.headerBar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingTop: Math.max(insets.top, 16),
            paddingBottom: spacing.sm,
            paddingHorizontal: spacing.md,
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => {
            if (currentStep > 1) {
              setCurrentStep((currentStep - 1) as Step);
            } else if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)' as Href);
            }
          }}
          accessibilityRole="button"
          accessibilityLabel={strings.common.close}
          style={styles.backButton}
        >
          <Ionicons
            name={currentStep > 1 ? 'arrow-back' : 'close'}
            size={24}
            color={colors.text}
          />
        </TouchableOpacity>

        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={[
            styles.headerTitle,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.bold,
              fontSize: typography.sizes.base,
            },
          ]}
        >
          {strings.addPlace.title}
        </Text>

        <View style={{ width: 24 }} />
      </View>

      {/* Step Indicator */}
      <View style={{ backgroundColor: colors.surface, borderBottomColor: colors.border, borderBottomWidth: 1 }}>
        <StepIndicator steps={STEP_LABELS} currentStep={currentStep} />
      </View>

      {/* STEP 1: LOCATION */}
      {currentStep === 1 && (
        <View style={styles.stepContainer}>
          <View style={styles.mapWrapper}>
            <MapView
              ref={mapRef}
              style={StyleSheet.absoluteFill}
              initialRegion={{
                ...coordinates,
                ...DEFAULT_MAP_DELTA,
              }}
              onRegionChangeComplete={handleRegionChangeComplete}
            />

            {/* Center Pin Overlay */}
            <View pointerEvents="none" style={styles.centerPinWrapper}>
              <Ionicons name="location" size={40} color={colors.primary} />
              <View style={[styles.pinShadow, { backgroundColor: 'rgba(0,0,0,0.25)' }]} />
            </View>

            {/* Floating Current Location Button */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleUseCurrentLocation}
              accessibilityRole="button"
              accessibilityLabel={strings.addPlace.step1.useCurrentLocation}
              style={[
                styles.floatingLocationBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.xs + 2,
                },
              ]}
            >
              {isLocating ? (
                <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: 6 }} />
              ) : (
                <Ionicons name="locate" size={16} color={colors.primary} style={{ marginRight: 6 }} />
              )}
              <Text
                style={[
                  styles.floatingLocationText,
                  {
                    color: colors.text,
                    fontFamily: typography.fontFamily.medium,
                    fontSize: typography.sizes.xs,
                  },
                ]}
              >
                {isLocating
                  ? strings.addPlace.step1.locating
                  : strings.addPlace.step1.useCurrentLocation}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Bottom Card for Address & Next */}
          <View
            style={[
              styles.stepBottomCard,
              {
                backgroundColor: colors.surface,
                borderTopColor: colors.border,
                padding: spacing.md,
              },
            ]}
          >
            <Text
              style={[
                styles.stepTitle,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.base,
                },
              ]}
            >
              {strings.addPlace.step1.title}
            </Text>
            <Text
              style={[
                styles.stepSubtitle,
                {
                  color: colors.textMuted,
                  fontFamily: typography.fontFamily.regular,
                  fontSize: typography.sizes.xs,
                  marginBottom: spacing.sm,
                },
              ]}
            >
              {strings.addPlace.step1.subtitle}
            </Text>

            <TextField
              label={strings.addPlace.step1.addressLabel}
              placeholder={strings.addPlace.step1.addressPlaceholder}
              value={address}
              onChangeText={val => {
                addressEditedByUser.current = true;
                setAddress(val);
              }}
              containerStyle={{ marginBottom: spacing.md }}
            />

            <Button
              title={strings.addPlace.step1.nextButton}
              onPress={handleNextToDetails}
              variant="primary"
            />
          </View>
        </View>
      )}

      {/* STEP 2: PLACE DETAILS */}
      {currentStep === 2 && (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.scrollContent, { padding: spacing.md }]}
        >
          <Text
            style={[
              styles.stepTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.xl,
              },
            ]}
          >
            {strings.addPlace.step2.title}
          </Text>
          <Text
            style={[
              styles.stepSubtitle,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                marginBottom: spacing.lg,
              },
            ]}
          >
            {strings.addPlace.step2.subtitle}
          </Text>

          {/* Place Name */}
          <TextField
            label={strings.addPlace.step2.nameLabel}
            placeholder={strings.addPlace.step2.namePlaceholder}
            value={name}
            maxLength={80}
            onChangeText={val => {
              setName(val);
              if (detailsErrors.name) {
                setDetailsErrors(prev => ({ ...prev, name: undefined }));
              }
            }}
            error={detailsErrors.name}
            helperText={strings.addPlace.step2.nameCharCount.replace(
              '{current}',
              name.length.toString()
            )}
            containerStyle={{ marginBottom: spacing.lg }}
          />

          {/* Place Type Chips */}
          <View style={{ marginBottom: spacing.lg }}>
            <Text
              style={[
                styles.fieldLabel,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                  marginBottom: spacing.xs,
                },
              ]}
            >
              {strings.addPlace.step2.placeTypeLabel}
            </Text>
            <PlaceTypeChips
              selected={placeType}
              onSelect={type => {
                setPlaceType(type);
                if (detailsErrors.placeType) {
                  setDetailsErrors(prev => ({ ...prev, placeType: undefined }));
                }
              }}
              error={detailsErrors.placeType}
            />
          </View>

          {/* Price Range */}
          <View style={{ marginBottom: spacing.lg }}>
            <Text
              style={[
                styles.fieldLabel,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                  marginBottom: spacing.xs,
                },
              ]}
            >
              {strings.addPlace.step2.priceTierLabel}
            </Text>
            <PriceTierChips selected={priceTier} onSelect={setPriceTier} />
          </View>

          {/* Dietary Options */}
          <View style={{ marginBottom: spacing.lg }}>
            <Text
              style={[
                styles.fieldLabel,
                {
                  color: colors.text,
                  fontFamily: typography.fontFamily.semiBold,
                  fontSize: typography.sizes.sm,
                  marginBottom: spacing.xs,
                },
              ]}
            >
              {strings.addPlace.step2.dietTypeLabel}
            </Text>
            <DietTypeChips selected={dietType} onSelect={setDietType} />
          </View>

          {/* Short Description */}
          <TextField
            label={strings.addPlace.step2.descriptionLabel}
            placeholder={strings.addPlace.step2.descriptionPlaceholder}
            value={description}
            maxLength={300}
            multiline
            numberOfLines={3}
            onChangeText={setDescription}
            helperText={strings.addPlace.step2.descriptionCharCount.replace(
              '{current}',
              description.length.toString()
            )}
            containerStyle={{ marginBottom: spacing.xl }}
          />

          {/* Navigation Buttons */}
          <View style={styles.formButtonRow}>
            <Button
              title={strings.addPlace.step2.backButton}
              onPress={() => setCurrentStep(1)}
              variant="outline"
              style={{ flex: 1, marginRight: spacing.sm }}
            />
            <Button
              title={strings.addPlace.step2.nextButton}
              onPress={handleNextToHours}
              variant="primary"
              style={{ flex: 2 }}
            />
          </View>
        </ScrollView>
      )}

      {/* STEP 3: HOURS */}
      {currentStep === 3 && (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scrollContent, { padding: spacing.md }]}
        >
          <Text
            style={[
              styles.stepTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.xl,
              },
            ]}
          >
            {strings.addPlace.stepHours.title}
          </Text>
          <Text
            style={[
              styles.stepSubtitle,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                marginBottom: spacing.md,
              },
            ]}
          >
            {strings.addPlace.stepHours.subtitle}
          </Text>

          <HoursEditor
            initialTimings={timings}
            showSaveButton={false}
            onChange={handleHoursChange}
          />

          <Text
            style={{
              color: colors.textMuted,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.xs,
              marginTop: spacing.sm,
              marginBottom: spacing.lg,
            }}
          >
            {strings.addPlace.stepHours.helperText}
          </Text>

          <View style={styles.formButtonRow}>
            <Button
              title={strings.addPlace.stepHours.backButton}
              onPress={() => setCurrentStep(2)}
              variant="outline"
              style={{ flex: 1, marginRight: spacing.sm }}
            />
            <Button
              title={strings.addPlace.stepHours.nextButton}
              onPress={() => setCurrentStep(4)}
              variant="primary"
              style={{ flex: 2 }}
            />
          </View>

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => {
              setSkipHours(true);
              setTimings(null);
              setCurrentStep(4);
            }}
            accessibilityRole="button"
            accessibilityLabel={strings.addPlace.stepHours.skipButton}
            style={{ marginTop: spacing.md, alignSelf: 'center', padding: spacing.xs }}
          >
            <Text
              style={{
                color: colors.textMuted,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.sm,
                textDecorationLine: 'underline',
              }}
            >
              {strings.addPlace.stepHours.skipButton}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* STEP 4: COVER PHOTO */}
      {currentStep === 4 && (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scrollContent, { padding: spacing.md }]}
        >
          <Text
            style={[
              styles.stepTitle,
              {
                color: colors.text,
                fontFamily: typography.fontFamily.bold,
                fontSize: typography.sizes.xl,
              },
            ]}
          >
            {strings.addPlace.step3.title}
          </Text>
          <Text
            style={[
              styles.stepSubtitle,
              {
                color: colors.textMuted,
                fontFamily: typography.fontFamily.regular,
                fontSize: typography.sizes.sm,
                marginBottom: spacing.lg,
              },
            ]}
          >
            {strings.addPlace.step3.subtitle}
          </Text>

          {/* Photo Preview or Selection Area */}
          {photoUri ? (
            <View style={styles.photoPreviewWrapper}>
              <Image
                source={{ uri: photoUri }}
                style={[styles.previewImage, { borderRadius: radius.md }]}
              />
              <View style={styles.photoActionsRow}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handlePickLibrary}
                  style={[
                    styles.photoActionBtn,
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
                  <Ionicons name="images-outline" size={16} color={colors.text} style={{ marginRight: 4 }} />
                  <Text
                    style={[
                      styles.photoActionText,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.medium,
                        fontSize: typography.sizes.xs,
                      },
                    ]}
                  >
                    {strings.addPlace.step3.changePhoto}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setPhotoUri(null)}
                  style={[
                    styles.photoActionBtn,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.border,
                      borderRadius: radius.full,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.xs + 2,
                    },
                  ]}
                >
                  <Ionicons name="trash-outline" size={16} color={colors.danger} style={{ marginRight: 4 }} />
                  <Text
                    style={[
                      styles.photoActionText,
                      {
                        color: colors.danger,
                        fontFamily: typography.fontFamily.medium,
                        fontSize: typography.sizes.xs,
                      },
                    ]}
                  >
                    {strings.addPlace.step3.removePhoto}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View
              style={[
                styles.photoPlaceholder,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.xl,
                  marginBottom: spacing.xl,
                },
              ]}
            >
              <Ionicons
                name="image-outline"
                size={48}
                color={colors.textMuted}
                style={{ marginBottom: spacing.md }}
              />
              <View style={styles.photoPickerRow}>
                <Button
                  title={strings.addPlace.step3.pickLibrary}
                  onPress={handlePickLibrary}
                  variant="outline"
                  leftIcon={<Ionicons name="images-outline" size={18} color={colors.text} />}
                  style={{ marginRight: spacing.sm, flex: 1 }}
                />
                <Button
                  title={strings.addPlace.step3.takePhoto}
                  onPress={handleTakePhoto}
                  variant="outline"
                  leftIcon={<Ionicons name="camera-outline" size={18} color={colors.text} />}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          )}

          {/* Error Message */}
          {submitError ? (
            <Text
              style={[
                styles.errorBanner,
                {
                  color: colors.danger,
                  fontFamily: typography.fontFamily.medium,
                  fontSize: typography.sizes.sm,
                  marginBottom: spacing.md,
                  textAlign: 'center',
                },
              ]}
            >
              {submitError}
            </Text>
          ) : null}

          {/* Submission Buttons */}
          <View style={styles.formButtonRow}>
            <Button
              title={strings.addPlace.step3.backButton}
              onPress={() => setCurrentStep(3)}
              variant="outline"
              disabled={isSubmitting}
              style={{ flex: 1, marginRight: spacing.sm }}
            />
            <Button
              title={
                isSubmitting
                  ? strings.addPlace.step3.submitting
                  : strings.addPlace.step3.submitButton
              }
              onPress={handleSubmitPress}
              variant="primary"
              loading={isSubmitting}
              disabled={isSubmitting}
              style={{ flex: 2 }}
            />
          </View>
        </ScrollView>
      )}

      {/* Duplicate Places Warning Modal */}
      <SimilarPlacesModal
        visible={showDuplicateModal}
        places={similarPlaces}
        onContinue={() => {
          setShowDuplicateModal(false);
          void executeSubmission();
        }}
        onCancel={() => {
          setShowDuplicateModal(false);
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {},
  stepContainer: {
    flex: 1,
  },
  mapWrapper: {
    flex: 1,
    position: 'relative',
  },
  centerPinWrapper: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -20,
    marginTop: -40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinShadow: {
    width: 12,
    height: 4,
    borderRadius: 6,
    marginTop: -2,
  },
  floatingLocationBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    elevation: 3,
  },
  floatingLocationText: {},
  stepBottomCard: {
    borderTopWidth: 1,
  },
  stepTitle: {},
  stepSubtitle: {},
  fieldLabel: {},
  scrollContent: {
    paddingBottom: 40,
  },
  formButtonRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  photoPreviewWrapper: {
    alignItems: 'center',
    marginBottom: 24,
  },
  previewImage: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
  },
  photoActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  photoActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  photoActionText: {},
  photoPlaceholder: {
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPickerRow: {
    flexDirection: 'row',
    width: '100%',
  },
  errorBanner: {},
  successCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successCircle: {
    width: 88,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {},
  successMessage: {},
  successActions: {
    width: '100%',
    maxWidth: 320,
  },
});
