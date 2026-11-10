import React, { memo } from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '@/theme';

export interface PizzaIconProps {
  size?: number;
  filled?: boolean;
  variant?: 'media' | 'light';
}

export const PizzaIcon = memo(function PizzaIcon({
  size = 24,
  filled = false,
  variant = 'media',
}: PizzaIconProps) {
  const { colors } = useTheme();

  const lineColor = filled
    ? colors.yumOutlineLight
    : variant === 'media'
      ? colors.yumOutlineMedia
      : colors.yumOutlineLight;

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      {/* 1. Base cheese triangle */}
      <Path
        d="M7 21 Q32 7 57 21 L32 60 Z"
        fill={filled ? colors.yumCheese : 'none'}
        stroke={lineColor}
        strokeWidth={3}
        strokeLinejoin="round"
      />

      {/* 2. Golden crust arc (rendered on filled) */}
      {filled && (
        <Path
          d="M7 21 Q32 7 57 21"
          fill="none"
          stroke={colors.yumCrust}
          strokeWidth={8}
          strokeLinecap="round"
        />
      )}

      {/* 3. Crust outline divider */}
      <Path
        d="M10 28 Q32 16 54 28"
        fill="none"
        stroke={lineColor}
        strokeWidth={2.5}
        strokeLinecap="round"
      />

      {/* 4. Pepperoni slices */}
      <Circle
        cx={24}
        cy={34}
        r={4.5}
        fill={filled ? colors.yumPepperoni : 'none'}
        stroke={lineColor}
        strokeWidth={2}
      />
      <Circle
        cx={39}
        cy={33}
        r={4.5}
        fill={filled ? colors.yumPepperoni : 'none'}
        stroke={lineColor}
        strokeWidth={2}
      />
      <Circle
        cx={32}
        cy={45}
        r={4}
        fill={filled ? colors.yumPepperoni : 'none'}
        stroke={lineColor}
        strokeWidth={2}
      />

      {/* 5. Fresh basil leaf */}
      <Path
        d="M27 24 q4 -5 8 -1 q-3 5 -8 1z"
        fill={filled ? colors.yumBasil : 'none'}
        stroke={lineColor}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </Svg>
  );
});

