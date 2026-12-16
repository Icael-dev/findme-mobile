import React from 'react';
import { View, TextInput, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';

interface SearchInputProps {
  value?: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  editable?: boolean;
  onPress?: () => void;
}

export function SearchInput({
  value,
  onChangeText,
  placeholder = 'Rechercher un objet, un lieu...',
  onSubmit,
  editable = true,
  onPress,
}: SearchInputProps) {
  const { colors } = useTheme();

  const content = (
    <View style={[styles.container, { backgroundColor: colors.card, borderColor: colors.outlineVariant + '80' }]}>
      <Ionicons name="search" size={20} color={colors.primary} style={styles.icon} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary + '99'}
        onSubmitEditing={onSubmit}
        editable={editable}
        pointerEvents={editable ? 'auto' : 'none'}
        style={[styles.input, { color: colors.text }]}
      />
    </View>
  );

  if (!editable && onPress) {
    return (
      <TouchableOpacity activeOpacity={0.9} onPress={onPress}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.md,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 13 : 11,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '80',
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  icon: {
    marginRight: Spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: Colors.light.text,
    padding: 0,
  },
});
