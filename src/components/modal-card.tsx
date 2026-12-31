import { type ReactNode, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewProps,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, radius, spacing } from '@/theme';

import { useHover } from './use-hover';
import { useWebTitle } from './use-web-title';

export type ModalSize = 'sm' | 'md' | 'lg';

const MODAL_WIDTHS: Record<ModalSize, number> = { sm: 440, md: 760, lg: 920 };
const WIDE_MODAL_MIN_WINDOW = 720;
const SHEET_OPEN_MS = 240;

export function useModalLayout() {
  const { width } = useWindowDimensions();
  const wide = width >= WIDE_MODAL_MIN_WINDOW;
  return { wide, padding: wide ? spacing.xl : spacing.lg };
}

type ModalCardProps = {
  visible: boolean;
  onRequestClose: () => void;
  size?: ModalSize;
  fillHeight?: boolean;
  testID?: string;
  children: ReactNode;
  overlay?: ReactNode;
};

export function ModalCard({
  visible,
  onRequestClose,
  size = 'md',
  fillHeight = false,
  testID,
  children,
  overlay,
}: ModalCardProps) {
  const { wide } = useModalLayout();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sheet = !wide && size !== 'sm';
  const rise = useSharedValue(sheet ? 1 : 0);

  useEffect(() => {
    if (!visible || !sheet) return;
    rise.set(1);
    rise.set(withTiming(0, { duration: SHEET_OPEN_MS, easing: Easing.out(Easing.cubic) }));
  }, [visible, sheet, rise]);

  const riseStyle = useAnimatedStyle(() => ({ transform: [{ translateY: rise.get() * height }] }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onRequestClose}>
      <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        <Pressable
          style={[
            styles.backdrop,
            sheet
              ? [styles.backdropSheet, { paddingTop: insets.top + spacing.lg }]
              : [
                  styles.backdropCentered,
                  {
                    paddingTop: insets.top + spacing.lg,
                    paddingBottom: insets.bottom + spacing.lg,
                    paddingLeft: insets.left + spacing.lg,
                    paddingRight: insets.right + spacing.lg,
                  },
                ],
          ]}
          onPress={onRequestClose}>
          <Animated.View
            style={[
              styles.card,
              { maxWidth: MODAL_WIDTHS[size] },
              sheet ? [styles.cardSheet, { paddingBottom: insets.bottom }, riseStyle] : styles.cardCentered,
              fillHeight && (sheet ? styles.fillSheet : styles.fillCentered),
            ]}>
            <Pressable style={styles.cardContent} onPress={() => undefined} testID={testID}>
              {children}
            </Pressable>
          </Animated.View>
        </Pressable>
      </KeyboardAvoidingView>
      {overlay}
    </Modal>
  );
}

type ModalHeaderProps = {
  title: ReactNode;
  eyebrow?: string;
  subtitle?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  onClose: () => void;
  closeTestID?: string;
  children?: ReactNode;
};

export function ModalHeader({
  title,
  eyebrow,
  subtitle,
  leading,
  trailing,
  onClose,
  closeTestID,
  children,
}: ModalHeaderProps) {
  const { padding } = useModalLayout();

  return (
    <View style={[styles.header, { paddingHorizontal: padding, paddingTop: padding }]}>
      <View style={styles.headerRow}>
        {leading}
        <View style={styles.headerText}>
          {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          {typeof subtitle === 'string' ? <Text style={styles.subtitle}>{subtitle}</Text> : subtitle}
        </View>
        {trailing}
        <CloseButton onPress={onClose} testID={closeTestID} />
      </View>
      {children}
    </View>
  );
}

function CloseButton({ onPress, testID }: { onPress: () => void; testID?: string }) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();
  const titleRef = useWebTitle(t('common.close'));

  return (
    <Pressable
      ref={titleRef}
      accessibilityRole="button"
      accessibilityLabel={t('common.close')}
      onPress={onPress}
      hitSlop={8}
      testID={testID}
      {...hoverProps}
      style={({ pressed }) => [styles.close, (hovered || pressed) && styles.closeActive]}>
      <Text style={[styles.closeGlyph, hovered && styles.closeGlyphActive]}>✕</Text>
    </Pressable>
  );
}

type ModalBodyProps = ScrollViewProps & { children: ReactNode };

export function ModalBody({ children, contentContainerStyle, ...rest }: ModalBodyProps) {
  const { padding } = useModalLayout();

  return (
    <ScrollView
      style={styles.body}
      keyboardShouldPersistTaps="handled"
      {...rest}
      contentContainerStyle={[styles.bodyContent, { padding }, contentContainerStyle]}>
      {children}
    </ScrollView>
  );
}

export function ModalFooter({ children }: { children: ReactNode }) {
  const { wide, padding } = useModalLayout();

  return (
    <View style={[styles.footer, { paddingHorizontal: padding }, wide && styles.footerWide]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  keyboard: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 6, 10, 0.7)',
    alignItems: 'center',
  },
  backdropCentered: {
    justifyContent: 'center',
  },
  backdropSheet: {
    justifyContent: 'flex-end',
  },
  card: {
    width: '100%',
    backgroundColor: colors.popover,
    borderWidth: 1,
    borderColor: colors.border,
    boxShadow: '0 24px 64px -24px rgba(0, 0, 0, 0.8)',
    overflow: 'hidden',
  },
  cardContent: {
    flexGrow: 1,
    flexShrink: 1,
  },
  cardCentered: {
    maxHeight: '88%',
    borderRadius: radius.xl,
  },
  cardSheet: {
    maxHeight: '92%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  fillCentered: {
    height: '88%',
  },
  fillSheet: {
    height: '92%',
  },
  header: {
    gap: spacing.md,
    paddingBottom: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontVariant: ['tabular-nums'],
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontFamily: fonts.display,
  },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
  },
  close: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  closeActive: {
    backgroundColor: colors.surfaceRaised,
  },
  closeGlyph: {
    color: colors.textMuted,
    fontSize: 16,
    fontFamily: fonts.semibold,
  },
  closeGlyphActive: {
    color: colors.text,
  },
  body: {
    flexShrink: 1,
  },
  bodyContent: {
    gap: spacing.md,
  },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerWide: {
    justifyContent: 'flex-end',
  },
});
