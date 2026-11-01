import React, { memo, useCallback, useRef, useState } from 'react';
import {
  Keyboard,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { strings } from '@/config';
import { useTheme } from '@/theme';
import { SearchSuggestionResult } from '@/types/database';
import { useSearchSuggestions } from '../hooks';
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
} from '../utils';

export interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: (text: string) => void;
  onClear: () => void;
}

export const SearchBar = memo(function SearchBar({
  value,
  onChangeText,
  onSubmit,
  onClear,
}: SearchBarProps) {
  const { colors, radius, spacing, typography } = useTheme();
  const inputRef = useRef<React.ElementRef<typeof TextInput>>(null);

  const [isFocused, setIsFocused] = useState(false);
  const [recentSearchesList, setRecentSearchesList] = useState<string[]>([]);

  // Autocomplete suggestions
  const { suggestions } = useSearchSuggestions(value);

  // Load recent searches on focus
  const loadRecents = useCallback(async () => {
    const list = await getRecentSearches();
    setRecentSearchesList(list);
  }, []);

  const handleFocus = useCallback(() => {
    setIsFocused(true);
    loadRecents();
  }, [loadRecents]);

  const handleBlur = useCallback(() => {
    // Delay blur slightly so item taps register before unmount
    setTimeout(() => {
      setIsFocused(false);
    }, 200);
  }, []);

  const handleClearInput = useCallback(() => {
    onClear();
    inputRef.current?.focus();
  }, [onClear]);

  const handleSelectTerm = useCallback(
    async (term: string) => {
      onChangeText(term);
      await addRecentSearch(term);
      onSubmit(term);
      setIsFocused(false);
      Keyboard.dismiss();
    },
    [onChangeText, onSubmit]
  );

  const handleSubmitEditing = useCallback(async () => {
    const trimmed = value.trim();
    if (trimmed) {
      await addRecentSearch(trimmed);
      onSubmit(trimmed);
    }
    setIsFocused(false);
    Keyboard.dismiss();
  }, [value, onSubmit]);

  const handleClearAllRecents = useCallback(async () => {
    await clearRecentSearches();
    setRecentSearchesList([]);
  }, []);

  const hasSuggestions = isFocused && value.trim().length >= 2 && suggestions.length > 0;
  const showRecents = isFocused && value.trim().length === 0 && recentSearchesList.length > 0;
  const showDropdown = hasSuggestions || showRecents;

  return (
    <View style={styles.container}>
      {/* Search Input Bar */}
      <View
        style={[
          styles.inputContainer,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor: isFocused ? colors.primary : colors.border,
            borderRadius: radius.full,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs + 2,
          },
        ]}
      >
        <Ionicons
          name="search-outline"
          size={18}
          color={isFocused ? colors.primary : colors.textMuted}
          style={{ marginRight: spacing.sm }}
        />

        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={strings.map.searchPlaceholder}
          placeholderTextColor={colors.textMuted}
          returnKeyType="search"
          onSubmitEditing={handleSubmitEditing}
          accessibilityLabel={strings.map.searchPlaceholder}
          style={[
            styles.input,
            {
              color: colors.text,
              fontFamily: typography.fontFamily.regular,
              fontSize: typography.sizes.sm,
            },
          ]}
        />

        {value.length > 0 && (
          <TouchableOpacity
            onPress={handleClearInput}
            accessibilityRole="button"
            accessibilityLabel={strings.map.clearSearch}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{ marginLeft: spacing.xs }}
          >
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Dropdown Overlay: Recent Searches or Autocomplete Suggestions */}
      {showDropdown && (
        <View
          style={[
            styles.dropdown,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.md,
              shadowColor: colors.border,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.15,
              shadowRadius: 8,
              elevation: 6,
            },
          ]}
        >
          {/* Case 1: Recent Searches (input is empty) */}
          {showRecents && (
            <View>
              <View
                style={[
                  styles.dropdownHeader,
                  {
                    borderBottomColor: colors.border,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs + 2,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.dropdownHeaderText,
                    {
                      color: colors.textMuted,
                      fontFamily: typography.fontFamily.medium,
                      fontSize: typography.sizes.xs,
                    },
                  ]}
                >
                  {strings.map.recentSearches}
                </Text>
                <TouchableOpacity
                  onPress={handleClearAllRecents}
                  accessibilityRole="button"
                  accessibilityLabel={strings.map.clearRecentSearches}
                >
                  <Text
                    style={[
                      styles.clearText,
                      {
                        color: colors.primary,
                        fontFamily: typography.fontFamily.semiBold,
                        fontSize: typography.sizes.xs,
                      },
                    ]}
                  >
                    {strings.map.clearRecentSearches}
                  </Text>
                </TouchableOpacity>
              </View>

              {recentSearchesList.map((term, index) => (
                <TouchableOpacity
                  key={`recent-${index}-${term}`}
                  onPress={() => handleSelectTerm(term)}
                  accessibilityRole="button"
                  accessibilityLabel={`Search ${term}`}
                  style={[
                    styles.dropdownItem,
                    {
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.sm,
                    },
                  ]}
                >
                  <Ionicons
                    name="time-outline"
                    size={16}
                    color={colors.textMuted}
                    style={{ marginRight: spacing.sm }}
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.itemLabel,
                      {
                        color: colors.text,
                        fontFamily: typography.fontFamily.regular,
                        fontSize: typography.sizes.sm,
                        flex: 1,
                      },
                    ]}
                  >
                    {term}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Case 2: Autocomplete Suggestions (2+ characters) */}
          {hasSuggestions && (
            <View>
              {suggestions.map((item: SearchSuggestionResult, index: number) => {
                const isDish = item.kind === 'dish';
                return (
                  <TouchableOpacity
                    key={`sugg-${index}-${item.label}`}
                    onPress={() => handleSelectTerm(item.label)}
                    accessibilityRole="button"
                    accessibilityLabel={`${isDish ? 'Dish' : 'Place'} suggestion ${item.label}`}
                    style={[
                      styles.dropdownItem,
                      {
                        paddingHorizontal: spacing.md,
                        paddingVertical: spacing.sm,
                        borderBottomColor: colors.border,
                        borderBottomWidth: index < suggestions.length - 1 ? StyleSheet.hairlineWidth : 0,
                      },
                    ]}
                  >
                    <Ionicons
                      name={isDish ? 'restaurant-outline' : 'storefront-outline'}
                      size={16}
                      color={isDish ? colors.primary : colors.textMuted}
                      style={{ marginRight: spacing.sm }}
                    />
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.itemLabel,
                        {
                          color: colors.text,
                          fontFamily: typography.fontFamily.medium,
                          fontSize: typography.sizes.sm,
                          flex: 1,
                        },
                      ]}
                    >
                      {item.label}
                    </Text>
                    <Text
                      style={[
                        styles.kindTag,
                        {
                          color: colors.textMuted,
                          fontFamily: typography.fontFamily.regular,
                          fontSize: typography.sizes.xs,
                          marginLeft: spacing.xs,
                        },
                      ]}
                    >
                      {isDish ? 'Dish' : 'Place'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    zIndex: 30,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  input: {
    flex: 1,
    paddingVertical: 0,
    height: 36,
  },
  dropdown: {
    position: 'absolute',
    top: 48,
    left: 0,
    right: 0,
    borderWidth: 1,
    zIndex: 50,
    maxHeight: 280,
    overflow: 'hidden',
  },
  dropdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  dropdownHeaderText: {},
  clearText: {},
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemLabel: {},
  kindTag: {},
});
