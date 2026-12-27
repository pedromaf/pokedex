import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PokeballSilhouette } from '@/components/pokeball-silhouette';
import { assetUri } from '@/data/assets/asset-uri';
import { useAssetManifest } from '@/data/assets/use-asset-manifest';
import { colors, radius as radii } from '@/theme';

const BACKDROP_BLUR = 56;

type GameCoverProps = {
  slug: string;
  name: string;
  size: number;
  radius?: number;
};

export function GameCover({ slug, name, size, radius = radii.sm }: GameCoverProps) {
  const { data: manifest } = useAssetManifest();
  const [failed, setFailed] = useState<string | null>(null);
  const uri = assetUri(manifest, 'sprites', manifest?.covers?.[slug]);
  const shown = uri && failed !== uri ? uri : null;

  return (
    <View
      style={[styles.frame, { width: size, height: size, borderRadius: radius }]}
      accessibilityLabel={name}>
      {shown ? (
        <Image
          source={{ uri: shown }}
          style={{ width: size, height: size }}
          contentFit="contain"
          cachePolicy="disk"
          recyclingKey={shown}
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

export function CoverBackdrop({ slug, opacity }: { slug: string; opacity: number }) {
  const { data: manifest } = useAssetManifest();
  const uri = assetUri(manifest, 'sprites', manifest?.covers?.[slug]);
  if (!uri) return null;

  return (
    <Image
      source={{ uri }}
      style={[StyleSheet.absoluteFill, { opacity }]}
      contentFit="cover"
      cachePolicy="disk"
      blurRadius={BACKDROP_BLUR}
      recyclingKey={`${uri}-glow`}
      pointerEvents="none"
    />
  );
}
