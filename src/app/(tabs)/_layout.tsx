import React, { useState, useEffect } from 'react';
import { Tabs, router } from 'expo-router';
import { View, Text, StyleSheet, TouchableOpacity, Keyboard, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';
import { triggerHaptic } from '@/utils/haptics';
import {
  HomeTabIcon,
  ExploreTabIcon,
  MapTabIcon,
  DeclareTabIcon,
  ProfileTabIcon,
} from '@/components/ui/TabIcons';

interface CustomTabBarProps {
  state: {
    index: number;
    routes: Array<{ key: string; name: string }>;
  };
  descriptors: Record<string, { options: any }>;
  navigation?: {
    emit?: (arg: any) => any;
    navigate?: (name: string) => void;
  };
}

function CustomDynamicTabBar({ state, descriptors, navigation }: CustomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const showSub = Keyboard.addListener('keyboardDidShow', () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setIsKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  if (isKeyboardVisible) {
    return null;
  }

  const bottomInset = Math.max(insets.bottom, 12);
  const barHeight = 68 + bottomInset;

  const getTabIcon = (routeName: string, color: string, focused: boolean) => {
    switch (routeName) {
      case 'index':
        return <HomeTabIcon color={color} focused={focused} size={21} />;
      case 'explore':
        return <ExploreTabIcon color={color} focused={focused} size={21} />;
      case 'map':
        return <MapTabIcon color={color} focused={focused} size={21} />;
      case 'declare':
        return <DeclareTabIcon color={color} focused={focused} size={21} />;
      case 'profile':
        return <ProfileTabIcon color={color} focused={focused} size={21} />;
      default:
        return <HomeTabIcon color={color} focused={focused} size={21} />;
    }
  };

  return (
    <View style={{ backgroundColor: colors.card, width: '100%' }}>
      <View
        style={[
          styles.bottomBarContainer,
          {
            height: barHeight,
            paddingBottom: bottomInset,
            backgroundColor: colors.card,
            borderTopColor: colors.outlineVariant + '40',
          },
        ]}
      >
        <View style={styles.pillsRow}>
          {state.routes.map((route: { key: string; name: string }, index: number) => {
            const { options } = descriptors[route.key];
            const isFocused = state.index === index;

            const label =
              options.tabBarLabel !== undefined
                ? (options.tabBarLabel as string)
                : options.title !== undefined
                ? options.title
                : route.name;

            const onPress = () => {
              triggerHaptic('selection');
              let isPrevented = false;

              if (navigation && typeof navigation.emit === 'function') {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (event && event.defaultPrevented) {
                  isPrevented = true;
                }
              }

              if (!isFocused && !isPrevented) {
                if (navigation && typeof navigation.navigate === 'function') {
                  navigation.navigate(route.name);
                } else {
                  const targetRoute = route.name === 'index' ? '/(tabs)' : `/(tabs)/${route.name}`;
                  router.push(targetRoute as any);
                }
              }
            };

            return (
              <TouchableOpacity
                key={route.key}
                activeOpacity={0.75}
                onPress={onPress}
                hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel || label}
                style={[styles.tabTouchArea, isFocused && styles.tabTouchAreaActive]}
              >
                <View
                  key={`${route.key}-${isFocused ? 'active' : 'idle'}`}
                  style={[
                    styles.tabItem,
                    {
                      backgroundColor: isFocused ? colors.primary : 'transparent',
                      borderRadius: 22,
                    },
                    isFocused ? styles.tabItemActive : styles.tabItemInactive,
                  ]}
                >
                  {getTabIcon(
                    route.name,
                    isFocused ? '#FFFFFF' : colors.textSecondary,
                    isFocused
                  )}

                  {/* Show text label ONLY when active */}
                  {isFocused && (
                    <Text style={styles.tabLabelActive} numberOfLines={1}>
                      {label}
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export default function TabLayout() {
  const { colors } = useTheme();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Tabs
        tabBar={(props: any) => <CustomDynamicTabBar {...props} />}
        screenOptions={{
          headerShown: false,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Accueil',
          }}
        />
        <Tabs.Screen
          name="explore"
          options={{
            title: 'Explorer',
          }}
        />
        <Tabs.Screen
          name="map"
          options={{
            title: 'Carte',
          }}
        />
        <Tabs.Screen
          name="declare"
          options={{
            title: 'Déclarer',
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profil',
          }}
        />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  bottomBarContainer: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: Colors.light.outlineVariant + '50',
    paddingTop: 6,
    paddingHorizontal: Spacing.sm,
    shadowColor: '#0C1B33',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 8,
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    height: 56,
  },
  tabTouchArea: {
    flex: 1,
    height: '100%',
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabTouchAreaActive: {
    flex: 1.65,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
  },
  tabItemActive: {
    paddingHorizontal: 16,
    gap: 6,
  },
  tabItemInactive: {
    paddingHorizontal: 14,
  },
  tabLabelActive: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
});
