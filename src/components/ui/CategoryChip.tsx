import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';

interface CategoryChipProps {
  label: string;
  active: boolean;
  onPress: () => void;
}

export function CategoryChip({ label, active, onPress }: CategoryChipProps) {
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={[
        styles.chip,
        active ? styles.chipActive : styles.chipInactive,
      ]}
    >
      <Text style={[styles.text, active ? styles.textActive : styles.textInactive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipActive: {
    backgroundColor: Colors.light.primary,
  },
  chipInactive: {
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant,
  },
  text: {
    fontSize: 13,
    fontWeight: '600',
  },
  textActive: {
    color: Colors.light.onPrimary,
  },
  textInactive: {
    color: Colors.light.textSecondary,
  },
});
