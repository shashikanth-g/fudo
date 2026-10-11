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
  tabs: {
    map: TabConfig;
    reels: TabConfig;
    favourites: TabConfig;
    chat: TabConfig;
    profile: TabConfig;
  };
}

export const appConfig: AppConfig = {
  appName: 'Fudo',
  tagline: 'Find great food near you',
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
    reels: {
      id: 'reels',
      name: 'reels',
      label: 'Reels',
      title: 'Food Reels',
      description: 'Watch short food discovery videos and honest dish recommendations.',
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
      label: 'Chat',
      title: 'Foodie Chat',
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
