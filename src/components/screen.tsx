import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { type ComponentRef, type PropsWithChildren, type ReactNode, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, type ContentSize, contentMaxWidth, fonts, radius, spacing, useLayout } from '@/theme';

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
  flush?: boolean;
  overlay?: ReactNode;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}>;

type ScreenHeaderProps = {
  title?: string;
  subtitle?: string;
  backTo?: string;
  actions?: ReactNode;
};

export function Screen({
  title,
  documentTitle,
  subtitle,
  backTo,
  actions,
  size = 'wide',
  scroll = false,
  flush = false,
  overlay,
  scrollRef,
  onScroll,
  children,
}: ScreenProps) {
  const { padding, desktop } = useLayout(size);
  useDocumentTitle(documentTitle ?? title);

  const body = (
    <View style={[styles.content, { maxWidth: contentMaxWidth[size] ?? undefined }]}>
      <ScreenHeader title={title} subtitle={subtitle} backTo={backTo} actions={actions} />
      {children}
    </View>
  );

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={desktop ? ['top', 'left', 'right', 'bottom'] : ['left', 'right', 'bottom']}>
      {flush ? (
        <View style={styles.frame}>{children}</View>
      ) : scroll ? (
        <ScrollView
          ref={scrollRef}
          onScroll={onScroll}
          scrollEventThrottle={onScroll ? 16 : undefined}
          style={styles.frame}
          contentContainerStyle={[styles.scrollContent, { padding }]}>
          {body}
        </ScrollView>
      ) : (
        <View style={[styles.frame, { padding }]}>{body}</View>
      )}
      {overlay}
    </SafeAreaView>
  );
}

export function ScreenHeader({ title, subtitle, backTo, actions }: ScreenHeaderProps) {
  const { desktop } = useLayout();
  if (!title && !backTo) return null;

  return (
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
  );
}

export function BackButton({ backTo }: { backTo: string }) {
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
      <MaterialCommunityIcons name="chevron-left" size={22} color={colors.text} />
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
    gap: spacing.md,
  },
  headerDesktop: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.input,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backHovered: {
    backgroundColor: colors.surfaceRaised,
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
