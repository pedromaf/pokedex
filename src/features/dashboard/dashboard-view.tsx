import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type Href, router } from 'expo-router';
import { Children, createContext, type PropsWithChildren, type ReactNode, use } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { GroupHeader } from '@/components/group-header';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { ProgressBar } from '@/components/progress-bar';
import { ShinyIcon } from '@/components/shiny-icon';
import { useHover } from '@/components/use-hover';
import { useCatalog } from '@/data/catalog';
import { type Save, useSaves } from '@/data/saves';
import { isAccountStorage, useOwnedPokemon, useStorages } from '@/data/storage';
import { type CatalogGroup, findGroupByGame } from '@/domain/catalog';
import { gameRegion } from '@/domain/game-regions';
import { type LivingDexMode, type LivingDexProgress } from '@/domain/living-dex';
import { formatPercent } from '@/domain/percent';
import { sortSavesByRecent } from '@/domain/save-order';
import { storageUsage } from '@/domain/storage-usage';
import { GameCover } from '@/features/assets/game-cover';
import { storageHref } from '@/features/boxes/storage-nav';
import { useSaveSummary } from '@/features/dex/use-save-summary';
import { useLivingDexProgress } from '@/features/living-dex/use-living-dex-progress';
import { colors, fonts, radius, spacing, useLayout } from '@/theme';

const CARD_MIN_WIDTH = 300;
const LEADING_SIZE = 44;
const CardWidth = createContext<number | undefined>(undefined);

export function DashboardView() {
  const { t } = useTranslation();
  const living = useLivingDexProgress();
  const storages = useStorages();
  const pokemon = useOwnedPokemon();
  const saves = useSaves();
  const catalog = useCatalog();

  if (living.error || storages.error || pokemon.error || saves.error || catalog.error) {
    return <LoadError />;
  }
  if (!living.progress || !storages.data || !pokemon.data || !saves.data || !catalog.data) {
    return <LoadingState />;
  }

  const catalogGroups = catalog.data;
  const livingProgress = living.progress;

  return (
    <View style={styles.content}>
      <Group title={t('dashboard.livingDex')}>
        {(['normal', 'shiny'] as const).map((mode) => (
          <LivingCard key={mode} mode={mode} progress={livingProgress[mode]} />
        ))}
      </Group>
      <Group title={t('dashboard.storage')}>
        {storages.data.filter(isAccountStorage).map((storage) => {
          const usage = storageUsage(storage, pokemon.data);
          return (
            <Card
              key={storage.id}
              title={t(`boxes.${storage.kind}`)}
              leading={
                <IconTile>
                  <MaterialCommunityIcons
                    name={storage.kind === 'home' ? 'home-variant-outline' : 'bank-outline'}
                    size={22}
                    color={colors.text}
                  />
                </IconTile>
              }
              href={storageHref(storage.kind)}
              testID={`dashboard-storage-${storage.kind}`}>
              <Headline
                label={t('dashboard.occupied')}
                done={usage.occupied}
                total={usage.capacity}
                color={colors.text}
              />
              <Text style={styles.meta}>
                {t('dashboard.boxesUsed', { used: usage.boxesUsed, total: usage.boxes })}
              </Text>
            </Card>
          );
        })}
      </Group>
      <Group
        title={t('dashboard.saves')}
        count={saves.data.length > 0 ? t('games.savesCount', { count: saves.data.length }) : undefined}>
        {saves.data.length === 0 ? (
          <View style={[styles.card, styles.emptyCard]}>
            <Text style={styles.meta}>{t('dashboard.noSaves')}</Text>
            <Button
              label={t('dashboard.goToGames')}
              variant="secondary"
              onPress={() => router.push('/games')}
              testID="dashboard-new-save"
            />
          </View>
        ) : (
          sortSavesByRecent(saves.data).map((save) => (
            <SaveCard key={save.id} save={save} group={findGroupByGame(catalogGroups, save.gameId)} />
          ))
        )}
      </Group>
    </View>
  );
}

function Group({ title, count, children }: PropsWithChildren<{ title: string; count?: string }>) {
  const { desktop, contentWidth } = useLayout();
  const gap = desktop ? spacing.lg : spacing.md;
  const fit = Math.max(1, Math.floor((contentWidth + gap) / (CARD_MIN_WIDTH + gap)));
  const columns = Math.min(fit, Children.count(children));
  const width = columns > 1 ? (contentWidth - gap * (columns - 1)) / columns : undefined;

  return (
    <View style={styles.group}>
      <GroupHeader title={title} count={count} />
      <CardWidth value={width}>
        <View style={[styles.cards, { gap }]}>{children}</View>
      </CardWidth>
    </View>
  );
}

function IconTile({ tint, children }: PropsWithChildren<{ tint?: string }>) {
  return <View style={[styles.tile, tint ? { backgroundColor: tint } : null]}>{children}</View>;
}

type CardProps = PropsWithChildren<{
  title: string;
  leading?: ReactNode;
  subtitle?: string;
  accent?: string;
  href: Href;
  testID: string;
}>;

function Card({ title, leading, subtitle, accent, href, testID, children }: CardProps) {
  const { hovered, hoverProps } = useHover();
  const width = use(CardWidth);

  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.navigate(href, { withAnchor: true })}
      testID={testID}
      {...hoverProps}
      style={({ pressed }) => [
        styles.card,
        width !== undefined && { flexBasis: width, flexGrow: 0 },
        hovered && styles.cardHovered,
        pressed && styles.pressed,
      ]}>
      <View style={styles.cardHeader}>
        {leading}
        <View style={styles.titles}>
          <Text style={[styles.cardTitle, accent ? { color: accent } : null]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.meta} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <MaterialCommunityIcons
          name="chevron-right"
          size={20}
          color={hovered ? colors.text : colors.textMuted}
        />
      </View>
      {children}
    </Pressable>
  );
}

type HeadlineProps = { label: string; done: number; total: number; color: string };

function Headline({ label, done, total, color }: HeadlineProps) {
  const { i18n } = useTranslation();
  const ratio = total === 0 ? 0 : Math.min(1, done / total);

  return (
    <View style={styles.headline}>
      <Text style={styles.headlineLabel}>{label}</Text>
      <View style={styles.headlineValues}>
        <Text style={styles.percent}>{formatPercent(done, total, i18n.language)}</Text>
        <Text style={styles.count}>
          {done} / {total}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

function LivingCard({ mode, progress }: { mode: LivingDexMode; progress: LivingDexProgress }) {
  const { t } = useTranslation();
  const shiny = mode === 'shiny';

  return (
    <Card
      title={t(`dashboard.${mode}`)}
      leading={
        <IconTile>
          {shiny ? (
            <ShinyIcon size={22} />
          ) : (
            <MaterialCommunityIcons name="pokeball" size={22} color={colors.accent} />
          )}
        </IconTile>
      }
      accent={shiny ? colors.shiny : undefined}
      href={{ pathname: '/living-dex', params: { mode } }}
      testID={`dashboard-living-${mode}`}>
      <Headline
        label={t('dashboard.species')}
        done={progress.species.done}
        total={progress.species.total}
        color={shiny ? colors.shiny : colors.caught}
      />
      <ProgressBar
        label={t('dashboard.forms')}
        done={progress.forms.done}
        total={progress.forms.total}
        color={colors.partial}
      />
    </Card>
  );
}

function SaveCard({ save, group }: { save: Save; group: CatalogGroup | undefined }) {
  const { t } = useTranslation();
  const summary = useSaveSummary(save, group);
  const game = group?.games.find((candidate) => candidate.id === save.gameId);
  const subtitle = [game?.name, group ? gameRegion(group) : null].filter(Boolean).join(' · ');

  return (
    <Card
      title={save.name}
      subtitle={subtitle}
      leading={game ? <GameCover slug={game.slug} name={game.name} size={LEADING_SIZE} /> : null}
      href={{ pathname: '/games/save', params: { id: save.id } }}
      testID={`dashboard-save-${save.id}`}>
      {summary ? (
        <ProgressBar label={t('dashboard.caught')} done={summary.caught.done} total={summary.caught.total} />
      ) : (
        <Text style={styles.meta}>{t('common.loading')}</Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  group: {
    gap: spacing.md,
  },
  cards: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  card: {
    flexGrow: 1,
    flexBasis: CARD_MIN_WIDTH,
    gap: spacing.lg,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyCard: {
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  cardHovered: {
    borderColor: colors.textMuted,
  },
  pressed: {
    opacity: 0.8,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  tile: {
    width: LEADING_SIZE,
    height: LEADING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    color: colors.text,
    fontFamily: fonts.displaySemibold,
    fontSize: 17,
  },
  meta: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  headline: {
    gap: spacing.xs,
  },
  headlineLabel: {
    color: colors.textMuted,
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  headlineValues: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  percent: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 28,
    fontVariant: ['tabular-nums'],
  },
  count: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 8,
    marginTop: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
  },
});
