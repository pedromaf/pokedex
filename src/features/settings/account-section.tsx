import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/button';
import { Section } from '@/components/section';
import { supabase } from '@/data/supabase';
import { useSession } from '@/features/auth/session-provider';
import { colors } from '@/theme';

export function AccountSection() {
  const { t } = useTranslation();
  const { session } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    await supabase.auth.signOut();
    setSigningOut(false);
  }

  return (
    <Section title={t('settings.account.title')}>
      <Text style={styles.label}>{t('settings.account.signedInAs')}</Text>
      <Text style={styles.email} testID="account-email">
        {session?.user.email}
      </Text>
      <Button
        label={t('settings.account.signOut')}
        variant="secondary"
        disabled={signingOut}
        onPress={() => void signOut()}
        testID="account-sign-out"
      />
    </Section>
  );
}

const styles = StyleSheet.create({
  label: {
    color: colors.textMuted,
    fontSize: 13,
  },
  email: {
    color: colors.text,
    fontSize: 16,
  },
});
