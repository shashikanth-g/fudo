import React, { useEffect, useState } from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';
import { strings } from '@/config';

interface CountdownTextProps {
  closesAt: string;
  status: 'open' | 'closed';
  style?: StyleProp<TextStyle>;
}

export function formatTimeRemaining(closesAt: string, now: number): {
  isClosed: boolean;
  label: string;
} {
  const diff = new Date(closesAt).getTime() - now;

  if (diff <= 0) {
    return { isClosed: true, label: strings.chat.pollEnded };
  }

  // Under 5 minutes: "Closing soon"
  if (diff < 5 * 60 * 1000) {
    return { isClosed: false, label: strings.chat.closingSoon };
  }

  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  let timeString = '';
  if (hours > 0) {
    timeString = `${hours} h ${minutes} m`;
  } else {
    timeString = `${Math.max(1, minutes)} m`;
  }

  return {
    isClosed: false,
    label: strings.chat.closesInTime.replace('{time}', timeString),
  };
}

export const CountdownText = React.memo(function CountdownText({
  closesAt,
  status,
  style,
}: CountdownTextProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (status === 'closed') return;

    // Update every 30 seconds
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 30000);

    return () => clearInterval(interval);
  }, [status, closesAt]);

  if (status === 'closed') {
    return <Text style={style}>{strings.chat.pollEnded}</Text>;
  }

  const { label } = formatTimeRemaining(closesAt, now);
  return <Text style={style}>{label}</Text>;
});
