import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PlaceholderScreen } from '@/components/placeholder-screen';
import { appConfig } from '@/config';
import { checkBackend, HealthStatus } from '@/lib/health';
import { useTheme } from '@/theme';

export function MapPlaceholder() {
  const { map } = appConfig.tabs;
  const { colors, spacing, typography } = useTheme();
  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    let isMounted = true;
    checkBackend().then(res => {
      if (isMounted) {
        setHealth(res);
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <View style={styles.container}>
      <PlaceholderScreen
        title={map.title}
        description={map.description}
        iconName="map-outline"
        badgeText={appConfig.appName}
        subtitle={appConfig.tagline}
      />
      {__DEV__ && health !== null && (
        <View style={[styles.devStatusWrapper, { paddingBottom: spacing.lg }]}>
          <Text
            style={[
              styles.devStatusText,
              {
                color: health.ok ? colors.success : colors.danger,
                fontFamily: typography.fontFamily.medium,
                fontSize: typography.sizes.xs,
              },
            ]}
          >
            {health.ok ? 'Backend: connected' : `Backend: error - ${health.message}`}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  devStatusWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    bottom: 8,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
  },
  devStatusText: {
    letterSpacing: 0.2,
    textAlign: 'center',
  },
});
