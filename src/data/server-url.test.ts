import { describe, expect, it } from 'vitest';

import { normalizeServerUrl } from './server-url';

describe('normalizeServerUrl', () => {
  it('accepts an address with or without scheme and port', () => {
    expect(normalizeServerUrl('192.168.0.10:54321')).toBe('http://192.168.0.10:54321');
    expect(normalizeServerUrl(' https://example.com/ ')).toBe('https://example.com');
    expect(normalizeServerUrl('http://pc.local:54321/rest/v1')).toBe('http://pc.local:54321');
  });

  it('refuses empty or broken addresses', () => {
    expect(normalizeServerUrl('   ')).toBeNull();
    expect(normalizeServerUrl('http://')).toBeNull();
  });
});
