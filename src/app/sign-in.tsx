import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { PokeballSilhouette } from '@/components/pokeball-silhouette';
import { Screen } from '@/components/screen';
import { SegmentedControl } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { supabase } from '@/data/supabase';
import { authErrorMessageKey } from '@/features/auth/auth-errors';
import { colors, fonts, radius, spacing } from '@/theme';

type Mode = 'signIn' | 'signUp';

export default function SignInScreen() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setSubmitting(true);
    setError(null);
    const credentials = { email: email.trim(), password };
    const { error: authError } =
      mode === 'signIn'
        ? await supabase.auth.signInWithPassword(credentials)
        : await supabase.auth.signUp(credentials);
    if (authError) setError(t(authErrorMessageKey(authError.code)));
    setSubmitting(false);
  }

  const canSubmit = email.trim().length > 0 && password.length > 0 && !submitting;

  return (
    <Screen>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <View style={styles.brand}>
              <PokeballSilhouette size={36} color={colors.accent} />
              <Text style={styles.title}>{t('app.name')}</Text>
            </View>
            <Text style={styles.subtitle}>{t('auth.subtitle')}</Text>
            <SegmentedControl
              options={[
                { value: 'signIn', label: t('auth.signIn') },
                { value: 'signUp', label: t('auth.signUp') },
              ]}
              value={mode}
              onChange={(value) => {
                setMode(value);
                setError(null);
              }}
            />
            <TextField
              label={t('auth.email')}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              inputMode="email"
              textContentType="emailAddress"
              testID="auth-email"
            />
            <TextField
              label={t('auth.password')}
              value={password}
              onChangeText={setPassword}
              autoCapitalize="none"
              autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
              secureTextEntry
              textContentType={mode === 'signIn' ? 'password' : 'newPassword'}
              onSubmitEditing={() => {
                if (canSubmit) void submit();
              }}
              testID="auth-password"
            />
            {mode === 'signUp' ? <Text style={styles.hint}>{t('auth.passwordHint')}</Text> : null}
            {error ? (
              <Text style={styles.error} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
            <Button
              label={t(mode === 'signIn' ? 'auth.submitSignIn' : 'auth.submitSignUp')}
              onPress={() => void submit()}
              disabled={!canSubmit}
              block
              testID="auth-submit"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 400,
    gap: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 30,
  },
  subtitle: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  hint: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  error: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
});
