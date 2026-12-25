import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';

import { assetUri } from '@/data/assets/asset-uri';
import { useAssetManifest } from '@/data/assets/use-asset-manifest';

type MarkName = 'alpha' | 'gigantamax';

type MarkProps = {
  size?: number;
  dimmed?: boolean;
};

function MarkImage({ name, size = 14, dimmed = false }: MarkProps & { name: MarkName }) {
  const { data: manifest } = useAssetManifest();
  const [failed, setFailed] = useState<string | null>(null);
  const uri = assetUri('sprites', manifest?.marks?.[name]);

  if (!uri || failed === uri) return <View style={{ width: size, height: size }} />;

  return (
    <Image
      source={{ uri }}
      style={{ width: size, height: size, opacity: dimmed ? 0.35 : 1 }}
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
