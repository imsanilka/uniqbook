import type { ComponentPropsWithRef } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export function FormInput({ style, placeholderTextColor, ...props }: ComponentPropsWithRef<typeof TextInput>) {
  const theme = useTheme();

  return (
    <TextInput
      {...props}
      placeholderTextColor={placeholderTextColor ?? theme.textSecondary}
      style={[
        styles.input,
        { color: theme.text, borderColor: theme.textSecondary, backgroundColor: theme.backgroundElement },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: 12, minHeight: 48, padding: 12, fontSize: 16 },
});
