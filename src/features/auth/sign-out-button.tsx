import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

import { AuthButton } from './auth-button';
import { endSession } from './email-auth';
import { useAuthAction } from './use-auth-action';

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  const { run, pending, error } = useAuthAction();

  return (
    <View style={compact && styles.compact}>
      {error && <ThemedText accessibilityRole="alert">{error}</ThemedText>}
      <AuthButton
        secondary={compact}
        label={pending ? 'Signing out…' : 'Sign out'}
        pending={pending}
        onPress={() => void run(endSession, 'Could not sign out. Try again.')}
      />
    </View>
  );
}

const styles = StyleSheet.create({ compact: { maxWidth: 148, alignSelf: 'flex-start', gap: 4 } });
