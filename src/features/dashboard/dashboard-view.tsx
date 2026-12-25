import { type Href, router } from 'expo-router';
import { Children, createContext, type PropsWithChildren, type ReactNode, use } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { ProgressBar } from '@/components/progress-bar';
import { useHover } from '@/components/use-hover';
import { ShinyIcon } from '@/components/shiny-icon';
import { useCatalog } from '@/data/catalog';
import { type Save, useSaves } from '@/data/saves';
import { isAccountStorage, useOwnedPokemon, useStorages } from '@/data/storage';
import { type CatalogGroup, findGroupByGame } from '@/domain/catalog';
import { type LivingDexMode, type LivingDexProgress } from '@/domain/living-dex';
import { storageUsage } from '@/domain/storage-usage';
import { storageHref } from '@/features/boxes/storage-nav';
import { useSaveSummary } from '@/features/dex/use-save-summary';
import { useLivingDexProgress } from '@/features/living-dex/use-living-dex-progress';
import { colors, radius, spacing, useLayout } from '@/theme';

const CARD_MIN_WIDTH = 300;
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
    <ScrollView contentContainerStyle={styles.content}>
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
              href={storageHref(storage.kind)}
              testID={`dashboard-storage-${storage.kind}`}>
              <ProgressBar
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
      <Group title={t('dashboard.saves')}>
        {saves.data.length === 0 ? (
          <View style={[styles.card, styles.emptyCard]}>
            <Text style={styles.meta}>{t('dashboard.noSaves')}</Text>
            <Button
              label={t('dashboard.goToGames')}
              variant="secondary"
              onPress={() => router.push('/games/new', { withAnchor: true })}
              testID="dashboard-new-save"
            />
          </View>
        ) : (
          saves.data.map((save) => (
            <SaveCard key={save.id} save={save} group={findGroupByGame(catalogGroups, save.gameId)} />
          ))
        )}
      </Group>
    </ScrollView>
  );
}

function Group({ title, children }: PropsWithChildren<{ title: string }>) {
  const { contentWidth } = useLayout();
  const fit = Math.max(1, Math.floor((contentWidth + spacing.md) / (CARD_MIN_WIDTH + spacing.md)));
  const columns = Math.min(fit, Children.count(children));
  const width = columns > 1 ? (contentWidth - spacing.md * (columns - 1)) / columns : undefined;

  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>{title}</Text>
      <CardWidth value={width}>
        <View style={styles.cards}>{children}</View>
      </CardWidth>
    </View>
  );
}

type CardProps = PropsWithChildren<{
  title: string;
  icon?: ReactNode;
  subtitle?: string;
  accent?: string;
  href: Href;
  testID: string;
}>;

function Card({ title, icon, subtitle, accent, href, testID, children }: CardProps) {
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
        <View style={styles.titles}>
          <View style={styles.titleRow}>
            {icon}
            <Text style={[styles.cardTitle, accent ? { color: accent } : null]} numberOfLines={1}>
              {title}
            </Text>
          </View>
          {subtitle ? (
            <Text style={styles.meta} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <Text style={[styles.chevron, hovered && styles.chevronHovered]}>›</Text>
      </View>
      {children}
    </Pressable>
  );
}

function LivingCard({ mode, progress }: { mode: LivingDexMode; progress: LivingDexProgress }) {
  const { t } = useTranslation();
  const shiny = mode === 'shiny';

  return (
    <Card
      title={t(`dashboard.${mode}`)}
      icon={shiny ? <ShinyIcon size={18} /> : undefined}
      accent={shiny ? colors.shiny : undefined}
      href={{ pathname: '/living-dex', params: { mode } }}
      testID={`dashboard-living-${mode}`}>
      <ProgressBar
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

  return (
    <Card
      title={save.name}
      subtitle={game?.name}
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  content: {
    gap: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  group: {
    gap: spacing.sm,
  },
  groupTitle: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  cards: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  card: {
    flexGrow: 1,
    flexBasis: 300,
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  emptyCard: {
    alignItems: 'flex-start',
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
    gap: spacing.sm,
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  chevron: {
    color: colors.textMuted,
    fontSize: 22,
  },
  chevronHovered: {
    color: colors.text,
  },
  meta: {
    color: colors.textMuted,
    fontSize: 13,
  },
});
