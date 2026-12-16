import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { BorderRadius, Spacing } from '@/constants/theme';
import { Button, TextField } from '@/components/ui';
import { FindMeLogo } from '@/components/ui/FindMeLogo';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { showAppModal } from '@/context/ModalContext';
import { triggerHaptic } from '@/utils/haptics';
import { api } from '@/services/api';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const { login } = useAuth();
  const { colors } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const validate = (): boolean => {
    const errors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = 'Veuillez saisir votre adresse e-mail.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Adresse e-mail invalide.';
    }

    if (!password) {
      errors.password = 'Veuillez saisir votre mot de passe.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleLogin = async () => {
    if (!validate()) {
      triggerHaptic('medium');
      return;
    }

    setIsSubmitting(true);
    const res = await login(email.trim(), password);
    setIsSubmitting(false);

    if (!res.success) {
      triggerHaptic('medium');
      showAppModal({
        title: 'Connexion refusée',
        message: res.error || 'Identifiants incorrects.',
        icon: 'alert-circle-outline',
      });
      return;
    }

    triggerHaptic('success');
    router.replace('/(tabs)');
  };

  const handleForgotPassword = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      triggerHaptic('medium');
      setFieldErrors((prev) => ({
        ...prev,
        email: "Saisissez d'abord une adresse e-mail valide.",
      }));
      showAppModal({
        title: 'E-mail requis',
        message: "Saisissez votre adresse e-mail dans le champ ci-dessus pour recevoir les instructions de réinitialisation.",
        icon: 'mail-outline',
      });
      return;
    }

    try {
      const res = await api.auth.forgotPassword(trimmedEmail);
      triggerHaptic('success');
      showAppModal({
        title: 'Demande envoyée',
        message: res.message,
        icon: 'checkmark-circle-outline',
      });
    } catch (error: any) {
      triggerHaptic('medium');
      showAppModal({
        title: 'Erreur',
        message: error?.message || 'Impossible de traiter votre demande pour le moment.',
        icon: 'alert-circle-outline',
      });
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.mainContent}>
            {/* Brand Header & Logo */}
            <View style={styles.brandMini}>
              <Text style={[styles.brandWordmark, { color: colors.text }]}>
                FIND <Text style={{ color: colors.primary }}>ME</Text>
              </Text>
              <FindMeLogo size={215} />
            </View>

          {/* Elevated Form Card */}
          <View
            style={[
              styles.formCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.outlineVariant + '55',
              },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>Connexion</Text>
            </View>

            <View style={styles.formFields}>
              <TextField
                label="Adresse e-mail"
                icon="mail-outline"
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
                }}
                placeholder="votre@email.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                error={fieldErrors.email}
              />

              <View>
                <TextField
                  label="Mot de passe"
                  icon="lock-closed-outline"
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                  }}
                  placeholder="••••••••"
                  secureTextEntry={!showPassword}
                  autoComplete="password"
                  textContentType="password"
                  returnKeyType="done"
                  onSubmitEditing={handleLogin}
                  error={fieldErrors.password}
                  rightElement={
                    <TouchableOpacity
                      onPress={() => setShowPassword(!showPassword)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color={colors.textSecondary}
                      />
                    </TouchableOpacity>
                  }
                />

                <TouchableOpacity
                  activeOpacity={0.7}
                  style={styles.forgotBtn}
                  onPress={handleForgotPassword}
                >
                  <Text style={[styles.forgotText, { color: colors.primary }]}>
                    Mot de passe oublié ?
                  </Text>
                </TouchableOpacity>
              </View>

              <Button
                title="Se connecter"
                icon="log-in-outline"
                loading={isSubmitting}
                onPress={handleLogin}
                size="lg"
              />
            </View>
          </View>

          {/* Footer Link */}
          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
              Pas encore de compte ?{' '}
              <Text
                onPress={() => {
                  triggerHaptic('light');
                  router.push('/signup');
                }}
                style={[styles.footerLink, { color: colors.primary }]}
              >
                Créer un compte
              </Text>
            </Text>
          </View>
          </View>

          <Text style={[styles.devSignature, { color: colors.textSecondary + '99' }]}>
            @Icael-dev
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.pageMargin,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
    justifyContent: 'space-between',
  },
  mainContent: {
    flex: 1,
    justifyContent: 'center',
    gap: 0,
  },
  brandMini: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: -12,
    zIndex: 2,
  },
  brandWordmark: {
    fontSize: 34,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }),
    fontStyle: 'italic',
    letterSpacing: 3,
    marginBottom: 12,
  },
  brandLogo: {
    width: 34,
    height: 34,
    borderRadius: BorderRadius.default,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  formCard: {
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    borderWidth: 1,
    gap: Spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  cardHeader: {
    alignItems: 'center',
    gap: 4,
  },
  cardTitle: {
    fontSize: 21,
    fontWeight: '700',
    textAlign: 'center',
  },
  cardSubtitle: {
    fontSize: 13,
    lineHeight: 19,
  },
  formFields: {
    gap: Spacing.md,
  },
  forgotBtn: {
    alignSelf: 'flex-end',
    marginTop: Spacing.xs + 2,
    paddingVertical: 2,
  },
  forgotText: {
    fontSize: 13,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
    marginTop: Spacing.sm,
  },
  footerText: {
    fontSize: 14,
  },
  footerLink: {
    fontWeight: '700',
  },
  devSignature: {
    textAlign: 'center',
    paddingTop: Spacing.sm,
    paddingBottom: 2,
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }),
    fontStyle: 'italic',
    letterSpacing: 0.6,
  },
});
