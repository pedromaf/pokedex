import { useWindowDimensions } from 'react-native';

import { type ContentSize, type Layout, layoutFor } from './layout';

export function useLayout(size: ContentSize = 'wide'): Layout {
  const { width } = useWindowDimensions();
  return layoutFor(width, size);
}
