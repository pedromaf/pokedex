import { type ComponentRef, type RefObject, useEffect, useRef } from 'react';
import { Platform, type View } from 'react-native';

export function useWebTitle(title: string, target?: RefObject<ComponentRef<typeof View> | null>) {
  const own = useRef<ComponentRef<typeof View>>(null);
  const ref = target ?? own;

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = ref.current as unknown as HTMLElement | null;
    node?.setAttribute('title', title);
  }, [ref, title]);

  return ref;
}
