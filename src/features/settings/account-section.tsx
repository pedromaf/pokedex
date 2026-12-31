import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Section } from '@/components/section';
import { supabase } from '@/data/supabase';
import { localMode } from '@/features/auth/local-mode';
import { useSession } from '@/features/auth/session-provider';
import { colors, fonts, spacing } from '@/theme';

import { DeviceAccount } from './device-account';

const AVATAR_SIZE = 44;

export function AccountSection() {
  const { t } = useTranslation();
  const { session } = useSession();
  const [signingOut, setSigningOut] = useState(false);
  const email = session?.user.email ?? '';

  async function signOut() {
    setSigningOut(true);
    await supabase.auth.signOut();
    setSigningOut(false);
  }

  if (localMode && !session) {
    return (
      <Section title={t('settings.account.title')} icon="cellphone">
        <DeviceAccount />
      </Section>
    );
  }

  return (
    <Section title={t('settings.account.title')} icon="account-circle-outline">
      <View style={styles.row}>
        <View style={styles.identity}>
          <View style={styles.avatar}>
            <Text style={styles.avatarLetter}>{email.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={styles.titles}>
            <Text style={styles.label}>{t('settings.account.signedInAs')}</Text>
            <Text style={styles.email} numberOfLines={1} testID="account-email">
              {email}
            </Text>
          </View>
        </View>
        <Button
          label={t('settings.account.signOut')}
          variant="secondary"
          icon="logout"
          disabled={signingOut}
          onPress={() => void signOut()}
          testID="account-sign-out"
        />
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.md,
  },
  identity: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 220,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: AVATAR_SIZE / 2,
    backgroundColor: colors.accentTint,
  },
  avatarLetter: {
    color: colors.accent,
    fontFamily: fonts.semibold,
    fontSize: 18,
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  label: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  email: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 15,
  },
});
