import { type ComponentRef, useEffect, useRef } from 'react';
import { Platform, type View } from 'react-native';

export function useWebTitle(title: string) {
  const ref = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = ref.current as unknown as HTMLElement | null;
    node?.setAttribute('title', title);
  }, [title]);

  return ref;
}
