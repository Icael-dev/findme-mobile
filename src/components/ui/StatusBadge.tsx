import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { ItemType } from '@/types';
import { useTheme } from '@/context/ThemeContext';

interface StatusBadgeProps {
  type: ItemType;
  size?: 'sm' | 'md';
}

export function StatusBadge({ type, size = 'sm' }: StatusBadgeProps) {
  const { colors, isDark } = useTheme();

  const getBadgeConfig = () => {
    switch (type) {
      case 'trouve':
        return {
          bg: isDark ? '#02457A' : colors.turquoiseSoft,
          dot: colors.primary,
          color: isDark ? '#D6E8EE' : colors.primary,
          label: 'Trouvé',
        };
      case 'resolu':
        return {
          bg: isDark ? '#112038' : colors.backgroundElement,
          dot: colors.secondary,
          color: isDark ? '#97CADB' : colors.secondary,
          label: 'Restitué',
        };
      default:
        return {
          bg: isDark ? '#581E00' : Colors.light.amberSoft,
          dot: isDark ? '#FFB596' : Colors.light.tertiary,
          color: isDark ? '#FFB596' : Colors.light.onTertiaryContainer,
          label: 'Perdu',
        };
    }
  };

  const config = getBadgeConfig();

  const containerStyle = [
    styles.badge,
    size === 'sm' ? styles.badgeSm : styles.badgeMd,
    { backgroundColor: config.bg },
  ];

  const dotStyle = [styles.dot, { backgroundColor: config.dot }];

  const textStyle = [
    styles.text,
    size === 'sm' ? styles.textSm : styles.textMd,
    { color: config.color },
  ];

  return (
    <View style={containerStyle}>
      <View style={dotStyle} />
      <Text style={textStyle}>{config.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BorderRadius.full,
  },
  badgeSm: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    gap: 4,
  },
  badgeMd: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: BorderRadius.full,
  },
  text: {
    fontWeight: '600',
  },
  textSm: {
    fontSize: 11,
    lineHeight: 14,
  },
  textMd: {
    fontSize: 13,
    lineHeight: 18,
  },
});
