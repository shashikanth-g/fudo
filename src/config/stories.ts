import { Ionicons } from '@expo/vector-icons';
import { StoryLabel } from '@/types/database';

export interface StoryLabelColorTokens {
  bg: string;
  text: string;
  border: string;
}

export interface StoryLabelConfig {
  id: StoryLabel;
  icon: keyof typeof Ionicons.glyphMap;
  colors: {
    light: StoryLabelColorTokens;
    dark: StoryLabelColorTokens;
  };
}

export const STORY_LABEL_CONFIGS: Record<StoryLabel, StoryLabelConfig> = {
  special: {
    id: 'special',
    icon: 'sparkles',
    colors: {
      light: {
        bg: '#FFF4E6',
        text: '#B85D19',
        border: '#FCD9B8',
      },
      dark: {
        bg: '#2E1E12',
        text: '#FFAA64',
        border: '#5C3A20',
      },
    },
  },
  fresh: {
    id: 'fresh',
    icon: 'leaf',
    colors: {
      light: {
        bg: '#EAF7EE',
        text: '#1E7A3E',
        border: '#BDE7C8',
      },
      dark: {
        bg: '#132619',
        text: '#5AD485',
        border: '#214A2E',
      },
    },
  },
  offer: {
    id: 'offer',
    icon: 'pricetag',
    colors: {
      light: {
        bg: '#FDF0ED',
        text: '#C23824',
        border: '#F9D0C7',
      },
      dark: {
        bg: '#2B1714',
        text: '#F0715D',
        border: '#572822',
      },
    },
  },
  notice: {
    id: 'notice',
    icon: 'megaphone',
    colors: {
      light: {
        bg: '#EFF4FC',
        text: '#235BA8',
        border: '#CDE0F7',
      },
      dark: {
        bg: '#142233',
        text: '#6EA8FE',
        border: '#213F66',
      },
    },
  },
};

export const STORY_LABELS: StoryLabel[] = ['special', 'fresh', 'offer', 'notice'];

export function getStoryLabelConfig(label: StoryLabel | string | null | undefined): StoryLabelConfig | null {
  if (!label) return null;
  return STORY_LABEL_CONFIGS[label as StoryLabel] ?? null;
}
