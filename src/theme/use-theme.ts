import React, { createContext, useContext, useEffect, useState } from 'react';
import { ColorValue, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ColorPalette,
  darkColors,
  lightColors,
  radius,
  RadiusScale,
  spacing,
  SpacingScale,
  typography,
  TypographyScale,
} from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

export const THEME_STORAGE_KEY = '@fudo:theme_preference';

export interface Theme {
  colorScheme: 'light' | 'dark';
  isDark: boolean;
  preference: ThemePreference;
  setPreference: (pref: ThemePreference) => Promise<void>;
  colors: ColorPalette;
  spacing: SpacingScale;
  radius: RadiusScale;
  typography: TypographyScale;
}

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemColorScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    async function loadPreference() {
      try {
        const saved = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (saved === 'light' || saved === 'dark' || saved === 'system') {
          setPreferenceState(saved);
        }
      } catch {
        // Fall back to system preference
      }
    }
    void loadPreference();
  }, []);

  const setPreference = async (newPref: ThemePreference) => {
    setPreferenceState(newPref);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, newPref);
    } catch {
      // Fail silently
    }
  };

  const isDark =
    preference === 'system'
      ? systemColorScheme === 'dark'
      : preference === 'dark';

  const colors = isDark ? darkColors : lightColors;

  const value: Theme = {
    colorScheme: isDark ? 'dark' : 'light',
    isDark,
    preference,
    setPreference,
    colors,
    spacing,
    radius,
    typography,
  };

  return React.createElement(ThemeContext.Provider, { value }, children);
}

export function useTheme(): Theme {
  const context = useContext(ThemeContext);
  const systemColorScheme = useColorScheme();

  if (!context) {
    const isDark = systemColorScheme === 'dark';
    return {
      colorScheme: isDark ? 'dark' : 'light',
      isDark,
      preference: 'system',
      setPreference: async () => {},
      colors: isDark ? darkColors : lightColors,
      spacing,
      radius,
      typography,
    };
  }

  return context;
}

/**
 * Resolves a tab bar icon color to a concrete string, falling back to a theme color
 * if null, undefined, or non-string is received from navigation.
 */
export function resolveTabColor(
  color: ColorValue | null | undefined,
  fallback: string
): string {
  if (typeof color === 'string') {
    return color;
  }
  return fallback;
}
