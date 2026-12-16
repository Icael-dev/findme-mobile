import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  StyleProp,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Spacing } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';
import { triggerHaptic } from '@/utils/haptics';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled = false,
  loading = false,
  fullWidth = true,
  style,
  textStyle,
}) => {
  const { colors } = useTheme();

  const getContainerStyle = (): ViewStyle[] => {
    const stylesList: ViewStyle[] = [styles.baseContainer];

    if (fullWidth) stylesList.push(styles.fullWidth);

    // Size
    switch (size) {
      case 'sm':
        stylesList.push(styles.sizeSm);
        break;
      case 'lg':
        stylesList.push(styles.sizeLg);
        break;
      default:
        stylesList.push(styles.sizeMd);
    }

    // Variant (theme-aware for Light & Dark mode)
    switch (variant) {
      case 'secondary':
        stylesList.push({ backgroundColor: colors.mintSoft });
        break;
      case 'outline':
        stylesList.push({
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.outlineVariant,
        });
        break;
      case 'ghost':
        stylesList.push(styles.variantGhost);
        break;
      case 'danger':
        stylesList.push({
          backgroundColor: colors.error + '15',
          borderWidth: 1,
          borderColor: colors.error + '35',
        });
        break;
      default:
        stylesList.push({
          backgroundColor: colors.primary,
          shadowColor: colors.primary,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.15,
          shadowRadius: 8,
          elevation: 2,
        });
    }

    if (disabled) stylesList.push(styles.disabled);

    return stylesList;
  };

  const getTextStyle = (): TextStyle[] => {
    const stylesList: TextStyle[] = [styles.baseText];

    switch (size) {
      case 'sm':
        stylesList.push(styles.textSizeSm);
        break;
      case 'lg':
        stylesList.push(styles.textSizeLg);
        break;
      default:
        stylesList.push(styles.textSizeMd);
    }

    switch (variant) {
      case 'secondary':
        stylesList.push({ color: colors.onSecondaryContainer });
        break;
      case 'outline':
      case 'ghost':
        stylesList.push({ color: colors.text });
        break;
      case 'danger':
        stylesList.push({ color: colors.error });
        break;
      default:
        stylesList.push({ color: colors.onPrimary });
    }

    if (disabled) stylesList.push({ color: colors.textSecondary });

    return stylesList;
  };

  const getIconColor = (): string => {
    if (disabled) return colors.textSecondary;
    switch (variant) {
      case 'secondary':
        return colors.onSecondaryContainer;
      case 'outline':
      case 'ghost':
        return colors.primary;
      case 'danger':
        return colors.error;
      default:
        return colors.onPrimary;
    }
  };

  const handlePress = () => {
    triggerHaptic(variant === 'primary' ? 'medium' : 'light');
    onPress();
  };

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={handlePress}
      disabled={disabled || loading}
      style={[getContainerStyle(), style]}
    >
      {loading ? (
        <ActivityIndicator color={getIconColor()} size="small" />
      ) : (
        <>
          {icon && (
            <Ionicons
              name={icon}
              size={size === 'sm' ? 16 : size === 'lg' ? 22 : 18}
              color={getIconColor()}
              style={styles.icon}
            />
          )}
          <Text style={[getTextStyle(), textStyle]}>{title}</Text>
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  baseContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.default,
  },
  fullWidth: {
    width: '100%',
  },
  sizeSm: {
    paddingVertical: 6,
    paddingHorizontal: Spacing.md,
  },
  sizeMd: {
    paddingVertical: 10,
    paddingHorizontal: Spacing.lg,
  },
  sizeLg: {
    paddingVertical: 13,
    paddingHorizontal: Spacing.xl,
  },
  variantGhost: {
    backgroundColor: 'transparent',
  },
  disabled: {
    opacity: 0.5,
  },
  baseText: {
    fontWeight: '600',
    textAlign: 'center',
  },
  textSizeSm: {
    fontSize: 12,
  },
  textSizeMd: {
    fontSize: 14,
  },
  textSizeLg: {
    fontSize: 15,
  },
  icon: {
    marginRight: Spacing.xs,
  },
});
