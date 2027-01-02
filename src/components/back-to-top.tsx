import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type RefObject, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  StyleSheet,
} from 'react-native';

import { colors, radius, spacing } from '@/theme';

const SHOW_AFTER = 600;
const SIZE = 48;

export function useBackToTop<T>(list: RefObject<FlatList<T> | null>, enabled: boolean) {
  const [shown, setShown] = useState(false);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = event.nativeEvent.contentOffset.y > SHOW_AFTER;
    if (next !== shown) setShown(next);
  };

  const button =
    enabled && shown ? (
      <BackToTopButton onPress={() => list.current?.scrollToOffset({ offset: 0, animated: true })} />
    ) : null;

  return { onScroll, scrollEventThrottle: 100, button, bottomInset: enabled ? SIZE + spacing.lg : 0 };
}

function BackToTopButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('common.backToTop')}
      hitSlop={8}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      testID="back-to-top">
      <MaterialCommunityIcons name="arrow-up" size={24} color={colors.onAccent} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: SIZE,
    height: SIZE,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentFill,
    borderWidth: 1,
    borderColor: colors.border,
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.45)',
  },
  pressed: {
    backgroundColor: colors.accentFillHovered,
  },
});
