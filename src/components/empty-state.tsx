import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '@/theme';

export function EmptyState({ message }: { message: string }) {
  return (
    <View style={styles.container}>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  message: {
    color: colors.textMuted,
    fontSize: 16,
    textAlign: 'center',
  },
});
