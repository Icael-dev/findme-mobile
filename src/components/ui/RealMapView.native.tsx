import React, { useRef, useEffect, useImperativeHandle, forwardRef } from 'react';
import { View, StyleSheet } from 'react-native';
import MapView, { Marker, Circle, PROVIDER_GOOGLE } from 'react-native-maps';
import { useTheme } from '@/context/ThemeContext';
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
  ({ initialRegion, items, activeItem, onSelectPin, onPressMap, radiusMeters = 50 }, ref) => {
    const { isDark, colors } = useTheme();
    const mapRef = useRef<MapView>(null);
    const radiusKm = radiusMeters / 1000;
    const computeDelta = (meters: number) => Math.min(2.0, Math.max(0.0012, (meters / 1000) * 0.025));
    const initialDelta = computeDelta(radiusMeters);

    const currentRegionRef = useRef({
      latitude: initialRegion.latitude,
      longitude: initialRegion.longitude,
      latitudeDelta: initialDelta,
      longitudeDelta: initialDelta,
    });

    useEffect(() => {
      const delta = computeDelta(radiusMeters);
      const newRegion = {
        latitude: initialRegion.latitude,
        longitude: initialRegion.longitude,
        latitudeDelta: delta,
        longitudeDelta: delta,
      };
      currentRegionRef.current = newRegion;

      if (mapRef.current) {
        mapRef.current.animateToRegion(newRegion, 400);
      }
    }, [initialRegion.latitude, initialRegion.longitude, radiusMeters]);

    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        if (!mapRef.current) return;
        const newDeltaLat = Math.max(0.0003, currentRegionRef.current.latitudeDelta * 0.5);
        const newDeltaLng = Math.max(0.0003, currentRegionRef.current.longitudeDelta * 0.5);
        currentRegionRef.current = {
          ...currentRegionRef.current,
          latitudeDelta: newDeltaLat,
          longitudeDelta: newDeltaLng,
        };
        mapRef.current.animateToRegion(currentRegionRef.current, 300);
      },

      zoomOut: () => {
        if (!mapRef.current) return;
        const newDeltaLat = Math.min(0.5, currentRegionRef.current.latitudeDelta * 2);
        const newDeltaLng = Math.min(0.5, currentRegionRef.current.longitudeDelta * 2);
        currentRegionRef.current = {
          ...currentRegionRef.current,
          latitudeDelta: newDeltaLat,
          longitudeDelta: newDeltaLng,
        };
        mapRef.current.animateToRegion(currentRegionRef.current, 300);
      },

      recenter: (coords?: LocationCoords) => {
        if (!mapRef.current) return;
        const target = coords || initialRegion;
        const delta = computeDelta(radiusMeters);
        currentRegionRef.current = {
          latitude: target.latitude,
          longitude: target.longitude,
          latitudeDelta: delta,
          longitudeDelta: delta,
        };
        mapRef.current.animateToRegion(currentRegionRef.current, 400);
      },

      resetNorth: () => {
        if (!mapRef.current) return;
        mapRef.current.animateCamera(
          {
            heading: 0,
            pitch: 0,
          },
          { duration: 300 }
        );
      },
    }));

    const getPinColor = (type: ItemType) => {
      switch (type) {
        case 'trouve':
          return '#018ABE'; // Bleu turquoise FindMe — Objet trouvé
        case 'resolu':
          return '#16A34A'; // Vert émeraude — Objet restitué
        default:
          return '#EA580C'; // Orange vif — Objet perdu
      }
    };

    return (
      <View style={styles.container}>
        <MapView
          ref={mapRef}
          provider={PROVIDER_GOOGLE}
          style={styles.map}
          userInterfaceStyle={isDark ? 'dark' : 'light'}
          initialRegion={{
            latitude: initialRegion.latitude,
            longitude: initialRegion.longitude,
            latitudeDelta: initialDelta,
            longitudeDelta: initialDelta,
          }}
          onRegionChangeComplete={(region) => {
            currentRegionRef.current = region;
          }}
          onPress={onPressMap}
          showsUserLocation
          showsMyLocationButton={false}
          showsCompass
          showsBuildings
          showsIndoors
          toolbarEnabled={false}
          zoomEnabled
          scrollEnabled
          rotateEnabled
          pitchEnabled
        >
          {/* Visual Search Radius Circle in meters */}
          <Circle
            center={{
              latitude: initialRegion.latitude,
              longitude: initialRegion.longitude,
            }}
            radius={radiusMeters}
            strokeColor={colors.primary}
            fillColor={isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(0, 103, 100, 0.14)'}
            strokeWidth={2}
          />

          {items.map((item) => {
            const lat = item.latitude || initialRegion.latitude;
            const lng = item.longitude || initialRegion.longitude;
            const pinColor = getPinColor(item.type);

            return (
              <Marker
                key={`${item.id}-${item.type}`}
                coordinate={{ latitude: lat, longitude: lng }}
                title={item.title}
                description={`${
                  item.type === 'trouve' ? 'Trouvé' : item.type === 'resolu' ? 'Restitué' : 'Perdu'
                } · ${item.location}`}
                pinColor={pinColor}
                onPress={(e) => {
                  e.stopPropagation();
                  onSelectPin(item);
                }}
              />
            );
          })}
        </MapView>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  map: {
    width: '100%',
    height: '100%',
  },
});
