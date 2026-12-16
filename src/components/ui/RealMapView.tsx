import { Platform } from 'react-native';

let MapComponent: any;

if (Platform.OS === 'web') {
  MapComponent = require('./RealMapView.web').RealMapView;
} else {
  MapComponent = require('./RealMapView.native').RealMapView;
}

export const RealMapView = MapComponent;
export type { RealMapViewRef } from './RealMapView.native';
