import React from 'react';
import Svg, { Path, Circle, Polygon } from 'react-native-svg';

interface TabIconProps {
  color: string;
  size?: number;
  focused?: boolean;
}

export const HomeTabIcon: React.FC<TabIconProps> = ({ color, size = 19, focused = false }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3 9.5L12 2.5L21 9.5V20C21 20.5523 20.5523 21 20 21H15V14H9V21H4C3.44772 21 3 20.5523 3 20V9.5Z"
      stroke={color}
      strokeWidth={focused ? 2.2 : 2.0}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);

export const ExploreTabIcon: React.FC<TabIconProps> = ({ color, size = 19, focused = false }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle
      cx="12"
      cy="12"
      r="9.5"
      stroke={color}
      strokeWidth={focused ? 2.2 : 2.0}
      fill="none"
    />
    <Polygon
      points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"
      stroke={color}
      strokeWidth={focused ? 2.2 : 2.0}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);

export const MapTabIcon: React.FC<TabIconProps> = ({ color, size = 19, focused = false }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M1 6V21L8 17L16 21L23 17V2L16 6L8 2L1 6Z"
      stroke={color}
      strokeWidth={focused ? 2.2 : 2.0}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    <Path
      d="M8 2V17M16 6V21"
      stroke={color}
      strokeWidth={focused ? 2.2 : 2.0}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const DeclareTabIcon: React.FC<TabIconProps> = ({ color, size = 19, focused = false }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle
      cx="12"
      cy="12"
      r="9.5"
      stroke={color}
      strokeWidth={focused ? 2.2 : 2.0}
      fill="none"
    />
    <Path
      d="M12 8V16M8 12H16"
      stroke={color}
      strokeWidth={focused ? 2.2 : 2.0}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const ProfileTabIcon: React.FC<TabIconProps> = ({ color, size = 19, focused = false }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M20 21V19C20 16.7909 18.2091 15 16 15H8C5.79086 15 4 16.7909 4 19V21"
      stroke={color}
      strokeWidth={focused ? 2.2 : 2.0}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    <Circle
      cx="12"
      cy="7"
      r="4"
      stroke={color}
      strokeWidth={focused ? 2.2 : 2.0}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);
