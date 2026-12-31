import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type BottomTabBarProps } from 'expo-router/js-tabs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PokeballSilhouette } from '@/components/pokeball-silhouette';
import { useHover } from '@/components/use-hover';
import { colors, fonts, radius, SIDEBAR_WIDTH, spacing } from '@/theme';

import { Sidebar } from './sidebar';

const OPEN_MS = 220;
const CLOSE_MS = 180;

export function AppBar(props: BottomTabBarProps) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();
  const [visible, setVisible] = useState(false);
  const progress = useSharedValue(0);

  const open = () => {
    setVisible(true);
    progress.set(withTiming(1, { duration: OPEN_MS, easing: Easing.out(Easing.cubic) }));
  };
  const close = () => {
    progress.set(withTiming(0, { duration: CLOSE_MS, easing: Easing.in(Easing.cubic) }));
    setTimeout(() => setVisible(false), CLOSE_MS);
  };

  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(progress.get(), [0, 1], [-SIDEBAR_WIDTH, 0]) }],
  }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));

  return (
    <SafeAreaView style={styles.bar} edges={['top', 'left', 'right']}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('navigation.openMenu')}
          accessibilityState={{ expanded: visible }}
          hitSlop={8}
          onPress={open}
          {...hoverProps}
          style={[styles.menuButton, hovered && styles.menuButtonHovered]}
          testID="app-bar-menu">
          <MaterialCommunityIcons name="menu" size={24} color={colors.text} />
        </Pressable>
        <View style={styles.brand}>
          <PokeballSilhouette size={22} color={colors.accent} />
          <Text style={styles.brandName}>{t('app.name')}</Text>
        </View>
      </View>
      <Modal visible={visible} transparent animationType="none" onRequestClose={close}>
        <View style={styles.drawerRoot}>
          <Animated.View style={[styles.scrim, scrimStyle]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('navigation.closeMenu')}
              style={StyleSheet.absoluteFill}
              onPress={close}
              testID="app-bar-scrim"
            />
          </Animated.View>
          <Animated.View style={[styles.panel, panelStyle]} testID="app-drawer">
            <Sidebar {...props} onNavigate={close} />
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.sidebar,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 56,
    paddingHorizontal: spacing.sm,
  },
  menuButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuButtonHovered: {
    backgroundColor: colors.surfaceRaised,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandName: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 20,
    letterSpacing: -0.3,
  },
  drawerRoot: {
    flex: 1,
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.scrim,
  },
  panel: {
    flexDirection: 'row',
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: SIDEBAR_WIDTH,
    maxWidth: '85%',
    boxShadow: '8px 0 32px rgba(0, 0, 0, 0.45)',
  },
});
