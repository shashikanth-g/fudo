export const REACTION_CONFIG = {
  name: 'Yum',
  countWordSingular: 'yum',
  countWordPlural: 'yums',
  burstLabel: 'Yum!',
  palette: {
    cheese: '#FFC845',
    crust: '#C8873A',
    pepperoni: '#D63B3B',
    basil: '#3FA34D',
    outlineLight: '#9A5F22',
    outlineMedia: '#FFFFFF',
  },
} as const;

export type ReactionConfig = typeof REACTION_CONFIG;

