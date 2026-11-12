export interface TabConfig {
  id: string;
  name: string;
  label: string;
  title: string;
  description: string;
  iconName:
    | 'map-outline'
    | 'play-circle-outline'
    | 'heart-outline'
    | 'chatbubble-outline'
    | 'person-outline';
  activeIconName: 'map' | 'play-circle' | 'heart' | 'chatbubble' | 'person';
}

export interface AppConfig {
  appName: string;
  tagline: string;
  webBaseUrl: string;
  shareLinkPaths: {
    post: string;
    place: string;
    profile: string;
  };
  tabs: {
    map: TabConfig;
    craves: TabConfig;
    favourites: TabConfig;
    chat: TabConfig;
    profile: TabConfig;
  };
}

/**
 * Share web base URL.
 * NOTE: This must be changed when the dedicated share web page exists.
 */
export const webBaseUrl = 'https://anioku.com';

export const shareLinkPaths = {
  post: '/p/{id}',
  place: '/place/{id}',
  profile: '/u/{id}',
} as const;

/**
 * Chat tab and screen name.
 * Centralized food-related name for Table Talk conversations.
 */
export const chatName = 'Table Talk';

export const appConfig: AppConfig = {
  appName: 'Fudo',
  tagline: 'Find great food near you',
  webBaseUrl,
  shareLinkPaths,
  tabs: {
    map: {
      id: 'map',
      name: 'index',
      label: 'Map',
      title: 'Explore Food Places',
      description: 'Discover trending spots, hidden gems, and restaurants nearby.',
      iconName: 'map-outline',
      activeIconName: 'map',
    },
    craves: {
      id: 'craves',
      name: 'craves',
      label: 'Craves',
      title: 'Craves',
      description: 'Scroll short food videos from your area and beyond',
      iconName: 'play-circle-outline',
      activeIconName: 'play-circle',
    },
    favourites: {
      id: 'favourites',
      name: 'favourites',
      label: 'Favourites',
      title: 'Saved Favourites',
      description: 'Your personal collection of must-try restaurants and saved eats.',
      iconName: 'heart-outline',
      activeIconName: 'heart',
    },
    chat: {
      id: 'chat',
      name: 'chat',
      label: chatName,
      title: chatName,
      description: 'Discuss dining spots, swap recommendations, and plan food adventures.',
      iconName: 'chatbubble-outline',
      activeIconName: 'chatbubble',
    },
    profile: {
      id: 'profile',
      name: 'profile',
      label: 'Profile',
      title: 'Foodie Profile',
      description: 'Manage your reviews, taste preferences, and culinary discovery history.',
      iconName: 'person-outline',
      activeIconName: 'person',
    },
  },
};

export default appConfig;
