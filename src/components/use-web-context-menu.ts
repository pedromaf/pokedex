import { type ComponentRef, useEffect, useRef } from 'react';
import { Platform, type View } from 'react-native';

export function useWebContextMenu(onContextMenu: () => void) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const handler = useRef(onContextMenu);

  useEffect(() => {
    handler.current = onContextMenu;
  }, [onContextMenu]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = ref.current as unknown as HTMLElement | null;
    if (!node) return;
    const listener = (event: MouseEvent) => {
      event.preventDefault();
      handler.current();
    };
    node.addEventListener('contextmenu', listener);
    return () => node.removeEventListener('contextmenu', listener);
  }, []);

  return ref;
}
