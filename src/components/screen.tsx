import { router } from 'expo-router';
import { type PropsWithChildren, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme';

type ScreenProps = PropsWithChildren<{
  title?: string;
  subtitle?: string;
  backTo?: string;
  actions?: ReactNode;
}>;

export function Screen({ title, subtitle, backTo, actions, children }: ScreenProps) {
  const { t } = useTranslation();

  function goBack() {
    if (router.canGoBack()) router.back();
    else if (backTo) router.replace(backTo as never);
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.content}>
        {title || backTo ? (
          <View style={styles.header}>
            {backTo ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('common.back')}
                hitSlop={12}
                onPress={goBack}
                style={styles.back}
                testID="screen-back">
                <Text style={styles.backGlyph}>‹</Text>
              </Pressable>
            ) : null}
            <View style={styles.titles}>
              {title ? (
                <Text style={[styles.title, backTo && styles.titleCompact]} numberOfLines={1}>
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  back: {
    paddingRight: spacing.xs,
  },
  backGlyph: {
    color: colors.text,
    fontSize: 34,
    lineHeight: 34,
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
  subtitle: {
    color: colors.textMuted,
  },
});
