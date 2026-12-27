import { router } from 'expo-router';
import { type PropsWithChildren, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, type ContentSize, contentMaxWidth, fonts, spacing, useLayout } from '@/theme';

import { useDocumentTitle } from './use-document-title';
import { useHover } from './use-hover';

type ScreenProps = PropsWithChildren<{
  title?: string;
  documentTitle?: string;
  subtitle?: string;
  backTo?: string;
  actions?: ReactNode;
  size?: ContentSize;
  scroll?: boolean;
  overlay?: ReactNode;
}>;

export function Screen({
  title,
  documentTitle,
  subtitle,
  backTo,
  actions,
  size = 'wide',
  scroll = false,
  overlay,
  children,
}: ScreenProps) {
  const { desktop, padding } = useLayout(size);
  useDocumentTitle(documentTitle ?? title);

  const body = (
    <View style={[styles.content, { maxWidth: contentMaxWidth[size] ?? undefined }]}>
      {title || backTo ? (
        <View style={[styles.header, desktop && styles.headerDesktop]}>
          {backTo ? <BackButton backTo={backTo} /> : null}
          <View style={styles.titles}>
            {title ? (
              <Text
                style={[styles.title, desktop && styles.titleDesktop, backTo && styles.titleCompact]}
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
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView style={styles.frame} contentContainerStyle={[styles.scrollContent, { padding }]}>
          {body}
        </ScrollView>
      ) : (
        <View style={[styles.frame, { padding }]}>{body}</View>
      )}
      {overlay}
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
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    width: '100%',
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerDesktop: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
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
    fontFamily: fonts.display,
    fontSize: 30,
    letterSpacing: -0.5,
  },
  titleCompact: {
    fontSize: 24,
  },
  titleDesktop: {
    fontSize: 36,
  },
  subtitle: {
    marginTop: 2,
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 14,
  },
});
