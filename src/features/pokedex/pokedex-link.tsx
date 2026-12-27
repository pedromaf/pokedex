import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useHover } from '@/components/use-hover';
import { colors, fonts } from '@/theme';

export function openPokedexDetail(speciesId: number, formSlug?: string) {
  router.push(
    {
      pathname: '/pokedex/detail',
      params: formSlug ? { id: String(speciesId), form: formSlug } : { id: String(speciesId) },
    },
    { withAnchor: true },
  );
}

export function PokedexLink({ onPress, testID }: { onPress: () => void; testID?: string }) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();

  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      hitSlop={6}
      {...hoverProps}
      style={styles.link}
      testID={testID}>
      <Text style={[styles.label, hovered && styles.hovered]}>{`${t('pokedex.openDetails')} ›`}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: {
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  label: {
    color: colors.accent,
    fontSize: 13,
    fontFamily: fonts.semibold,
  },
  hovered: {
    textDecorationLine: 'underline',
  },
});
