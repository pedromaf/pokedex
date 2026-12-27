import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { assetUri } from '@/data/assets/asset-uri';
import { useAssetManifest } from '@/data/assets/use-asset-manifest';
import { colors } from '@/theme';

const SIZE = 20;

type MegaStoneBadgeProps = {
  slug: string | null | undefined;
  caught: boolean;
};

export function MegaStoneBadge({ slug, caught }: MegaStoneBadgeProps) {
  const { data: manifest } = useAssetManifest();
  const [failed, setFailed] = useState<string | null>(null);
  const uri = slug ? assetUri(manifest, 'sprites', manifest?.megaStones?.[slug]) : null;

  if (!uri || failed === uri) return <View style={styles.placeholder} />;

  return (
    <View style={[styles.circle, caught && styles.caught]}>
      {caught ? (
        <Image
          source={{ uri }}
          style={styles.stone}
          contentFit="contain"
          cachePolicy="disk"
          recyclingKey={slug ?? undefined}
          onError={() => setFailed(uri)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    width: SIZE,
    height: SIZE,
  },
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  caught: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.textMuted,
  },
  stone: {
    width: SIZE - 2,
    height: SIZE - 2,
  },
});
