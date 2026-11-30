
import { Link, type Href } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { palette } from '@/constants/palette';
import { MaxContentWidth, Spacing } from '@/constants/theme';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export function NavigationScreen({
  children,
  home = false,
  compact = false,
}: {
  children: ReactNode;
  home?: boolean;
  compact?: boolean;
}) {
  const theme = useTheme();

  return (
    <SafeAreaView
      edges={
        home
          ? ['top', 'bottom', 'left', 'right']
          : ['bottom', 'left', 'right']
      }
      style={[
        styles.screen,
        { backgroundColor: theme.background },
      ]}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, compact && styles.compact]}
        contentInsetAdjustmentBehavior={
          home ? 'never' : 'automatic'
        }
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function NavigationCard({
  href,
  title,
  description,
  primary = false,
  badge,
}: {
  href: Href;
  title: string;
  description: string;
  primary?: boolean;
  badge?: ReactNode;
}) {
  const theme = useTheme();

  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="link">
        {({ pressed }) => (
          <View style={[
            styles.card,
            {
              backgroundColor: primary
                ? (pressed ? palette.hero : palette.brand)
                : (pressed ? theme.backgroundSelected : theme.backgroundElement),
              borderColor: primary ? palette.brand : theme.border,
            },
          ]}>
            <View style={styles.cardCopy}>
              <ThemedText style={[styles.cardTitle, primary && styles.primaryText]}>
                {title}
              </ThemedText>

              <ThemedText
                type="small"
                themeColor="textSecondary"
                style={[styles.cardDescription, primary && styles.primaryText]}
              >
                {description}
              </ThemedText>
              {badge}
            </View>

            <View style={[styles.arrowContainer, primary && styles.primaryArrow]}>
              <SymbolView
                accessible={false}
                importantForAccessibility="no-hide-descendants"
                name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }}
                tintColor={primary ? '#FFFFFF' : theme.accent}
                size={21}
              />
            </View>
          </View>
        )}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
    padding: Spacing.three,
    paddingBottom: Spacing.five,
    gap: 12,
  },
  compact: { maxWidth: 440, paddingTop: Spacing.five },
  primaryText: { color: '#FFFFFF' },
  primaryArrow: { backgroundColor: 'rgba(255,255,255,0.14)' },
  card: {
    padding: Spacing.three,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  cardCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24,
  },
  cardDescription: {
    fontSize: 14,
    lineHeight: 21,
  },
  arrowContainer: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(45, 160, 120, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
