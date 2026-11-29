export interface ColorPalette {
  background: string;
  surface: string;
  surfaceSubtle: string;
  text: string;
  textMuted: string;
  border: string;
  primary: string;
  primaryMuted: string;
  success: string;
  danger: string;
  tabBarBackground: string;
  tabBarBorder: string;
  tabBarActive: string;
  tabBarInactive: string;
  scrim: string;
  scrimSubtle: string;
  mediaText: string;
  mediaTextMuted: string;
  mediaActionBg: string;
  yumCheese: string;
  yumCrust: string;
  yumPepperoni: string;
  yumBasil: string;
  yumOutlineLight: string;
  yumOutlineMedia: string;
  chatBubbleMine: string;
  chatBubbleMineText: string;
  chatBubbleOther: string;
  chatBubbleOtherText: string;
  chatBadge: string;
  chatBadgeText: string;
  pollBarBg: string;
  pollBarFill: string;
  pollBarFillSelected: string;
  pollWinnerBg: string;
  pollWinnerBorder: string;
  pollWinnerBadge: string;
  pollWinnerBadgeText: string;
  storyRingUnseen: string;
  storyRingSeen: string;
  storyScrim: string;
  storyTextOnMedia: string;
  storyTextOnMediaMuted: string;
  restrictionBannerBg: string;
  restrictionBannerBorder: string;
  restrictionBannerText: string;
  warningChipBg: string;
  warningChipBorder: string;
  warningChipText: string;
  dangerChipBg: string;
  dangerChipBorder: string;
  dangerChipText: string;
  chartBar: string;
  chartBarHighlight: string;
  chartBarBg: string;
  trendPositive: string;
  trendNegative: string;
}

export const pizzaPalette = {
  cheese: '#FFC845',
  crust: '#C8873A',
  pepperoni: '#D63B3B',
  basil: '#3FA34D',
  outlineLight: '#9A5F22',
  outlineMedia: '#FFFFFF',
} as const;

export const lightColors: ColorPalette = {
  background: '#FAF7F2',
  surface: '#FFFFFF',
  surfaceSubtle: '#F4EFEA',
  text: '#1F1B16',
  textMuted: '#6B645C',
  border: '#E8E2D9',
  primary: '#F26B1D',
  primaryMuted: '#FDECE2',
  success: '#2E9E5B',
  danger: '#D64545',
  tabBarBackground: '#FFFFFF',
  tabBarBorder: '#E8E2D9',
  tabBarActive: '#F26B1D',
  tabBarInactive: '#6B645C',
  scrim: 'rgba(0, 0, 0, 0.55)',
  scrimSubtle: 'rgba(0, 0, 0, 0.35)',
  mediaText: '#FFFFFF',
  mediaTextMuted: 'rgba(255, 255, 255, 0.78)',
  mediaActionBg: 'rgba(0, 0, 0, 0.42)',
  yumCheese: pizzaPalette.cheese,
  yumCrust: pizzaPalette.crust,
  yumPepperoni: pizzaPalette.pepperoni,
  yumBasil: pizzaPalette.basil,
  yumOutlineLight: pizzaPalette.outlineLight,
  yumOutlineMedia: pizzaPalette.outlineMedia,
  chatBubbleMine: '#F26B1D',
  chatBubbleMineText: '#FFFFFF',
  chatBubbleOther: '#FFFFFF',
  chatBubbleOtherText: '#1F1B16',
  chatBadge: '#D64545',
  chatBadgeText: '#FFFFFF',
  pollBarBg: '#EDE7E1',
  pollBarFill: '#E2D8CE',
  pollBarFillSelected: '#FCE7DB',
  pollWinnerBg: '#FEF9EC',
  pollWinnerBorder: '#F6D878',
  pollWinnerBadge: '#E59800',
  pollWinnerBadgeText: '#FFFFFF',
  storyRingUnseen: '#F26B1D',
  storyRingSeen: '#DCD4CC',
  storyScrim: 'rgba(0, 0, 0, 0.55)',
  storyTextOnMedia: '#FFFFFF',
  storyTextOnMediaMuted: 'rgba(255, 255, 255, 0.78)',
  restrictionBannerBg: '#FFF3E0',
  restrictionBannerBorder: '#FFE0B2',
  restrictionBannerText: '#E65100',
  warningChipBg: '#FFF8E1',
  warningChipBorder: '#FFECB3',
  warningChipText: '#F57F17',
  dangerChipBg: '#FFEBEE',
  dangerChipBorder: '#FFCDD2',
  dangerChipText: '#C62828',
  chartBar: '#DCD4CC',
  chartBarHighlight: '#F26B1D',
  chartBarBg: '#F4EFEA',
  trendPositive: '#2E7D32',
  trendNegative: '#D32F2F',
};

export const darkColors: ColorPalette = {
  background: '#151311',
  surface: '#1F1C18',
  surfaceSubtle: '#26221E',
  text: '#FAF7F2',
  textMuted: '#9B938A',
  border: '#2E2924',
  primary: '#F26B1D',
  primaryMuted: '#3A261C',
  success: '#34B76C',
  danger: '#E25858',
  tabBarBackground: '#1F1C18',
  tabBarBorder: '#2E2924',
  tabBarActive: '#F26B1D',
  tabBarInactive: '#9B938A',
  scrim: 'rgba(0, 0, 0, 0.70)',
  scrimSubtle: 'rgba(0, 0, 0, 0.45)',
  mediaText: '#FFFFFF',
  mediaTextMuted: 'rgba(255, 255, 255, 0.78)',
  mediaActionBg: 'rgba(0, 0, 0, 0.55)',
  yumCheese: pizzaPalette.cheese,
  yumCrust: pizzaPalette.crust,
  yumPepperoni: pizzaPalette.pepperoni,
  yumBasil: pizzaPalette.basil,
  yumOutlineLight: pizzaPalette.outlineLight,
  yumOutlineMedia: pizzaPalette.outlineMedia,
  chatBubbleMine: '#F26B1D',
  chatBubbleMineText: '#FFFFFF',
  chatBubbleOther: '#26221E',
  chatBubbleOtherText: '#FAF7F2',
  chatBadge: '#E25858',
  chatBadgeText: '#FFFFFF',
  pollBarBg: '#26221E',
  pollBarFill: '#36302A',
  pollBarFillSelected: '#422817',
  pollWinnerBg: '#2B2314',
  pollWinnerBorder: '#6E551B',
  pollWinnerBadge: '#E59800',
  pollWinnerBadgeText: '#FFFFFF',
  storyRingUnseen: '#F26B1D',
  storyRingSeen: '#443D36',
  storyScrim: 'rgba(0, 0, 0, 0.65)',
  storyTextOnMedia: '#FFFFFF',
  storyTextOnMediaMuted: 'rgba(255, 255, 255, 0.78)',
  restrictionBannerBg: '#3E2412',
  restrictionBannerBorder: '#5D3318',
  restrictionBannerText: '#FFB74D',
  warningChipBg: '#362E14',
  warningChipBorder: '#55461B',
  warningChipText: '#FFE082',
  dangerChipBg: '#371A1A',
  dangerChipBorder: '#582424',
  dangerChipText: '#EF9A9A',
  chartBar: '#3D3630',
  chartBarHighlight: '#F26B1D',
  chartBarBg: '#26221E',
  trendPositive: '#4CAF50',
  trendNegative: '#EF5350',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export type SpacingScale = typeof spacing;

export const radius = {
  sm: 8,
  md: 12,
  lg: 20,
  full: 9999,
} as const;

export type RadiusScale = typeof radius;

export const typography = {
  fontFamily: {
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semiBold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
  },
  sizes: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 22,
    xxl: 28,
  },
  lineHeights: {
    xs: 16,
    sm: 20,
    base: 24,
    lg: 26,
    xl: 30,
    xxl: 36,
  },
} as const;

export type TypographyScale = typeof typography;
