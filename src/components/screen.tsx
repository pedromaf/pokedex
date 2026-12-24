import { router } from 'expo-router';
import { type PropsWithChildren, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, type ContentSize, contentMaxWidth, spacing, useLayout } from '@/theme';

import { useHover } from './use-hover';

type ScreenProps = PropsWithChildren<{
  title?: string;
  subtitle?: string;
  backTo?: string;
  actions?: ReactNode;
  size?: ContentSize;
}>;

export function Screen({ title, subtitle, backTo, actions, size = 'wide', children }: ScreenProps) {
  const { desktop, padding } = useLayout(size);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={[styles.frame, { padding, maxWidth: contentMaxWidth.wide + padding * 2 }]}>
        <View style={[styles.content, { maxWidth: contentMaxWidth[size] }, desktop && styles.contentDesktop]}>
          {title || backTo ? (
            <View style={[styles.header, desktop && styles.headerDesktop]}>
              {backTo ? <BackButton backTo={backTo} /> : null}
              <View style={styles.titles}>
                {title ? (
                  <Text
                    style={[styles.title, backTo && styles.titleCompact, desktop && styles.titleDesktop]}
                    numberOfLines={1}>
                    {title}
                  </Text>
                ) : null}
                {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
              </View>
              {actions}
            </View>
          ) : null}
          {children}
        </View>
      </View>
    </SafeAreaView>
  );
}

function BackButton({ backTo }: { backTo: string }) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace(backTo as never);
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.back')}
      hitSlop={12}
      onPress={goBack}
      {...hoverProps}
      style={[styles.back, hovered && styles.backHovered]}
      testID="screen-back">
      <Text style={styles.backGlyph}>‹</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  frame: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
  },
  content: {
    flex: 1,
    width: '100%',
    gap: spacing.md,
  },
  contentDesktop: {
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerDesktop: {
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  back: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backHovered: {
    backgroundColor: colors.surfaceRaised,
  },
  backGlyph: {
    color: colors.text,
    fontSize: 30,
    lineHeight: 32,
  },
  titles: {
    flex: 1,
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '700',
  },
  titleCompact: {
    fontSize: 22,
  },
  titleDesktop: {
    fontSize: 30,
  },
  subtitle: {
    color: colors.textMuted,
  },
});
