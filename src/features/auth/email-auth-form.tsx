import { Link } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';

import { FormInput } from '@/components/form-input';
import { NavigationScreen } from '@/components/navigation-screen';
import { PageHeader, Surface } from '@/components/page-elements';
import { ThemedText } from '@/components/themed-text';

import { AuthButton } from './auth-button';
import { authenticate, type AuthMode, validateCredentials } from './email-auth';
import { useAuthAction } from './use-auth-action';

export function EmailAuthForm({ mode }: { mode: AuthMode }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [validationError, setValidationError] = useState<string>();
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const { run, pending, error, clearError } = useAuthAction();
  const isRegistration = mode === 'register';
  const feedback = validationError ?? error;

  function submit() {
    if (pending) return;

    const address = email.trim();
    const message = validateCredentials(mode, address, password);
    setValidationError(message);
    if (message) return;

    void run(
      () => authenticate(mode, address, password),
      isRegistration ? 'Could not create your account. Try again.' : 'Could not sign in. Try again.',
    );
  }

  function resetFeedback() {
    setValidationError(undefined);
    clearError();
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
      <NavigationScreen home compact>
        <PageHeader title={isRegistration ? 'Create a student account' : 'Sign in to UniQbook'} />
        <Surface>
          <View style={styles.field}>
            <ThemedText type="smallBold">Email</ThemedText>
            <FormInput
              accessibilityLabel="Email"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              editable={!pending}
              keyboardType="email-address"
              onChangeText={(value) => {
                setEmail(value);
                resetFeedback();
              }}
              onSubmitEditing={() => passwordInput.current?.focus()}
              returnKeyType="next"
              value={email}
            />
          </View>
          <View style={styles.field}>
            <ThemedText type="smallBold">Password</ThemedText>
            <FormInput
              ref={passwordInput}
              accessibilityLabel="Password"
              autoCapitalize="none"
              autoComplete={isRegistration ? 'new-password' : 'current-password'}
              editable={!pending}
              onChangeText={(value) => {
                setPassword(value);
                resetFeedback();
              }}
              onSubmitEditing={submit}
              returnKeyType="go"
              secureTextEntry
              value={password}
            />
            {isRegistration && (
              <ThemedText type="small" themeColor="textSecondary">Use at least 6 characters.</ThemedText>
            )}
          </View>
          {feedback && <ThemedText accessibilityRole="alert" themeColor="error">{feedback}</ThemedText>}
          <AuthButton
            label={isRegistration
              ? (pending ? 'Creating account…' : 'Create account')
              : (pending ? 'Signing in…' : 'Sign in')}
            pending={pending}
            onPress={submit}
          />
        </Surface>
        {!pending && (
          <Link href={isRegistration ? '/login' : '/register'} replace asChild>
            <ThemedText type="smallBold" style={styles.link}>
              {isRegistration ? 'Already have an account? Sign in' : 'New student? Create an account'}
            </ThemedText>
          </Link>
        )}
      </NavigationScreen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  field: { gap: 4 },
  link: { paddingVertical: 12, textDecorationLine: 'underline' },
});
