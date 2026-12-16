import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { Item } from '@/types';
import { StatusBadge } from './StatusBadge';
import { useTheme } from '@/context/ThemeContext';

interface ItemCardProps {
  item: Item;
}

export function ItemCard({ item }: ItemCardProps) {
  const { colors } = useTheme();

  const handlePress = () => {
    router.push({
      pathname: '/item/[id]',
      params: { id: item.id },
    });
  };

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={handlePress}
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.outlineVariant + '60' },
      ]}
    >
      <View style={[styles.imageContainer, { backgroundColor: colors.backgroundElement }]}>
        {item.image ? (
          <Image
            source={{ uri: item.image }}
            style={styles.image}
            contentFit="cover"
            transition={200}
          />
        ) : (
          <View style={styles.noPhotoBox}>
            <Ionicons name="camera-outline" size={24} color={colors.textSecondary + '99'} />
            <Text style={[styles.noPhotoText, { color: colors.textSecondary }]}>Pas de photo</Text>
          </View>
        )}
        <View style={styles.badgeContainer}>
          <StatusBadge type={item.type} />
        </View>
      </View>
      <View style={styles.content}>
        <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>
          {item.title}
        </Text>
        <View style={styles.locationRow}>
          <Ionicons name="location-outline" size={14} color={colors.primary} />
          <Text numberOfLines={1} style={[styles.location, { color: colors.textSecondary }]}>
            {item.location}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '48%',
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '60',
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
    gap: Spacing.sm,
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: BorderRadius.sm,
    overflow: 'hidden',
    backgroundColor: Colors.light.backgroundElement,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  noPhotoBox: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  noPhotoText: {
    fontSize: 11,
    fontWeight: '600',
  },
  badgeContainer: {
    position: 'absolute',
    top: Spacing.xs + 2,
    left: Spacing.xs + 2,
  },
  content: {
    paddingHorizontal: Spacing.xs,
    paddingBottom: Spacing.xs,
    gap: 4,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.light.text,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  location: {
    fontSize: 13,
    color: Colors.light.textSecondary,
  },
});
