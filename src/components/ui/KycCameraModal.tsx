import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView } from 'expo-camera';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing } from '@/constants/theme';
import { triggerHaptic } from '@/utils/haptics';

export type KycCaptureMode = 'cni_front' | 'cni_back' | 'passport' | 'selfie';

interface KycCameraModalProps {
  visible: boolean;
  mode: KycCaptureMode;
  onClose: () => void;
  onCapture: (uri: string) => void;
}

const MODE_CONFIG: Record<
  KycCaptureMode,
  {
    facing: 'front' | 'back';
    title: string;
    subtitle: string;
    badge: string;
  }
> = {
  cni_front: {
    facing: 'back',
    title: 'CNI — Face avant (Recto)',
    subtitle: "Placez le recto de votre carte d'identité dans le cadre, bien à plat et lisible.",
    badge: 'RECTO',
  },
  cni_back: {
    facing: 'back',
    title: 'CNI — Face arrière (Verso)',
    subtitle: "Retournez votre carte d'identité et cadrez le verso de façon nette.",
    badge: 'VERSO',
  },
  passport: {
    facing: 'back',
    title: "Passeport — Page d'identité",
    subtitle: 'Ouvrez votre passeport à la page photo et cadrez-la entièrement.',
    badge: 'PASSEPORT',
  },
  selfie: {
    facing: 'front',
    title: 'Selfie en direct',
    subtitle: "Centrez votre visage dans l'ovale, sans lunettes de soleil et bien éclairé.",
    badge: 'CAMÉRA FRONTALE',
  },
};

export function KycCameraModal({ visible, mode, onClose, onCapture }: KycCameraModalProps) {
  const cameraRef = useRef<CameraView>(null);
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const config = MODE_CONFIG[mode];
  const isSelfie = mode === 'selfie';

  useEffect(() => {
    if (visible) {
      setCapturedUri(null);
      setIsCapturing(false);
      setTorchOn(false);
    }
  }, [visible, mode]);

  const handleTakePhoto = async () => {
    if (!cameraRef.current || isCapturing) return;
    setIsCapturing(true);
    triggerHaptic('medium');
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.85,
      });
      if (photo?.uri) {
        setCapturedUri(photo.uri);
      }
    } catch {
      // keep camera open so user can retry
    } finally {
      setIsCapturing(false);
    }
  };

  const handleConfirm = () => {
    if (!capturedUri) return;
    triggerHaptic('success');
    onCapture(capturedUri);
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.root}>
        {capturedUri ? (
          <SafeAreaView style={styles.previewContainer}>
            <View style={styles.topBar}>
              <TouchableOpacity activeOpacity={0.8} onPress={onClose} style={styles.circleBtn}>
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.topTitle}>Vérifier la photo</Text>
              <View style={{ width: 40 }} />
            </View>

            <View style={styles.previewImageWrap}>
              <Image
                source={{ uri: capturedUri }}
                style={[styles.previewImage, isSelfie && styles.previewSelfieImage]}
                contentFit="contain"
              />
              <Text style={styles.previewHint}>
                {isSelfie
                  ? 'Assurez-vous que votre visage est net et entièrement visible.'
                  : 'Vérifiez que toutes les informations de la pièce sont nettes et lisibles.'}
              </Text>
            </View>

            <View style={styles.previewActions}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  triggerHaptic('light');
                  setCapturedUri(null);
                }}
                style={styles.retakeBtn}
              >
                <Ionicons name="refresh-outline" size={18} color="#FFFFFF" />
                <Text style={styles.retakeBtnText}>Reprendre</Text>
              </TouchableOpacity>

              <TouchableOpacity activeOpacity={0.85} onPress={handleConfirm} style={styles.confirmBtn}>
                <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                <Text style={styles.confirmBtnText}>Utiliser cette photo</Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        ) : (
          <View style={styles.cameraContainer}>
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              facing={config.facing}
              enableTorch={!isSelfie && torchOn}
            />

            <SafeAreaView style={styles.overlay} pointerEvents="box-none">
              {/* Top Controls */}
              <View style={styles.topBar}>
                <TouchableOpacity activeOpacity={0.8} onPress={onClose} style={styles.circleBtn}>
                  <Ionicons name="close" size={22} color="#FFFFFF" />
                </TouchableOpacity>

                <View style={styles.badgePill}>
                  <Ionicons
                    name={isSelfie ? 'person-circle-outline' : 'card-outline'}
                    size={14}
                    color="#FFFFFF"
                  />
                  <Text style={styles.badgeText}>{config.badge}</Text>
                </View>

                {!isSelfie ? (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      triggerHaptic('selection');
                      setTorchOn((v) => !v);
                    }}
                    style={[styles.circleBtn, torchOn && styles.circleBtnActive]}
                  >
                    <Ionicons name={torchOn ? 'flash' : 'flash-outline'} size={20} color="#FFFFFF" />
                  </TouchableOpacity>
                ) : (
                  <View style={{ width: 40 }} />
                )}
              </View>

              {/* Center Frame Guide */}
              <View style={styles.guideSection} pointerEvents="none">
                <Text style={styles.guideTitle}>{config.title}</Text>
                <Text style={styles.guideSubtitle}>{config.subtitle}</Text>

                {isSelfie ? (
                  <View style={styles.selfieOval} />
                ) : (
                  <View
                    style={[
                      styles.cardFrame,
                      mode === 'passport' && { aspectRatio: 1.42 },
                    ]}
                  >
                    <View style={[styles.corner, styles.cornerTL]} />
                    <View style={[styles.corner, styles.cornerTR]} />
                    <View style={[styles.corner, styles.cornerBL]} />
                    <View style={[styles.corner, styles.cornerBR]} />
                  </View>
                )}
              </View>

              {/* Bottom Shutter */}
              <View style={styles.bottomControls}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  disabled={isCapturing}
                  onPress={handleTakePhoto}
                  style={styles.shutterOuter}
                >
                  <View style={styles.shutterInner}>
                    {isCapturing ? (
                      <ActivityIndicator color={Colors.light.primary} />
                    ) : (
                      <Ionicons name="camera" size={26} color={Colors.light.primary} />
                    )}
                  </View>
                </TouchableOpacity>
                <Text style={styles.shutterHint}>Appuyez pour capturer</Text>
              </View>
            </SafeAreaView>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#060B12',
  },
  cameraContainer: {
    flex: 1,
    position: 'relative',
  },
  overlay: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.pageMargin,
    paddingBottom: Spacing.xl,
    backgroundColor: 'rgba(6, 11, 18, 0.32)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.sm,
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleBtnActive: {
    backgroundColor: Colors.light.primary,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(1, 138, 190, 0.85)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.default,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  guideSection: {
    alignItems: 'center',
    gap: Spacing.md,
  },
  guideTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  guideSubtitle: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.88)',
    textAlign: 'center',
    paddingHorizontal: Spacing.lg,
    lineHeight: 18,
  },
  selfieOval: {
    width: 240,
    height: 310,
    borderRadius: 155,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    borderStyle: 'dashed',
    marginTop: Spacing.sm,
  },
  cardFrame: {
    width: '92%',
    aspectRatio: 1.58,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.75)',
    marginTop: Spacing.sm,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderColor: '#38BDF8',
  },
  cornerTL: {
    top: -2,
    left: -2,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: BorderRadius.lg,
  },
  cornerTR: {
    top: -2,
    right: -2,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: BorderRadius.lg,
  },
  cornerBL: {
    bottom: -2,
    left: -2,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: BorderRadius.lg,
  },
  cornerBR: {
    bottom: -2,
    right: -2,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: BorderRadius.lg,
  },
  bottomControls: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  shutterOuter: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  shutterInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterHint: {
    fontSize: 12.5,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '600',
  },
  previewContainer: {
    flex: 1,
    paddingHorizontal: Spacing.pageMargin,
    paddingBottom: Spacing.xl,
    justifyContent: 'space-between',
  },
  previewImageWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.lg,
  },
  previewImage: {
    width: '100%',
    height: '78%',
    borderRadius: BorderRadius.lg,
    backgroundColor: '#111827',
  },
  previewSelfieImage: {
    borderRadius: BorderRadius.xl,
  },
  previewHint: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.82)',
    textAlign: 'center',
    paddingHorizontal: Spacing.md,
  },
  previewActions: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  retakeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: BorderRadius.default,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  retakeBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  confirmBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.primary,
  },
  confirmBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
