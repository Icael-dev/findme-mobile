import React from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TextInputProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';

export interface TextFieldProps extends TextInputProps {
  label?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  error?: string;
  containerStyle?: StyleProp<ViewStyle>;
  rightElement?: React.ReactNode;
}

export const TextField: React.FC<TextFieldProps> = ({
  label,
  icon,
  error,
  containerStyle,
  rightElement,
  style,
  ...props
}) => {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, containerStyle]}>
      {label && <Text style={[styles.label, { color: colors.text }]}>{label}</Text>}

      <View style={styles.inputWrapper}>
        {icon && (
          <Ionicons
            name={icon}
            size={20}
            color={error ? colors.error : colors.primary}
            style={styles.icon}
          />
        )}

        <TextInput
          placeholderTextColor={colors.textSecondary + '80'}
          style={[
            styles.input,
            { backgroundColor: colors.card, borderColor: colors.outlineVariant, color: colors.text },
            Boolean(icon) && styles.inputWithIcon,
            Boolean(rightElement) && styles.inputWithRightElement,
            Boolean(error) && styles.inputError,
            style,
          ]}
          {...props}
        />

        {rightElement && <View style={styles.rightElement}>{rightElement}</View>}
      </View>

      {error && <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: Spacing.xs,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.text,
  },
  inputWrapper: {
    position: 'relative',
    justifyContent: 'center',
    width: '100%',
  },
  icon: {
    position: 'absolute',
    left: 12,
    zIndex: 1,
  },
  input: {
    width: '100%',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant,
    fontSize: 14,
    color: Colors.light.text,
  },
  inputWithIcon: {
    paddingLeft: 40,
  },
  inputWithRightElement: {
    paddingRight: 40,
  },
  inputError: {
    borderColor: Colors.light.error,
  },
  rightElement: {
    position: 'absolute',
    right: 12,
    zIndex: 1,
  },
  errorText: {
    fontSize: 12,
    color: Colors.light.error,
  },
});
