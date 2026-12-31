import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';

import { assetUri } from '@/data/assets/asset-uri';
import { assetManifest } from '@/data/assets/manifest';

type BallIconProps = {
  slug: string | null | undefined;
  size?: number;
};

export function BallIcon({ slug, size = 20 }: BallIconProps) {
  const [failed, setFailed] = useState<string | null>(null);
  const uri = slug ? assetUri('sprites', assetManifest.balls[slug]) : null;

  if (!uri || failed === uri) return <View style={{ width: size, height: size }} />;

  return (
    <Image
      source={{ uri }}
      style={{ width: size, height: size }}
      contentFit="contain"
      cachePolicy="disk"
      recyclingKey={slug ?? undefined}
      onError={() => setFailed(uri)}
    />
  );
}
