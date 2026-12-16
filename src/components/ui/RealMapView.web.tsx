import React, { forwardRef, useImperativeHandle } from 'react';
import { View, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { Item, ItemType } from '@/types';
import { LocationCoords } from '@/services/location';

export interface RealMapViewRef {
  zoomIn: () => void;
  zoomOut: () => void;
  recenter: (coords?: LocationCoords) => void;
  resetNorth: () => void;
}

interface RealMapViewProps {
  initialRegion: LocationCoords;
  items: Item[];
  activeItem: Item | null;
  onSelectPin: (item: Item) => void;
  onPressMap?: () => void;
  radiusMeters?: number;
}

export const RealMapView = forwardRef<RealMapViewRef, RealMapViewProps>(
  ({ initialRegion, items, activeItem, onSelectPin, radiusMeters = 50 }, ref) => {
    useImperativeHandle(ref, () => ({
      zoomIn: () => {},
      zoomOut: () => {},
      recenter: () => {},
      resetNorth: () => {},
    }));

    const getPinColor = (type: ItemType) => {
      switch (type) {
        case 'trouve':
          return '#018ABE';
        case 'resolu':
          return '#16A34A';
        default:
          return '#EA580C';
      }
    };

    const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${
      initialRegion.longitude - 0.01
    }%2C${initialRegion.latitude - 0.008}%2C${initialRegion.longitude + 0.01}%2C${
      initialRegion.latitude + 0.008
    }&layer=mapnik&marker=${initialRegion.latitude}%2C${initialRegion.longitude}`;

    return (
      <View style={styles.container}>
        <iframe
          title="OpenStreetMap Web Map"
          width="100%"
          height="100%"
          style={{ border: 0 }}
          src={mapUrl}
        />

        <View style={styles.pinsGridOverlay}>
          {items.map((item) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.8}
              onPress={() => onSelectPin(item)}
              style={[
                styles.webPinItem,
                activeItem?.id === item.id && styles.webPinItemActive,
              ]}
            >
              <View style={[styles.dotIcon, { backgroundColor: getPinColor(item.type) }]} />
              <Text numberOfLines={1} style={styles.webPinText}>
                {item.title} ({item.location})
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  pinsGridOverlay: {
    position: 'absolute',
    bottom: Spacing.md,
    left: Spacing.md,
    right: Spacing.md,
    gap: 4,
    pointerEvents: 'box-none',
  },
  webPinItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.light.card,
    padding: Spacing.xs + 2,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '40',
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  webPinItemActive: {
    borderColor: Colors.light.primary,
    backgroundColor: Colors.light.turquoiseSoft + '44',
  },
  dotIcon: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  webPinText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.light.text,
    flex: 1,
  },
});
