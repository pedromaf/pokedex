import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { ProgressBar } from '@/components/progress-bar';
import { useHover } from '@/components/use-hover';
import { useCatalog } from '@/data/catalog';
import { type CatalogGroup, type CatalogPokedex } from '@/domain/catalog';
import { type Count } from '@/domain/dex';
import { GENERATION_NUMERALS } from '@/domain/generations';
import { type HomeDexId, homeDexProgress, NATIONAL_DEX } from '@/domain/home-dex';
import { formatPercent } from '@/domain/percent';
import { colors, radius, spacing, useLayout } from '@/theme';

import { useHomeDex } from './use-home-dex';

const CARD_MIN_WIDTH = 300;

function openDex(id: HomeDexId) {
  router.push({ pathname: '/home-dex/view', params: { id: String(id) } });
}

export function HomeDexList() {
  const { t } = useTranslation();
  const catalog = useCatalog();
  const { ready, registryOf, entriesOf, error } = useHomeDex();
  const { desktop, contentWidth } = useLayout();

  const progress = useMemo(() => {
    if (!ready || !catalog.data) return null;
    const byDex = new Map<HomeDexId, Count>();
    const ids: HomeDexId[] = [
      NATIONAL_DEX,
      ...catalog.data.flatMap((group) => group.pokedexes.map((dex) => dex.id)),
    ];
    for (const id of ids) byDex.set(id, homeDexProgress(entriesOf(id), registryOf(id) ?? new Map()));
    return byDex;
  }, [ready, catalog.data, entriesOf, registryOf]);

  if (error || catalog.error) return <LoadError />;
  if (!progress || !catalog.data) return <LoadingState />;

  const gap = desktop ? spacing.lg : spacing.md;
  const columns = desktop ? Math.max(1, Math.floor((contentWidth + gap) / (CARD_MIN_WIDTH + gap))) : 1;
  const cardWidth = columns > 1 ? (contentWidth - gap * (columns - 1)) / columns : undefined;
  const generations = [...new Set(catalog.data.map((group) => group.generationId))];
  const national = progress.get(NATIONAL_DEX) ?? { done: 0, total: 0 };

  return (
    <ScrollView contentContainerStyle={styles.list}>
      <NationalCard progress={national} />
      {generations.map((generation) => (
        <View key={generation} style={styles.section} testID={`home-dex-generation-${generation}`}>
          <Text style={styles.sectionTitle} accessibilityRole="header">
            {t('games.generation', { number: GENERATION_NUMERALS[generation - 1] ?? generation })}
          </Text>
          <View style={[styles.grid, { gap }]}>
            {catalog.data
              .filter((group) => group.generationId === generation)
              .map((group) => (
                <View key={group.id} style={cardWidth ? { width: cardWidth } : styles.fullWidth}>
                  <GroupCard group={group} progress={progress} />
                </View>
              ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

function NationalCard({ progress }: { progress: Count }) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();

  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => openDex(NATIONAL_DEX)}
      {...hoverProps}
      style={({ pressed }) => [
        styles.card,
        styles.national,
        hovered && styles.hovered,
        pressed && styles.pressed,
      ]}
      testID="home-dex-national">
      <View style={styles.nationalHeader}>
        <View style={styles.flex}>
          <Text style={styles.nationalTitle}>{t('homeDex.national')}</Text>
          <Text style={styles.muted}>{t('homeDex.nationalHint')}</Text>
        </View>
        <Text style={[styles.chevron, hovered && styles.chevronHovered]}>›</Text>
      </View>
      <ProgressBar label={t('homeDex.registered')} done={progress.done} total={progress.total} />
    </Pressable>
  );
}

function GroupCard({ group, progress }: { group: CatalogGroup; progress: ReadonlyMap<HomeDexId, Count> }) {
  return (
    <View style={styles.card} testID={`home-dex-group-${group.slug}`}>
      <Text style={styles.groupName}>{group.name}</Text>
      {group.pokedexes.map((dex) => (
        <DexRow key={dex.id} dex={dex} progress={progress.get(dex.id) ?? { done: 0, total: 0 }} />
      ))}
    </View>
  );
}

function DexRow({ dex, progress }: { dex: CatalogPokedex; progress: Count }) {
  const { t, i18n } = useTranslation();
  const { hovered, hoverProps } = useHover();
  const ratio = progress.total > 0 ? progress.done / progress.total : 0;
  const complete = progress.total > 0 && progress.done === progress.total;

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${dex.name}, ${progress.done}/${progress.total}`}
      onPress={() => openDex(dex.id)}
      {...hoverProps}
      style={({ pressed }) => [styles.row, hovered && styles.rowHovered, pressed && styles.pressed]}
      testID={`home-dex-${dex.id}`}>
      <View style={styles.flex}>
        <View style={styles.rowHeader}>
          <Text style={styles.dexName} numberOfLines={1}>
            {dex.name}
          </Text>
          <Text style={[styles.count, complete && styles.countComplete]}>
            {progress.done}/{progress.total} · {formatPercent(progress.done, progress.total, i18n.language)}
          </Text>
        </View>
        {dex.dlcName ? <Text style={styles.muted}>{t('homeDex.dlc', { name: dex.dlcName })}</Text> : null}
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
        </View>
      </View>
      <Text style={[styles.chevron, hovered && styles.chevronHovered]}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  fullWidth: {
    width: '100%',
  },
  card: {
    flexGrow: 1,
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  national: {
    gap: spacing.md,
  },
  hovered: {
    borderColor: colors.textMuted,
  },
  pressed: {
    opacity: 0.7,
  },
  nationalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  nationalTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  flex: {
    flex: 1,
    gap: 2,
  },
  muted: {
    color: colors.textMuted,
    fontSize: 13,
  },
  groupName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    backgroundColor: colors.surfaceRaised,
  },
  rowHovered: {
    borderColor: colors.textMuted,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  dexName: {
    flex: 1,
    color: colors.text,
    fontWeight: '600',
  },
  count: {
    color: colors.textMuted,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  countComplete: {
    color: colors.caught,
  },
  track: {
    height: 4,
    marginTop: spacing.xs,
    borderRadius: 2,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.caught,
  },
  chevron: {
    color: colors.textMuted,
    fontSize: 22,
  },
  chevronHovered: {
    color: colors.text,
  },
});
