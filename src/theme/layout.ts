import { spacing } from './spacing';

export const DESKTOP_MIN_WIDTH = 1024;
export const SIDEBAR_WIDTH = 240;

export const contentMaxWidth: Record<ContentSize, number | null> = {
  wide: null,
  narrow: 760,
};

export type ContentSize = 'wide' | 'narrow';

export type Layout = {
  desktop: boolean;
  padding: number;
  contentWidth: number;
};

export function layoutFor(windowWidth: number, size: ContentSize = 'wide'): Layout {
  const desktop = windowWidth >= DESKTOP_MIN_WIDTH;
  const padding = desktop ? spacing.xxl : spacing.lg;
  const available = (desktop ? windowWidth - SIDEBAR_WIDTH : windowWidth) - padding * 2;
  return { desktop, padding, contentWidth: Math.max(0, Math.min(available, contentMaxWidth[size] ?? available)) };
}
