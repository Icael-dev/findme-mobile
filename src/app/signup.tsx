import React, { useState, useMemo } from 'react';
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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface PasswordStrength {
  score: 0 | 1 | 2 | 3;
  label: string;
  color: string;
}

export default function SignupScreen() {
  const { signup } = useAuth();
  const { colors } = useTheme();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});

  const passwordStrength = useMemo<PasswordStrength>(() => {
    if (!password) {
      return { score: 0, label: '', color: colors.outlineVariant };
    }
    let points = 0;
    if (password.length >= 8) points++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) points++;
    if (/[0-9]/.test(password) || /[^A-Za-z0-9]/.test(password)) points++;

    if (password.length < 8 || points <= 1) {
      return { score: 1, label: 'Faible (8 caractères min.)', color: colors.error };
    }
    if (points === 2) {
      return { score: 2, label: 'Moyen', color: '#F59E0B' };
    }
    return { score: 3, label: 'Fort', color: '#16A34A' };
  }, [password, colors.error, colors.outlineVariant]);

  const validate = (): boolean => {
    const errors: typeof fieldErrors = {};
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || trimmedName.length < 2) {
      errors.name = 'Veuillez saisir votre nom complet (2 caractères min.).';
    }

    if (!trimmedEmail) {
      errors.email = 'Veuillez saisir votre adresse e-mail.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Adresse e-mail invalide.';
    }

    if (!password) {
      errors.password = 'Veuillez choisir un mot de passe.';
    } else if (password.length < 8) {
      errors.password = 'Le mot de passe doit contenir au moins 8 caractères.';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Veuillez confirmer votre mot de passe.';
    } else if (confirmPassword !== password) {
      errors.confirmPassword = 'Les mots de passe ne correspondent pas.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSignup = async () => {
    if (!validate()) {
      triggerHaptic('medium');
      return;
    }

    setIsSubmitting(true);
    const res = await signup(name.trim(), email.trim(), password);
    setIsSubmitting(false);

    if (!res.success) {
      triggerHaptic('medium');
      showAppModal({
        title: "Erreur d'inscription",
        message: res.error || 'Impossible de créer votre compte.',
        icon: 'alert-circle-outline',
      });
      return;
    }

    triggerHaptic('success');
    router.replace('/(tabs)');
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

          {/* Elevated Signup Card */}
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
              <Text style={[styles.cardTitle, { color: colors.text }]}>Créer un compte</Text>
            </View>

            <View style={styles.formFields}>
              <TextField
                label="Nom complet"
                icon="person-outline"
                value={name}
                onChangeText={(text) => {
                  setName(text);
                  if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
                }}
                placeholder="Votre nom complet"
                autoCapitalize="words"
                autoComplete="name"
                textContentType="name"
                returnKeyType="next"
                error={fieldErrors.name}
              />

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
                  placeholder="8 caractères minimum"
                  secureTextEntry={!showPassword}
                  autoComplete="new-password"
                  textContentType="newPassword"
                  returnKeyType="next"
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

                {/* Visual Password Strength Meter */}
                {password.length > 0 && (
                  <View style={styles.strengthContainer}>
                    <View style={styles.strengthBarsRow}>
                      {[1, 2, 3].map((step) => (
                        <View
                          key={step}
                          style={[
                            styles.strengthBar,
                            {
                              backgroundColor:
                                passwordStrength.score >= step
                                  ? passwordStrength.color
                                  : colors.outlineVariant + '55',
                            },
                          ]}
                        />
                      ))}
                    </View>
                    <Text style={[styles.strengthLabel, { color: passwordStrength.color }]}>
                      {passwordStrength.label}
                    </Text>
                  </View>
                )}
              </View>

              <TextField
                label="Confirmer le mot de passe"
                icon="shield-checkmark-outline"
                value={confirmPassword}
                onChangeText={(text) => {
                  setConfirmPassword(text);
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((p) => ({ ...p, confirmPassword: undefined }));
                  }
                }}
                placeholder="Répétez votre mot de passe"
                secureTextEntry={!showConfirmPassword}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="done"
                onSubmitEditing={handleSignup}
                error={fieldErrors.confirmPassword}
                rightElement={
                  <TouchableOpacity
                    onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons
                      name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={colors.textSecondary}
                    />
                  </TouchableOpacity>
                }
              />

              <Button
                title="Créer mon compte"
                icon="person-add-outline"
                loading={isSubmitting}
                onPress={handleSignup}
                size="lg"
                style={{ marginTop: Spacing.xs }}
              />
            </View>
          </View>

          {/* Footer Link */}
          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
              Déjà inscrit ?{' '}
              <Text
                onPress={() => {
                  triggerHaptic('light');
                  router.replace('/login');
                }}
                style={[styles.footerLink, { color: colors.primary }]}
              >
                Se connecter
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
    paddingTop: Spacing.md,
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
    width: 30,
    height: 30,
    borderRadius: BorderRadius.sm,
  },
  brandMiniText: {
    fontSize: 18,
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
  strengthContainer: {
    marginTop: Spacing.xs + 2,
    gap: 4,
  },
  strengthBarsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: 99,
  },
  strengthLabel: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'right',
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
