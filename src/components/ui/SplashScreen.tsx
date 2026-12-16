import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Platform } from 'react-native';
import Svg, {
  Path,
  Rect,
  Circle,
  Ellipse,
  Line,
  G,
  Text as SvgText,
} from 'react-native-svg';
import { useTheme } from '@/context/ThemeContext';

interface SplashScreenProps {
  onFinish?: () => void;
}

export const CustomSplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const { isDark } = useTheme();
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const riseAnim = useRef(new Animated.Value(12)).current;
  const scaleAnim = useRef(new Animated.Value(0.96)).current;
  const footerRiseAnim = useRef(new Animated.Value(6)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(riseAnim, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(footerRiseAnim, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }).start(() => {
        if (onFinish) onFinish();
      });
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  const bgColor = isDark ? '#04132B' : '#FFFFFF';
  const poleColor = isDark ? '#63D8D3' : '#006764';
  const pinDotColor = isDark ? '#63D8D3' : '#15A19C';
  const topSignBg = isDark ? '#0C1B33' : '#FFFFFF';
  const topSignStroke = isDark ? '#63D8D3' : '#006764';
  const topSignTextColor = isDark ? '#D7E3FF' : '#0C1B33';

  const bottomSignBg = isDark ? '#112038' : '#E7F9F1';
  const bottomSignStroke = isDark ? '#4EDEA3' : '#006C49';
  const bottomSignTextColor = isDark ? '#4EDEA3' : '#005236';
  const footerTextColor = isDark ? '#BCC9C7' : '#3D4948';

  return (
    <Animated.View style={[styles.container, { backgroundColor: bgColor, opacity: fadeAnim }]}>
      {/* Top Breathing Space */}
      <View style={styles.topSpace} />

      {/* Centered Hero Signpost Illustration */}
      <View style={styles.centerContainer}>
        <Animated.View
          style={{
            transform: [{ translateY: riseAnim }, { scale: scaleAnim }],
          }}
        >
          <Svg width="260" height="236" viewBox="0 0 260 236" fill="none">
            {/* Ground shadow */}
            <Ellipse cx="130" cy="214" rx="46" ry="7" fill={poleColor} fillOpacity={isDark ? '0.25' : '0.12'} />

            {/* Vertical Signpost */}
            <Line x1="130" y1="42" x2="130" y2="210" stroke={poleColor} strokeWidth="6" strokeLinecap="round" />

            {/* Top Finial: FindMe Location Pin */}
            <Path
              d="M130 10C121.163 10 114 17.1634 114 26C114 35.8 126.9 48.2 128.8 50.1C129.46 50.74 130.54 50.74 131.2 50.1C133.1 48.2 146 35.8 146 26C146 17.1634 138.837 10 130 10Z"
              fill={poleColor}
            />
            <Circle cx="130" cy="26" r="6" fill={isDark ? '#04132B' : '#FFFFFF'} />
            <Circle cx="130" cy="26" r="2.8" fill={pinDotColor} />

            {/* Top Sign: PERDU (pointing right) */}
            <G transform="rotate(-6, 130, 86)">
              {/* Shadow */}
              <Path
                d="M52 60C52 56.6863 54.6863 54 58 54H180.2C182.05 54 183.8 54.86 184.93 56.33L210 86L184.93 115.67C183.8 117.14 182.05 118 180.2 118H58C54.6863 118 52 115.314 52 112V60Z"
                fill="#000000"
                fillOpacity="0.2"
                transform="translate(2, 5)"
              />
              {/* Main Arrow */}
              <Path
                d="M52 60C52 56.6863 54.6863 54 58 54H180.2C182.05 54 183.8 54.86 184.93 56.33L210 86L184.93 115.67C183.8 117.14 182.05 118 180.2 118H58C54.6863 118 52 115.314 52 112V60Z"
                fill={topSignBg}
                stroke={topSignStroke}
                strokeWidth="3"
              />
              <Circle cx="76" cy="86" r="7" fill={isDark ? '#581E00' : '#FFF2EC'} />
              <Circle cx="76" cy="86" r="3.5" fill={isDark ? '#FFB596' : '#924621'} />
              <SvgText
                x="136"
                y="93"
                textAnchor="middle"
                fill={topSignTextColor}
                fontSize="22"
                fontWeight="700"
                letterSpacing="1.2"
              >
                PERDU
              </SvgText>
            </G>

            {/* Bottom Sign: TROUVÉ (pointing left) */}
            <G transform="rotate(5, 130, 154)">
              {/* Shadow */}
              <Path
                d="M208 128C208 124.686 205.314 122 202 122H79.8C77.95 122 76.2 122.86 75.07 124.33L50 154L75.07 183.67C76.2 185.14 77.95 186 79.8 186H202C205.314 186 208 183.314 208 180V128Z"
                fill="#000000"
                fillOpacity="0.2"
                transform="translate(2, 5)"
              />
              {/* Main Arrow */}
              <Path
                d="M208 128C208 124.686 205.314 122 202 122H79.8C77.95 122 76.2 122.86 75.07 124.33L50 154L75.07 183.67C76.2 185.14 77.95 186 79.8 186H202C205.314 186 208 183.314 208 180V128Z"
                fill={bottomSignBg}
                stroke={bottomSignStroke}
                strokeWidth="3"
              />
              <Circle cx="182" cy="154" r="7" fill={isDark ? '#003824' : '#6CF8BB'} />
              <Path
                d="M178.8 154L181 156.2L185.4 151.8"
                stroke={bottomSignTextColor}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <SvgText
                x="122"
                y="161"
                textAnchor="middle"
                fill={bottomSignTextColor}
                fontSize="21"
                fontWeight="700"
                letterSpacing="1"
              >
                TROUVÉ
              </SvgText>
            </G>
          </Svg>
        </Animated.View>
      </View>

      {/* Bottom Developer Signature (@Icael-dev) with Serif Typography distinction for I vs l */}
      <Animated.View
        style={[
          styles.footerContainer,
          { transform: [{ translateY: footerRiseAnim }] },
        ]}
      >
        <Text style={[styles.footerSignatureText, { color: footerTextColor }]}>@Icael-dev</Text>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 32,
    zIndex: 99999,
  },
  topSpace: {
    height: 40,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerContainer: {
    paddingBottom: 16,
    alignItems: 'center',
  },
  footerSignatureText: {
    fontSize: 17,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }),
    fontStyle: 'italic',
    letterSpacing: 0.8,
  },
});
