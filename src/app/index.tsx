import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme';

export default function Index() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Pokédex</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
  },
});
