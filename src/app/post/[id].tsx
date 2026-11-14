import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { PostScreenContent } from '@/features/posts/components/post-screen-content';

export default function PostRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PostScreenContent id={id ?? ''} />;
}

