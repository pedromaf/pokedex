import { describe, expect, it } from 'vitest';

import { type AssetManifest, filesToDownload, splitManifestFileKey, versionQuery } from './manifest';

function manifest(files: Record<string, string>): AssetManifest {
  return { generatedAt: '', sources: { sprites: '', cries: '' }, forms: {}, files };
}

describe('filesToDownload', () => {
  it('downloads everything when there is no local pack', () => {
    expect(filesToDownload(manifest({ 'sprites/normal/1.webp': 'a', 'cries/latest/1.m4a': 'b' }), null)).toEqual([
      'sprites/normal/1.webp',
      'cries/latest/1.m4a',
    ]);
  });

  it('downloads only new or changed files', () => {
    const local = manifest({ 'sprites/normal/1.webp': 'a', 'sprites/normal/2.webp': 'old' });
    const remote = manifest({ 'sprites/normal/1.webp': 'a', 'sprites/normal/2.webp': 'new', 'sprites/normal/3.webp': 'c' });
    expect(filesToDownload(remote, local)).toEqual(['sprites/normal/2.webp', 'sprites/normal/3.webp']);
  });
});

describe('splitManifestFileKey', () => {
  it('splits bucket and path', () => {
    expect(splitManifestFileKey('cries/legacy/25.m4a')).toEqual({ bucket: 'cries', path: 'legacy/25.m4a' });
  });

  it('rejects unknown buckets', () => {
    expect(() => splitManifestFileKey('other/x')).toThrow();
  });
});

describe('versionQuery', () => {
  it('appends the file hash so a changed asset gets a new URL', () => {
    const files = manifest({ 'sprites/covers/firered-switch.webp': '0123456789abcdef0123' });
    expect(versionQuery(files, 'sprites', 'covers/firered-switch.webp')).toBe('?v=0123456789abcdef');
  });

  it('adds nothing when the file or the manifest is unknown', () => {
    expect(versionQuery(manifest({}), 'sprites', 'covers/red.webp')).toBe('');
    expect(versionQuery(undefined, 'cries', 'latest/1.ogg')).toBe('');
  });
});
