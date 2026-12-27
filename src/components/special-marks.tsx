import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';

import { assetUri } from '@/data/assets/asset-uri';
import { useAssetManifest } from '@/data/assets/use-asset-manifest';
import { colors } from '@/theme';

type MarkName = 'alpha' | 'gigantamax';

type MarkProps = {
  size?: number;
  muted?: boolean;
};

function MarkImage({ name, size = 14, muted = false }: MarkProps & { name: MarkName }) {
  const { data: manifest } = useAssetManifest();
  const [failed, setFailed] = useState<string | null>(null);
  const uri = assetUri(manifest, 'sprites', manifest?.marks?.[name]);

  if (!uri || failed === uri) return <View style={{ width: size, height: size }} />;

  return (
    <Image
      source={{ uri }}
      style={{ width: size, height: size }}
      tintColor={muted ? colors.textMuted : undefined}
      contentFit="contain"
      cachePolicy="disk"
      recyclingKey={name}
      onError={() => setFailed(uri)}
    />
  );
}

export function AlphaIcon(props: MarkProps) {
  return <MarkImage name="alpha" {...props} />;
}

export function GigantamaxIcon(props: MarkProps) {
  return <MarkImage name="gigantamax" {...props} />;
}
