import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, Switch, ScrollView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { triggerHaptic } from '@/utils/haptics';
import { ensureLocationPermission } from '@/services/permissions';
import { notifyLocationChanged } from '@/services/location';
import { registerForPushNotificationsAsync } from '@/services/pushNotifications';
import { Button } from './Button';

const CONSENT_STORAGE_KEY = '@findme_gdpr_consent_v1';

export function ConsentModal() {
  const { isDark, colors } = useTheme();
  const { isLoggedIn } = useAuth();
  const [visible, setVisible] = useState(false);
  const [allowLocation, setAllowLocation] = useState(true);
  const [allowNotifications, setAllowNotifications] = useState(true);
  const [allowAnalytics, setAllowAnalytics] = useState(true);
  const [showCustomize, setShowCustomize] = useState(false);

  useEffect(() => {
    if (!isLoggedIn) {
      setVisible(false);
      return;
    }
    checkConsent();
  }, [isLoggedIn]);

  const checkConsent = async () => {
    try {
      const saved = await AsyncStorage.getItem(CONSENT_STORAGE_KEY);
      if (!saved) {
        // Show GDPR Consent modal only AFTER the user is logged in
        setVisible(true);
      }
    } catch (e) {
      // ignore
    }
  };

  const applyPermissionsAfterConsent = async (locEnabled: boolean, notifEnabled: boolean) => {
    if (locEnabled) {
      const locGranted = await ensureLocationPermission();
      await AsyncStorage.setItem('@findme_location_enabled', JSON.stringify(locGranted));
      notifyLocationChanged();
    } else {
      notifyLocationChanged();
    }
    if (notifEnabled) {
      await registerForPushNotificationsAsync();
    }
  };

  const handleAcceptAll = async () => {
    triggerHaptic('success');
    const payload = { allowLocation: true, allowNotifications: true, allowAnalytics: true, date: new Date().toISOString() };
    await AsyncStorage.multiSet([
      [CONSENT_STORAGE_KEY, JSON.stringify(payload)],
      ['@findme_location_enabled', JSON.stringify(true)],
      ['@findme_push_enabled', JSON.stringify(true)],
    ]);
    setVisible(false);
    await applyPermissionsAfterConsent(true, true);
  };

  const handleSaveCustom = async () => {
    triggerHaptic('success');
    const payload = { allowLocation, allowNotifications, allowAnalytics, date: new Date().toISOString() };
    await AsyncStorage.multiSet([
      [CONSENT_STORAGE_KEY, JSON.stringify(payload)],
      ['@findme_location_enabled', JSON.stringify(allowLocation)],
      ['@findme_push_enabled', JSON.stringify(allowNotifications)],
    ]);
    setVisible(false);
    await applyPermissionsAfterConsent(allowLocation, allowNotifications);
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {}}
      statusBarTranslucent
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View
        style={[
          styles.overlay,
          { backgroundColor: isDark ? 'rgba(0, 0, 0, 0.78)' : 'rgba(0, 0, 0, 0.55)' },
        ]}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.outlineVariant + '60' },
          ]}
        >
          <View style={styles.header}>
            <View style={[styles.iconCircle, { backgroundColor: colors.turquoiseSoft }]}>
              <Ionicons name="shield-checkmark" size={28} color={colors.primary} />
            </View>

            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.title, { color: colors.text }]}>Respect de votre vie privée 🛡️</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>FindMe & Protection RGPD</Text>
            </View>
          </View>

          <Text style={[styles.bodyText, { color: colors.textSecondary }]}>
            Pour vous aider à retrouver vos objets et vous notifier quand un voisin vous contacte, FindMe a besoin de votre accord pour la géolocalisation floutée (rayon 500m) et les notifications. Vos coordonnées ne sont jamais vendues.
          </Text>

          {showCustomize && (
            <ScrollView contentContainerStyle={styles.customizeBox}>
              <View style={[styles.optionRow, { backgroundColor: colors.backgroundElement + '55', borderColor: colors.outlineVariant + '40' }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.optionTitle, { color: colors.text }]}>📍 Géolocalisation Floutée (500m)</Text>
                  <Text style={[styles.optionSub, { color: colors.textSecondary }]}>Positionne vos annonces sur la carte</Text>
                </View>
                <Switch
                  value={allowLocation}
                  onValueChange={setAllowLocation}
                  trackColor={{ false: colors.outlineVariant, true: colors.primary }}
                  thumbColor={colors.card}
                />
              </View>

              <View style={[styles.optionRow, { backgroundColor: colors.backgroundElement + '55', borderColor: colors.outlineVariant + '40' }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.optionTitle, { color: colors.text }]}>🔔 Notifications Instantanées</Text>
                  <Text style={[styles.optionSub, { color: colors.textSecondary }]}>Alerte quand un objet est retrouvé</Text>
                </View>
                <Switch
                  value={allowNotifications}
                  onValueChange={setAllowNotifications}
                  trackColor={{ false: colors.outlineVariant, true: colors.primary }}
                  thumbColor={colors.card}
                />
              </View>

              <View style={[styles.optionRow, { backgroundColor: colors.backgroundElement + '55', borderColor: colors.outlineVariant + '40' }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.optionTitle, { color: colors.text }]}>📊 Amélioration de l'application</Text>
                  <Text style={[styles.optionSub, { color: colors.textSecondary }]}>Statistiques de performance anonymes</Text>
                </View>
                <Switch
                  value={allowAnalytics}
                  onValueChange={setAllowAnalytics}
                  trackColor={{ false: colors.outlineVariant, true: colors.primary }}
                  thumbColor={colors.card}
                />
              </View>
            </ScrollView>
          )}

          <View style={styles.actionsGroup}>
            <Button
              title={showCustomize ? 'Enregistrer mes choix' : 'Accepter & Continuer'}
              onPress={showCustomize ? handleSaveCustom : handleAcceptAll}
              size="lg"
            />

            {!showCustomize && (
              <Button
                title="Personnaliser mes choix"
                variant="ghost"
                onPress={() => {
                  triggerHaptic('light');
                  setShowCustomize(true);
                }}
                size="md"
              />
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.pageMargin,
  },
  card: {
    width: '100%',
    maxHeight: '85%',
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    gap: Spacing.md,
    borderWidth: 1,
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 19,
  },
  customizeBox: {
    gap: Spacing.xs,
    paddingVertical: Spacing.xs,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    borderRadius: BorderRadius.default,
    borderWidth: 1,
  },
  optionTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  optionSub: {
    fontSize: 11,
  },
  actionsGroup: {
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
});
