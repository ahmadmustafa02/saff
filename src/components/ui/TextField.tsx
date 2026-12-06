import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { colors, radius } from '@/theme/tokens';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

type Props = TextInputProps & {
  label: string;
  error?: string | null;
  hint?: string | null;
  /** Fixed text before the input, e.g. "@". */
  prefix?: string;
  /** Shows a Show/Hide toggle for passwords. */
  secureToggle?: boolean;
};

export function TextField({ label, error, hint, prefix, secureToggle, style, ...input }: Props) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  return (
    <View style={styles.wrap}>
      <Text variant="footnote" weight="600" color={colors.textSecondary}>
        {label}
      </Text>
      <View style={[styles.box, focused && styles.focused, !!error && styles.errorBox]}>
        {prefix ? (
          <Text variant="body" weight="500" color={colors.textSecondary}>
            {prefix}
          </Text>
        ) : null}
        <TextInput
          {...input}
          accessibilityLabel={label}
          secureTextEntry={secureToggle ? hidden : input.secureTextEntry}
          placeholderTextColor="#9A9AA0"
          onFocus={(e) => {
            setFocused(true);
            input.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            input.onBlur?.(e);
          }}
          style={[styles.input, style]}
        />
        {secureToggle ? (
          <PressableScale accessibilityRole="button" onPress={() => setHidden((h) => !h)} hitSlop={8}>
            <Text variant="subhead" weight="600" color={colors.accentStrong}>
              {hidden ? 'Show' : 'Hide'}
            </Text>
          </PressableScale>
        ) : null}
      </View>
      {error ? (
        <Text variant="footnote" color="#B3261E" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="footnote" color={colors.textSecondary}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  box: {
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  focused: { borderColor: colors.accent },
  errorBox: { borderColor: '#D9534F' },
  input: { flex: 1, height: '100%', fontSize: 17, fontFamily: 'Nunito_700Bold', color: colors.text, borderRadius: radius.md },
});
