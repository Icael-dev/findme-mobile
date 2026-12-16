import React, { useEffect, useRef } from 'react';
import { Animated, View, ViewStyle, StyleProp, StyleSheet } from 'react-native';
import { BorderRadius, Spacing } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';

interface SkeletonProps {
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  width = '100%',
  height = 20,
  borderRadius = BorderRadius.sm,
  style,
}) => {
  const { colors, isDark } = useTheme();
  const opacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.78,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.35,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          opacity,
          backgroundColor: isDark ? colors.outlineVariant + '55' : colors.outlineVariant + '85',
        },
        style,
      ]}
    />
  );
};

export function ItemCardSkeletonGrid({ count = 4 }: { count?: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.grid}>
      {Array.from({ length: count }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.itemCard,
            { backgroundColor: colors.card, borderColor: colors.outlineVariant + '50' },
          ]}
        >
          <Skeleton width="100%" height={116} borderRadius={BorderRadius.sm} />
          <View style={styles.itemCardBody}>
            <Skeleton width="78%" height={15} borderRadius={BorderRadius.sm} />
            <Skeleton width="55%" height={12} borderRadius={BorderRadius.sm} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function ListRowSkeleton({
  count = 4,
  showThumb = false,
}: {
  count?: number;
  showThumb?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.listStack}>
      {Array.from({ length: count }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.listCard,
            { backgroundColor: colors.card, borderColor: colors.outlineVariant + '50' },
          ]}
        >
          <Skeleton width={48} height={48} borderRadius={24} />
          <View style={styles.listTextCol}>
            <Skeleton width="62%" height={14} borderRadius={BorderRadius.sm} />
            <Skeleton width="88%" height={12} borderRadius={BorderRadius.sm} />
            {showThumb && <Skeleton width="45%" height={11} borderRadius={BorderRadius.sm} />}
          </View>
          {showThumb && <Skeleton width={46} height={46} borderRadius={BorderRadius.default} />}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: Spacing.md,
  },
  itemCard: {
    width: '48%',
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    borderWidth: 1,
    gap: Spacing.sm,
  },
  itemCardBody: {
    paddingHorizontal: Spacing.xs,
    paddingBottom: Spacing.xs,
    gap: 6,
  },
  listStack: {
    gap: 10,
  },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderRadius: BorderRadius.default,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderWidth: 1,
  },
  listTextCol: {
    flex: 1,
    gap: 7,
  },
});
