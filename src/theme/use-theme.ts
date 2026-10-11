import { useColorScheme } from 'react-native';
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

export interface Theme {
  colorScheme: 'light' | 'dark';
  isDark: boolean;
  colors: ColorPalette;
  spacing: SpacingScale;
  radius: RadiusScale;
  typography: TypographyScale;
}

export function useTheme(): Theme {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const colors = isDark ? darkColors : lightColors;

  return {
    colorScheme: isDark ? 'dark' : 'light',
    isDark,
    colors,
    spacing,
    radius,
    typography,
  };
}
