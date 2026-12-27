import { type AudioPlayer, createAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef } from 'react';

import { assetUri } from '@/data/assets/asset-uri';
import { useAssetManifest } from '@/data/assets/use-asset-manifest';
import { usePreferences } from '@/data/preferences';

export function useCry(formId: number) {
  const { data: manifest } = useAssetManifest();
  const { cryStyle } = usePreferences();
  const assets = manifest?.forms[String(formId)];
  const path = cryStyle === 'legacy' ? (assets?.cryLegacy ?? assets?.cry) : assets?.cry;
  const uri = assetUri(manifest, 'cries', path);
  const player = useRef<{ uri: string; instance: AudioPlayer } | null>(null);

  useEffect(
    () => () => {
      player.current?.instance.remove();
      player.current = null;
    },
    [],
  );

  const play = useCallback(() => {
    if (!uri) return;
    if (player.current?.uri !== uri) {
      player.current?.instance.remove();
      player.current = { uri, instance: createAudioPlayer({ uri }) };
    }
    player.current.instance.seekTo(0);
    player.current.instance.play();
  }, [uri]);

  return { play, available: uri !== null };
}
