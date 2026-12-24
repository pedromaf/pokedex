import { describe, expect, it } from 'vitest';

import { layoutFor, SIDEBAR_WIDTH } from './layout';

describe('layoutFor', () => {
  it('uses the full width minus padding on phones', () => {
    expect(layoutFor(390)).toEqual({ desktop: false, padding: 16, contentWidth: 358 });
  });

  it('leaves room for the sidebar on desktop', () => {
    expect(layoutFor(1100)).toEqual({ desktop: true, padding: 32, contentWidth: 1100 - SIDEBAR_WIDTH - 64 });
  });

  it('caps the content width on large screens', () => {
    expect(layoutFor(2560).contentWidth).toBe(1280);
    expect(layoutFor(2560, 'narrow').contentWidth).toBe(760);
  });
});
