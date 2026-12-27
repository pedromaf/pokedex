import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PokeballSilhouette } from '@/components/pokeball-silhouette';
import { assetUri } from '@/data/assets/asset-uri';
import { useAssetManifest } from '@/data/assets/use-asset-manifest';

type PokemonSpriteProps = {
  formId: number;
  shiny?: boolean;
  size?: number;
  accessibilityLabel?: string;
};

export function PokemonSprite({ formId, shiny = false, size = 64, accessibilityLabel }: PokemonSpriteProps) {
  const { data: manifest } = useAssetManifest();
  const [failed, setFailed] = useState(false);
  const assets = manifest?.forms[String(formId)];
  const uri = assetUri(manifest, 'sprites', shiny ? assets?.shiny : assets?.sprite);

  if (!uri || failed) {
    return (
      <View style={[styles.placeholder, { width: size, height: size }]} accessibilityLabel={accessibilityLabel}>
        <PokeballSilhouette size={size * 0.55} />
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={{ width: size, height: size }}
      contentFit="contain"
      cachePolicy="disk"
      recyclingKey={`${formId}-${shiny ? 'shiny' : 'normal'}`}
      transition={100}
      accessibilityLabel={accessibilityLabel}
      onError={() => setFailed(true)}
    />
  );
}

const styles = StyleSheet.create({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
