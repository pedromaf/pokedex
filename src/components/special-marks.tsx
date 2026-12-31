import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';

import { assetUri } from '@/data/assets/asset-uri';
import { useAssetManifest } from '@/data/assets/use-asset-manifest';
import { colors } from '@/theme';

type MoveCategory = 'physical' | 'special' | 'status';

type MarkName = 'alpha' | 'gigantamax' | MoveCategory;

const MOVE_CATEGORY_COLORS: Record<MoveCategory, string> = {
  physical: '#F97316',
  special: '#60A5FA',
  status: '#A1A1AA',
};

type MarkProps = {
  size?: number;
  muted?: boolean;
};

function MarkImage({
  name,
  size = 14,
  muted = false,
  tint,
  label,
}: MarkProps & { name: MarkName; tint?: string; label?: string }) {
  const { data: manifest } = useAssetManifest();
  const [failed, setFailed] = useState<string | null>(null);
  const uri = assetUri(manifest, 'sprites', manifest?.marks?.[name]);

  if (!uri || failed === uri)
    return <View style={{ width: size, height: size }} accessibilityLabel={label} />;

  return (
    <Image
      source={{ uri }}
      style={{ width: size, height: size }}
      tintColor={muted ? colors.textMuted : tint}
      accessibilityLabel={label}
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

export function MoveCategoryIcon({
  category,
  label,
  size = 18,
}: {
  category: MoveCategory;
  label: string;
  size?: number;
}) {
  return <MarkImage name={category} size={size} tint={MOVE_CATEGORY_COLORS[category]} label={label} />;
}
