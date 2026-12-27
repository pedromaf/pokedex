import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, spacing } from '@/theme';

import { Button } from './button';

type EmptyStateAction = { label: string; onPress: () => void; testID?: string };

export function EmptyState({ message, action }: { message: string; action?: EmptyStateAction }) {
  return (
    <View style={styles.container}>
      <Text style={styles.message}>{message}</Text>
      {action ? (
        <View>
          <Button label={action.label} variant="secondary" onPress={action.onPress} testID={action.testID} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  message: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 16,
    textAlign: 'center',
  },
});
