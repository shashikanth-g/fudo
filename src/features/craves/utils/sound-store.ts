import { useCallback, useEffect, useState } from 'react';

type SoundListener = (muted: boolean) => void;

let isMutedSession = true; // Muted by default per requirements
const listeners = new Set<SoundListener>();

export const getSoundMuted = (): boolean => isMutedSession;

export const setSoundMuted = (muted: boolean): void => {
  isMutedSession = muted;
  listeners.forEach(fn => fn(muted));
};

export function useSharedSound() {
  const [muted, setMutedState] = useState<boolean>(isMutedSession);

  useEffect(() => {
    const listener: SoundListener = val => setMutedState(val);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const toggleMute = useCallback(() => {
    setSoundMuted(!isMutedSession);
  }, []);

  return {
    isMuted: muted,
    toggleMute,
    setMuted: setSoundMuted,
  };
}

