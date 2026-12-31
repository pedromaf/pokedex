import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GroupHeader } from '@/components/group-header';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { useHover } from '@/components/use-hover';
import { useCatalog } from '@/data/catalog';
import { type CatalogGroup, type CatalogPokedex, saveGameGroups } from '@/domain/catalog';
import { type Count } from '@/domain/dex';
import { gameRegion } from '@/domain/game-regions';
import { GENERATION_NUMERALS } from '@/domain/generations';
import { type HomeDexId, homeDexProgress, mergeSharedGroups, NATIONAL_DEX } from '@/domain/home-dex';
import { type DexRecord } from '@/domain/home-registry';
import { formatPercent } from '@/domain/percent';
import { GameCovers } from '@/features/assets/game-cover';
import { DexRecordToggle, useDexRecord } from '@/features/dex/dex-record';
import { colors, fonts, radius, spacing, useLayout } from '@/theme';

import { useHomeDex } from './use-home-dex';

const CARD_MIN_WIDTH = 320;
const COVER_SIZE = 44;

function openDex(id: HomeDexId, record: DexRecord) {
  router.push({ pathname: '/home-dex/view', params: { id: String(id), record } });
}

export function HomeDexList() {
  const { t } = useTranslation();
  const catalog = useCatalog();
  const groups = useMemo(
    () => (catalog.data ? mergeSharedGroups(saveGameGroups(catalog.data)) : null),
    [catalog.data],
  );
  const [record, setRecord] = useDexRecord('registered');
  const { ready, registryOf, entriesOf, error } = useHomeDex(record);
  const { desktop, contentWidth } = useLayout();

  const progress = useMemo(() => {
    if (!ready || !groups) return null;
    const byDex = new Map<HomeDexId, Count>();
    const ids: HomeDexId[] = [
      NATIONAL_DEX,
      ...groups.flatMap((group) => group.pokedexes.map((dex) => dex.id)),
    ];
    for (const id of ids) byDex.set(id, homeDexProgress(entriesOf(id), registryOf(id) ?? new Map()));
    return byDex;
  }, [ready, groups, entriesOf, registryOf]);

  if (error || catalog.error) return <LoadError />;
  if (!progress || !groups) return <LoadingState />;

  const gap = desktop ? spacing.lg : spacing.md;
  const columns = desktop ? Math.max(1, Math.floor((contentWidth + gap) / (CARD_MIN_WIDTH + gap))) : 1;
  const cardWidth = columns > 1 ? (contentWidth - gap * (columns - 1)) / columns : undefined;
  const generations = [...new Set(groups.map((group) => group.generationId))];
  const national = progress.get(NATIONAL_DEX) ?? { done: 0, total: 0 };

  return (
    <View style={styles.list}>
      <DexRecordToggle value={record} onChange={setRecord} testPrefix="home-dex-list" />
      <NationalCard progress={national} record={record} />
      {generations.map((generation) => {
        const section = groups.filter((group) => group.generationId === generation);
        const regions = [...new Set(section.map(gameRegion))];
        const dexCount = section.reduce((sum, group) => sum + group.pokedexes.length, 0);
        return (
          <View key={generation} style={styles.section} testID={`home-dex-generation-${generation}`}>
            <GroupHeader
              title={t('games.generation', { number: GENERATION_NUMERALS[generation - 1] ?? generation })}
              detail={regions.join(' · ')}
              count={t('homeDex.dexCount', { count: dexCount })}
            />
            <View style={[styles.grid, { gap }]}>
              {section.map((group) => (
                <View key={group.id} style={cardWidth ? { width: cardWidth } : styles.fullWidth}>
                  <GroupCard group={group} progress={progress} record={record} />
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function NationalCard({ progress, record }: { progress: Count; record: DexRecord }) {
  const { t, i18n } = useTranslation();
  const { desktop } = useLayout();
  const { hovered, hoverProps } = useHover();
  const ratio = progress.total > 0 ? Math.min(1, progress.done / progress.total) : 0;

  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => openDex(NATIONAL_DEX, record)}
      {...hoverProps}
      style={({ pressed }) => [
        styles.national,
        desktop && styles.nationalDesktop,
        hovered && styles.hovered,
        pressed && styles.pressed,
      ]}
      testID="home-dex-national">
      <View style={styles.nationalHeader}>
        <View style={styles.flex}>
          <Text style={styles.eyebrow}>
            {t(record === 'stored' ? 'homeDex.stored' : 'homeDex.registered')}
          </Text>
          <Text style={[styles.nationalTitle, desktop && styles.nationalTitleDesktop]}>
            {t('homeDex.national')}
          </Text>
          <Text style={styles.muted}>{t('homeDex.nationalHint')}</Text>
        </View>
        <View style={styles.nationalValues}>
          <Text style={[styles.percent, desktop && styles.percentDesktop]}>
            {formatPercent(progress.done, progress.total, i18n.language)}
          </Text>
          <Text style={styles.count}>
            {progress.done} / {progress.total}
          </Text>
        </View>
        <Chevron hovered={hovered} />
      </View>
      <View style={[styles.track, styles.nationalTrack]}>
        <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
      </View>
    </Pressable>
  );
}

function GroupCard({
  group,
  progress,
  record,
}: {
  group: CatalogGroup;
  progress: ReadonlyMap<HomeDexId, Count>;
  record: DexRecord;
}) {
  return (
    <View style={styles.card} testID={`home-dex-group-${group.slug}`}>
      <View style={styles.groupHeader}>
        <GameCovers games={group.games} size={COVER_SIZE} />
        <View style={styles.flex}>
          <Text style={styles.groupName} numberOfLines={2}>
            {group.name}
          </Text>
          <Text style={styles.muted}>{gameRegion(group)}</Text>
        </View>
      </View>
      <View style={styles.rows}>
        {group.pokedexes.map((dex) => (
          <DexRow
            key={dex.id}
            dex={dex}
            progress={progress.get(dex.id) ?? { done: 0, total: 0 }}
            record={record}
          />
        ))}
      </View>
    </View>
  );
}

function DexRow({ dex, progress, record }: { dex: CatalogPokedex; progress: Count; record: DexRecord }) {
  const { t, i18n } = useTranslation();
  const { hovered, hoverProps } = useHover();
  const ratio = progress.total > 0 ? Math.min(1, progress.done / progress.total) : 0;
  const complete = progress.total > 0 && progress.done === progress.total;

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${dex.name}, ${progress.done}/${progress.total}`}
      onPress={() => openDex(dex.id, record)}
      {...hoverProps}
      style={({ pressed }) => [styles.row, hovered && styles.rowHovered, pressed && styles.pressed]}
      testID={`home-dex-${dex.id}`}>
      <View style={styles.flex}>
        <View style={styles.rowHeader}>
          <Text style={styles.dexName} numberOfLines={1}>
            {dex.name}
          </Text>
          <Text style={[styles.rowCount, complete && styles.countComplete]}>
            {progress.done}/{progress.total} · {formatPercent(progress.done, progress.total, i18n.language)}
          </Text>
        </View>
        {dex.dlcName ? <Text style={styles.muted}>{t('homeDex.dlc', { name: dex.dlcName })}</Text> : null}
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
        </View>
      </View>
      <Chevron hovered={hovered} />
    </Pressable>
  );
}

function Chevron({ hovered }: { hovered: boolean }) {
  return (
    <MaterialCommunityIcons name="chevron-right" size={20} color={hovered ? colors.text : colors.textMuted} />
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  section: {
    gap: spacing.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  fullWidth: {
    width: '100%',
  },
  national: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  nationalDesktop: {
    padding: spacing.xl,
  },
  nationalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  eyebrow: {
    color: colors.textMuted,
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  nationalTitle: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 24,
  },
  nationalTitleDesktop: {
    fontSize: 30,
  },
  nationalValues: {
    alignItems: 'flex-end',
  },
  percent: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 24,
    fontVariant: ['tabular-nums'],
  },
  percentDesktop: {
    fontSize: 32,
  },
  count: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  nationalTrack: {
    height: 8,
  },
  card: {
    flexGrow: 1,
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  hovered: {
    borderColor: colors.textMuted,
  },
  pressed: {
    opacity: 0.7,
  },
  flex: {
    flex: 1,
    gap: 2,
  },
  muted: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  groupName: {
    color: colors.text,
    fontFamily: fonts.displaySemibold,
    fontSize: 16,
  },
  rows: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm + 2,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: colors.surfaceRaised,
  },
  rowHovered: {
    borderColor: colors.border,
    backgroundColor: colors.hover,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  dexName: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 14,
  },
  rowCount: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  countComplete: {
    color: colors.caught,
  },
  track: {
    height: 4,
    marginTop: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.caught,
  },
});
