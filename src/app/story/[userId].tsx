import React, { memo, useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StoryViewer } from '@/features/stories';

export default memo(function StoryViewerRoute() {
  const params = useLocalSearchParams<{ userId: string }>();
  const userId = params.userId;

  const [isFocused, setIsFocused] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => {
        setIsFocused(false);
      };
    }, [])
  );

  if (!userId) {
    return null;
  }

  return (
    <View style={styles.container}>
      <StoryViewer userId={userId} isScreenFocused={isFocused} />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
});
