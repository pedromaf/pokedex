import { describe, expect, it } from 'vitest';

import { layoutFor, SIDEBAR_WIDTH } from './layout';

describe('layoutFor', () => {
  it('uses the full width minus padding on phones', () => {
    expect(layoutFor(390)).toEqual({ desktop: false, padding: 16, contentWidth: 358 });
  });

  it('leaves room for the sidebar on desktop', () => {
    expect(layoutFor(1100)).toEqual({ desktop: true, padding: 16, contentWidth: 1100 - SIDEBAR_WIDTH - 32 });
  });

  it('uses the whole width on large screens and caps narrow pages', () => {
    expect(layoutFor(2560).contentWidth).toBe(2560 - SIDEBAR_WIDTH - 32);
    expect(layoutFor(2560, 'narrow').contentWidth).toBe(760);
  });
});
