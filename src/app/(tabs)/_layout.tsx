import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { appConfig } from '@/config';
import { useUnreadChatCount } from '@/features/chat';
import { resolveTabColor, useTheme } from '@/theme';

export default function TabLayout() {
  const { colors, typography } = useTheme();
  const { tabs } = appConfig;
  const { data: unreadChatCount = 0 } = useUnreadChatCount();

  const chatBadge =
    typeof unreadChatCount === 'number' && unreadChatCount > 0
      ? unreadChatCount > 99
        ? '99+'
        : String(unreadChatCount)
      : undefined;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.tabBarActive,
        tabBarInactiveTintColor: colors.tabBarInactive,
        tabBarStyle: [
          styles.tabBar,
          {
            backgroundColor: colors.tabBarBackground,
            borderTopColor: colors.tabBarBorder,
          },
        ],
        tabBarLabelStyle: [
          styles.tabBarLabel,
          {
            fontFamily: typography.fontFamily.medium,
          },
        ],
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: tabs.map.label,
          tabBarLabel: tabs.map.label,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="map-outline" size={size} color={resolveTabColor(color, colors.tabBarInactive)} />
          ),
        }}
      />
      <Tabs.Screen
        name="craves"
        options={{
          title: tabs.craves.label,
          tabBarLabel: tabs.craves.label,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="play-circle-outline" size={size} color={resolveTabColor(color, colors.tabBarInactive)} />
          ),
        }}
      />
      <Tabs.Screen
        name="favourites"
        options={{
          title: tabs.favourites.label,
          tabBarLabel: tabs.favourites.label,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="heart-outline" size={size} color={resolveTabColor(color, colors.tabBarInactive)} />
          ),
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: tabs.chat.label,
          tabBarLabel: tabs.chat.label,
          tabBarBadge: chatBadge,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="chatbubble-outline" size={size} color={resolveTabColor(color, colors.tabBarInactive)} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: tabs.profile.label,
          tabBarLabel: tabs.profile.label,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={resolveTabColor(color, colors.tabBarInactive)} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    elevation: 0,
    shadowOpacity: 0,
    height: Platform.select({ ios: 88, default: 64 }),
    paddingTop: 8,
    paddingBottom: Platform.select({ ios: 28, default: 10 }),
  },
  tabBarLabel: {
    fontSize: 11,
    letterSpacing: 0.1,
  },
});
