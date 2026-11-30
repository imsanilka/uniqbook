import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { palette } from '@/constants/palette';

export function AuthButton({
  label,
  pending,
  onPress,
  secondary = false,
}: {
  label: string;
  pending: boolean;
  onPress: () => void;
  secondary?: boolean;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: pending, disabled: pending }}
      disabled={pending}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: secondary
            ? (pressed ? theme.backgroundSelected : theme.backgroundElement)
            : (pressed ? palette.hero : palette.brand),
          borderColor: secondary ? theme.border : 'transparent',
        },
      ]}>
      {pending && <ActivityIndicator color={secondary ? theme.accent : "#FFFFFF"} />}
      <ThemedText type="smallBold" style={{ color: secondary ? theme.text : '#FFFFFF' }}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
