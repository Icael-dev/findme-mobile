import '@/global.css';
import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#0C1B33',
    background: '#F7F9FB',
    surface: '#F7F9FB',
    card: '#FFFFFF',
    backgroundElement: '#E9EFF4',
    backgroundSelected: '#D6E8EE',
    textSecondary: '#3D4948',
    primary: '#018ABE', // Middle Blue from user photo
    primaryContainer: '#97CADB',
    onPrimary: '#FFFFFF',
    turquoiseSoft: '#D6E8EE', // Ice Blue from photo
    secondary: '#02457A', // Deep Blue from photo
    secondaryContainer: '#97CADB',
    onSecondaryContainer: '#001B48',
    mintSoft: '#D6E8EE',
    tertiary: '#924621',
    tertiaryContainer: '#FFDBCD',
    onTertiaryContainer: '#77320E',
    amberSoft: '#FFF2EC',
    outline: '#6D7A78',
    outlineVariant: '#D5DFDF',
    error: '#BA1A1A',
    errorContainer: '#FFDAD6',
  },
  dark: {
    text: '#D7E3FF',
    background: '#04132B',
    surface: '#04132B',
    card: '#0C1B33',
    backgroundElement: '#112038',
    backgroundSelected: '#1C2A43',
    textSecondary: '#BCC9C7',
    primary: '#018ABE',
    primaryContainer: '#02457A',
    onPrimary: '#FFFFFF',
    turquoiseSoft: '#018ABE33',
    secondary: '#97CADB',
    secondaryContainer: '#02457A',
    onSecondaryContainer: '#D6E8EE',
    mintSoft: '#02457A33',
    tertiary: '#FFB596',
    tertiaryContainer: '#D37950',
    onTertiaryContainer: '#4A1800',
    amberSoft: '#D3795033',
    outline: '#869392',
    outlineVariant: '#3D4948',
    error: '#FFB4AB',
    errorContainer: '#93000A',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  xs: 4,
  sm: 7,
  md: 10,
  lg: 14,
  xl: 18,
  section: 22,
  pageMargin: 16,
  // Backward compatibility
  half: 2,
  one: 4,
  two: 8,
  three: 14,
  four: 18,
  five: 26,
  six: 52,
} as const;

export const BorderRadius = {
  sm: 5,
  default: 7,
  md: 9,
  lg: 11,
  xl: 13,
  full: 9999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
