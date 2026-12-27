import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PokeballSilhouette } from '@/components/pokeball-silhouette';
import { assetUri } from '@/data/assets/asset-uri';
import { useAssetManifest } from '@/data/assets/use-asset-manifest';
import { colors, radius } from '@/theme';

type GameCoverProps = {
  slug: string;
  name: string;
  size: number;
};

export function GameCover({ slug, name, size }: GameCoverProps) {
  const { data: manifest } = useAssetManifest();
  const [failed, setFailed] = useState<string | null>(null);
  const uri = assetUri(manifest, 'sprites', manifest?.covers?.[slug]);

  return (
    <View style={[styles.frame, { width: size, height: size }]} accessibilityLabel={name}>
      {uri && failed !== uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size }}
          contentFit="contain"
          cachePolicy="disk"
          recyclingKey={slug}
          transition={120}
          onError={() => setFailed(uri)}
        />
      ) : (
        <PokeballSilhouette size={size * 0.45} />
      )}
    </View>
  );
}

export function GameCovers({ games, size }: { games: { slug: string; name: string }[]; size: number }) {
  return (
    <View style={styles.row}>
      {games.map((game) => (
        <GameCover key={game.slug} slug={game.slug} name={game.name} size={size} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    gap: 4,
  },
});
