import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Modal,
  TextInput,
  Linking,
  AppState,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { Header } from '@/components/ui/Header';
import { Button, TextField } from '@/components/ui';
import { KycCameraModal, KycCaptureMode } from '@/components/ui/KycCameraModal';
import { ListRowSkeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { triggerHaptic, setHapticsEnabledGlobal } from '@/utils/haptics';
import { notifyLocationChanged, requestLocationPermissionWithSettings } from '@/services/location';
import {
  getNotificationsModule,
  registerForPushNotificationsAsync,
  unregisterPushNotificationsAsync,
} from '@/services/pushNotifications';
import {
  ensureCameraPermission,
  ensureLocationPermission,
  ensureNotificationPermission,
} from '@/services/permissions';
import { showAppModal } from '@/context/ModalContext';
import { api } from '@/services/api';
import { UserSession } from '@/types';

export default function SettingsScreen() {
  const { user, logout, updateProfile, refreshUser } = useAuth();
  const { themeMode, setThemeMode, colors } = useTheme();
  const [pushEnabled, setPushEnabled] = useState(true);
  const [locationEnabled, setLocationEnabled] = useState(true);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const pendingLocationEnableRef = useRef(false);
  const pendingPushEnableRef = useRef(false);

  // Modals state
  const [showPersonalInfoModal, setShowPersonalInfoModal] = useState(false);
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [showIdentityModal, setShowIdentityModal] = useState(false);
  const [showFaqModal, setShowFaqModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [showDevicesModal, setShowDevicesModal] = useState(false);
  const [showThemeModal, setShowThemeModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);

  // Form states for Personal Info (100% from real user DB profile)
  const [nameInput, setNameInput] = useState(user?.name || '');
  const [emailInput, setEmailInput] = useState(user?.email || '');
  const [phoneInput, setPhoneInput] = useState(user?.phone || '');
  const [locationInput, setLocationInput] = useState(user?.location || '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Form states for Password & Security
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [deletePasswordInput, setDeletePasswordInput] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  // Real Sanctum Sessions
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);

  // Identity Verification State (from Laravel BDD)
  const [verificationStep, setVerificationStep] = useState<'level1' | 'level2'>('level2');
  const [otpCodeInput, setOtpCodeInput] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isLevel1Done, setIsLevel1Done] = useState(Boolean(user?.phone));
  const [isLevel2Done, setIsLevel2Done] = useState(user?.isVerified ?? false);
  const [verificationStatus, setVerificationStatus] = useState<string | null>(null);
  const [verificationRejectionReason, setVerificationRejectionReason] = useState<string | null>(null);
  const [documentType, setDocumentType] = useState<'cni' | 'passport'>('cni');
  const [idPhotoUri, setIdPhotoUri] = useState<string | null>(null);
  const [idBackPhotoUri, setIdBackPhotoUri] = useState<string | null>(null);
  const [selfiePhotoUri, setSelfiePhotoUri] = useState<string | null>(null);
  const [kycCameraMode, setKycCameraMode] = useState<KycCaptureMode | null>(null);
  const [isSubmittingIdentity, setIsSubmittingIdentity] = useState(false);

  // Support Message state
  const [supportMessage, setSupportMessage] = useState('');
  const [isSendingSupport, setIsSendingSupport] = useState(false);

  useEffect(() => {
    if (user) {
      setNameInput(user.name || '');
      setEmailInput(user.email || '');
      setPhoneInput(user.phone || '');
      setLocationInput(user.location || '');
      setIsLevel1Done(Boolean(user.phone));
      setIsLevel2Done(Boolean(user.isVerified));
    }
  }, [user]);

  useEffect(() => {
    const syncPreferencesAndOsPermissions = async () => {
      try {
        const entries = await AsyncStorage.multiGet([
          '@findme_push_enabled',
          '@findme_location_enabled',
          '@findme_haptics_enabled',
        ]);

        let savedPush = true;
        let savedLocation = true;

        for (const [key, val] of entries) {
          if (val !== null) {
            const parsed = Boolean(JSON.parse(val));
            if (key === '@findme_push_enabled') savedPush = parsed;
            if (key === '@findme_location_enabled') savedLocation = parsed;
            if (key === '@findme_haptics_enabled') {
              setHapticsEnabled(parsed);
              setHapticsEnabledGlobal(parsed);
            }
          }
        }

        if (Platform.OS !== 'web') {
          const Notifications = getNotificationsModule();
          const [notifPerm, locPerm, gpsHardwareOn] = await Promise.all([
            Notifications
              ? Notifications.getPermissionsAsync().catch(() => ({ status: 'granted' }))
              : Promise.resolve({ status: 'granted' }),
            Location.getForegroundPermissionsAsync().catch(() => ({ status: 'undetermined' })),
            Location.hasServicesEnabledAsync().catch(() => false),
          ]);

          const osLocationReady = locPerm.status === 'granted' && gpsHardwareOn;
          const osNotifReady = notifPerm.status === 'granted';

          // If user just came back from OS Settings after enabling GPS or Push, auto-enable immediately
          if (pendingLocationEnableRef.current && osLocationReady) {
            pendingLocationEnableRef.current = false;
            savedLocation = true;
            await AsyncStorage.setItem('@findme_location_enabled', JSON.stringify(true));
            notifyLocationChanged();
          }
          if (pendingPushEnableRef.current && osNotifReady) {
            pendingPushEnableRef.current = false;
            savedPush = true;
            await AsyncStorage.setItem('@findme_push_enabled', JSON.stringify(true));
            registerForPushNotificationsAsync().catch(() => {});
          }

          setPushEnabled(savedPush && osNotifReady);
          setLocationEnabled(savedLocation && osLocationReady);
        } else {
          setPushEnabled(savedPush);
          setLocationEnabled(savedLocation);
        }
      } catch {
        // ignore
      }
    };

    syncPreferencesAndOsPermissions();

    // Re-sync switches if user comes back from phone Settings
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncPreferencesAndOsPermissions();
      }
    });

    // Fetch real identity verification status from PostgreSQL
    api.user
      .getIdentityVerification()
      .then((res) => {
        setIsLevel2Done(Boolean(res.is_verified));
        setVerificationStatus(res.verification?.status || null);
        setVerificationRejectionReason(res.verification?.rejection_reason || null);
      })
      .catch(() => {});

    return () => appStateSub.remove();
  }, []);

  useEffect(() => {
    if (!showDevicesModal) return;
    setIsLoadingSessions(true);
    api.auth
      .getSessions()
      .then((data) => setSessions(data))
      .catch(() => {})
      .finally(() => setIsLoadingSessions(false));
  }, [showDevicesModal]);

  // FAQ Expandable state
  const [expandedFaqIndex, setExpandedFaqIndex] = useState<number | null>(0);

  const faqItems = [
    {
      q: "Comment déclarer un objet perdu ou trouvé ?",
      a: "Rendez-vous sur l'onglet Déclarer (+), indiquez le nom, la catégorie, le lieu approximatif et une photo. Votre annonce sera immédiatement géolocalisée et publiée."
    },
    {
      q: "Comment fonctionne le périmètre de 500m (Confidentialité) ?",
      a: "Pour préserver votre vie privée et la sécurité de votre domicile, l'emplacement exact de votre annonce est masqué sous un cercle d'approximation de 500m."
    },
    {
      q: "Comment fonctionne la vérification d'identité à 2 niveaux ?",
      a: "Le Niveau 1 (Code SMS OTP à 6 chiffres) certifie votre numéro de téléphone. Le Niveau 2 (Photo CNI/Passeport + Selfie) valide votre identité officielle pour obtenir le macaron Membre Certifié."
    },
    {
      q: "Comment contacter un autre membre en sécurité ?",
      a: "Sur la fiche d'un objet, cliquez sur le bouton Contacter. Un fil de discussion s'ouvre. Si l'annonce comporte une question anti-fraude, répondez d'abord à la question de propriété."
    }
  ];

  const handleSavePersonalInfo = async () => {
    if (!nameInput.trim() || !emailInput.trim()) {
      showAppModal({
        title: 'Champs requis',
        message: 'Veuillez saisir votre nom et votre e-mail.',
        icon: 'alert-circle-outline',
      });
      return;
    }
    setIsSavingProfile(true);
    try {
      const updatedUser = await api.auth.updateProfile({
        name: nameInput.trim(),
        email: emailInput.trim(),
        phone: phoneInput.trim(),
        location: locationInput.trim(),
      });
      if (hapticsEnabled) triggerHaptic('success');
      updateProfile(updatedUser);
      setShowPersonalInfoModal(false);
      showAppModal({
        title: 'Succès 🎉',
        message: 'Vos informations personnelles ont été enregistrées en base de données.',
        icon: 'checkmark-circle-outline',
      });
    } catch (error: any) {
      showAppModal({
        title: 'Erreur',
        message: error?.message || 'Impossible de mettre à jour votre profil.',
        icon: 'alert-circle-outline',
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSaveSecurity = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      showAppModal({
        title: 'Champs requis',
        message: 'Veuillez remplir tous les champs de mot de passe.',
        icon: 'alert-circle-outline',
      });
      return;
    }
    if (newPassword.length < 8) {
      showAppModal({
        title: 'Mot de passe trop court',
        message: 'Le nouveau mot de passe doit contenir au moins 8 caractères.',
        icon: 'alert-circle-outline',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      showAppModal({
        title: 'Erreur',
        message: 'Le nouveau mot de passe et la confirmation ne correspondent pas.',
        icon: 'alert-circle-outline',
      });
      return;
    }
    setIsSavingPassword(true);
    try {
      await api.auth.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        new_password_confirmation: confirmPassword,
      });
      if (hapticsEnabled) triggerHaptic('success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowSecurityModal(false);
      showAppModal({
        title: 'Succès 🔒',
        message: 'Votre mot de passe a été modifié avec succès.',
        icon: 'checkmark-circle-outline',
      });
    } catch (error: any) {
      showAppModal({
        title: 'Erreur',
        message: error?.message || 'Impossible de modifier le mot de passe.',
        icon: 'alert-circle-outline',
      });
    } finally {
      setIsSavingPassword(false);
    }
  };

  // Level 1: Save real phone number to DB
  const handleSendOtpCode = async () => {
    if (!phoneInput.trim() || phoneInput.trim().length < 8) {
      showAppModal({
        title: 'Numéro invalide',
        message: 'Veuillez saisir un numéro de téléphone valide.',
        icon: 'alert-circle-outline',
      });
      return;
    }
    try {
      const updatedUser = await api.auth.updateProfile({ phone: phoneInput.trim() });
      updateProfile(updatedUser);
      setIsLevel1Done(true);
      setIsOtpSent(false);
      if (hapticsEnabled) triggerHaptic('success');
      showAppModal({
        title: 'Numéro enregistré 📱',
        message: "Votre numéro de téléphone a été enregistré. Passez à la vérification de pièce d'identité (Niveau 2).",
        icon: 'checkmark-circle-outline',
      });
      setVerificationStep('level2');
    } catch (error: any) {
      showAppModal({
        title: 'Erreur',
        message: error?.message || "Impossible d'enregistrer votre numéro.",
        icon: 'alert-circle-outline',
      });
    }
  };

  const handleVerifyOtpCode = () => {
    handleSendOtpCode();
  };

  // Level 2: Mandatory Live In-App Camera Capture (Back camera for ID Recto/Verso or Passport, Front camera strictly enforced for Selfie)
  const handleOpenKycCamera = async (mode: KycCaptureMode) => {
    const granted = await ensureCameraPermission();
    if (!granted) return;
    if (hapticsEnabled) triggerHaptic('light');
    setKycCameraMode(mode);
  };

  const handleKycPhotoCaptured = (uri: string) => {
    if (kycCameraMode === 'cni_front' || kycCameraMode === 'passport') {
      setIdPhotoUri(uri);
    } else if (kycCameraMode === 'cni_back') {
      setIdBackPhotoUri(uri);
    } else if (kycCameraMode === 'selfie') {
      setSelfiePhotoUri(uri);
    }
    setKycCameraMode(null);
  };

  const handleSelectDocumentType = (nextType: 'cni' | 'passport') => {
    if (nextType === documentType) return;
    if (hapticsEnabled) triggerHaptic('selection');
    setDocumentType(nextType);
    setIdPhotoUri(null);
    setIdBackPhotoUri(null);
  };

  const handleSubmitIdentityDocs = async () => {
    if (!idPhotoUri) {
      showAppModal({
        title: 'Photo manquante',
        message:
          documentType === 'cni'
            ? "Veuillez photographier le recto (face avant) de votre Carte d'Identité."
            : "Veuillez photographier la page d'identité de votre Passeport.",
        icon: 'card-outline',
      });
      return;
    }
    if (documentType === 'cni' && !idBackPhotoUri) {
      showAppModal({
        title: 'Verso de la CNI manquant',
        message: "La Carte d'Identité comporte 2 faces. Veuillez également photographier le verso (face arrière).",
        icon: 'card-outline',
      });
      return;
    }
    if (!selfiePhotoUri) {
      showAppModal({
        title: 'Selfie manquant',
        message: 'Veuillez prendre un selfie en direct avec la caméra frontale.',
        icon: 'camera-outline',
      });
      return;
    }

    setIsSubmittingIdentity(true);
    try {
      const res = await api.user.submitIdentityVerification({
        documentUri: idPhotoUri,
        documentBackUri: documentType === 'cni' ? idBackPhotoUri : null,
        selfieUri: selfiePhotoUri,
        documentType,
      });
      if (hapticsEnabled) triggerHaptic('success');
      setVerificationStatus(res.data?.status || 'pending');
      setIsLevel2Done(Boolean(res.data?.is_verified));
      setIdPhotoUri(null);
      setIdBackPhotoUri(null);
      setSelfiePhotoUri(null);
      setShowIdentityModal(false);
      await refreshUser();
      showAppModal({
        title: 'Dossier transmis 🪪',
        message: res.message || "Vos pièces d'identité ont été envoyées et sont en attente de validation.",
        icon: 'checkmark-circle-outline',
      });
    } catch (error: any) {
      showAppModal({
        title: "Erreur d'envoi",
        message: error?.message || "Impossible de soumettre vos pièces d'identité.",
        icon: 'alert-circle-outline',
      });
    } finally {
      setIsSubmittingIdentity(false);
    }
  };

  const handleSendSupportMessage = async () => {
    if (!supportMessage.trim()) {
      showAppModal({
        title: 'Champs requis',
        message: "Veuillez saisir votre message pour l'équipe d'assistance.",
        icon: 'alert-circle-outline',
      });
      return;
    }
    setIsSendingSupport(true);
    try {
      const subject = encodeURIComponent(`Support FindMe — ${user?.name || 'Membre'}`);
      const body = encodeURIComponent(supportMessage.trim());
      const mailtoUrl = `mailto:support@findme.app?subject=${subject}&body=${body}`;
      const canOpen = await Linking.canOpenURL(mailtoUrl);
      if (canOpen) {
        await Linking.openURL(mailtoUrl);
        setSupportMessage('');
        setShowSupportModal(false);
      } else {
        showAppModal({
          title: 'Contact Support',
          message: 'Écrivez-nous directement à support@findme.app.',
          icon: 'mail-outline',
        });
      }
    } catch {
      showAppModal({
        title: 'Contact Support',
        message: 'Écrivez-nous directement à support@findme.app.',
        icon: 'mail-outline',
      });
    } finally {
      setIsSendingSupport(false);
    }
  };

  const handleConfirmLogout = async () => {
    if (hapticsEnabled) triggerHaptic('medium');
    setShowLogoutModal(false);
    await logout();
    router.replace('/login');
  };

  const handleConfirmDeleteAccount = async () => {
    if (!deletePasswordInput) {
      showAppModal({
        title: 'Mot de passe requis',
        message: 'Saisissez votre mot de passe actuel pour confirmer la suppression définitive de votre compte.',
        icon: 'lock-closed-outline',
      });
      return;
    }
    if (hapticsEnabled) triggerHaptic('medium');
    setIsDeletingAccount(true);
    try {
      await api.user.deleteAccount(deletePasswordInput);
      setDeletePasswordInput('');
      setShowDeleteAccountModal(false);
      await logout();
      router.replace('/login');
    } catch (error: any) {
      showAppModal({
        title: 'Suppression impossible',
        message: error?.message || 'Erreur lors de la suppression du compte.',
        icon: 'alert-circle-outline',
      });
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const handleTogglePush = async (val: boolean) => {
    if (hapticsEnabled) triggerHaptic('selection');
    if (val) {
      pendingPushEnableRef.current = true;
      const granted = await ensureNotificationPermission();
      if (!granted) {
        setPushEnabled(false);
        await AsyncStorage.setItem('@findme_push_enabled', JSON.stringify(false));
        return;
      }
      pendingPushEnableRef.current = false;
      setPushEnabled(true);
      await AsyncStorage.setItem('@findme_push_enabled', JSON.stringify(true));
      await registerForPushNotificationsAsync();
    } else {
      pendingPushEnableRef.current = false;
      setPushEnabled(false);
      await AsyncStorage.setItem('@findme_push_enabled', JSON.stringify(false));
      await unregisterPushNotificationsAsync();
    }
  };

  const handleToggleLocation = async (val: boolean) => {
    if (hapticsEnabled) triggerHaptic('selection');
    if (val) {
      pendingLocationEnableRef.current = true;
      const granted = await ensureLocationPermission();
      if (!granted) {
        setLocationEnabled(false);
        await AsyncStorage.setItem('@findme_location_enabled', JSON.stringify(false));
        notifyLocationChanged();
        return;
      }
      pendingLocationEnableRef.current = false;
      setLocationEnabled(true);
      await AsyncStorage.setItem('@findme_location_enabled', JSON.stringify(true));
      notifyLocationChanged();
    } else {
      pendingLocationEnableRef.current = false;
      setLocationEnabled(false);
      await AsyncStorage.setItem('@findme_location_enabled', JSON.stringify(false));
      notifyLocationChanged();
    }
  };

  const handleToggleHaptics = async (val: boolean) => {
    if (val) triggerHaptic('selection');
    setHapticsEnabled(val);
    setHapticsEnabledGlobal(val);
    await AsyncStorage.setItem('@findme_haptics_enabled', JSON.stringify(val));
  };

  const cardDynamicStyle = {
    backgroundColor: colors.card,
    borderColor: colors.outlineVariant + '40',
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <Header
        title="Paramètres"
        showBack
        onBack={() => {
          if (hapticsEnabled) triggerHaptic('light');
          router.back();
        }}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Account Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionHeaderTitle, { color: colors.textSecondary }]}>Compte & Sécurité</Text>
          <View style={[styles.card, cardDynamicStyle]}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                if (hapticsEnabled) triggerHaptic('light');
                setShowPersonalInfoModal(true);
              }}
              style={styles.row}
            >
              <View style={styles.rowLeft}>
                <Ionicons name="person-outline" size={20} color={colors.primary} />
                <Text style={[styles.rowLabel, { color: colors.text }]}>Informations personnelles</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: colors.outlineVariant + '40' }]} />

            {/* Double Level Identity Verification Row */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                if (hapticsEnabled) triggerHaptic('light');
                setShowIdentityModal(true);
              }}
              style={styles.row}
            >
              <View style={styles.rowLeft}>
                <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
                <Text style={[styles.rowLabel, { color: colors.text }]}>Vérification d'identité</Text>
              </View>
              <View style={styles.rowRightGroup}>
                <View style={[styles.statusBadgePill, { backgroundColor: colors.turquoiseSoft }]}>
                  <Ionicons
                    name={
                      isLevel2Done
                        ? 'checkmark-circle'
                        : verificationStatus === 'pending'
                          ? 'time-outline'
                          : verificationStatus === 'rejected'
                            ? 'close-circle'
                            : isLevel1Done
                              ? 'phone-portrait'
                              : 'alert-circle'
                    }
                    size={12}
                    color={verificationStatus === 'rejected' ? colors.error : colors.primary}
                  />
                  <Text
                    style={[
                      styles.statusBadgeText,
                      { color: verificationStatus === 'rejected' ? colors.error : colors.primary },
                    ]}
                  >
                    {isLevel2Done
                      ? 'Certifié 🪪'
                      : verificationStatus === 'pending'
                        ? 'En attente ⏳'
                        : verificationStatus === 'rejected'
                          ? 'Refusé'
                          : isLevel1Done
                            ? 'Tél. ajouté 📱'
                            : 'Non vérifié'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
              </View>
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: colors.outlineVariant + '40' }]} />

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                if (hapticsEnabled) triggerHaptic('light');
                setShowSecurityModal(true);
              }}
              style={styles.row}
            >
              <View style={styles.rowLeft}>
                <Ionicons name="lock-closed-outline" size={20} color={colors.primary} />
                <Text style={[styles.rowLabel, { color: colors.text }]}>Mot de passe & Sécurité</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: colors.outlineVariant + '40' }]} />

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                if (hapticsEnabled) triggerHaptic('light');
                setShowDevicesModal(true);
              }}
              style={styles.row}
            >
              <View style={styles.rowLeft}>
                <Ionicons name="hardware-chip-outline" size={20} color={colors.primary} />
                <Text style={[styles.rowLabel, { color: colors.text }]}>Appareils & Sessions actives</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Preferences Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionHeaderTitle, { color: colors.textSecondary }]}>Préférences de l'application</Text>
          <View style={[styles.card, cardDynamicStyle]}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                if (hapticsEnabled) triggerHaptic('light');
                setShowThemeModal(true);
              }}
              style={styles.row}
            >
              <View style={styles.rowLeft}>
                <Ionicons name="moon-outline" size={20} color={colors.primary} />
                <Text style={[styles.rowLabel, { color: colors.text }]}>Thème d'affichage</Text>
              </View>
              <View style={styles.rowRightGroup}>
                <Text style={[styles.rowValue, { color: colors.textSecondary }]}>
                  {themeMode === 'light' ? 'Mode Clair ☀️' : themeMode === 'dark' ? 'Mode Sombre 🌙' : 'Automatique ⚙️'}
                </Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
              </View>
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: colors.outlineVariant + '40' }]} />

            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <Ionicons name="notifications-outline" size={20} color={colors.primary} />
                <Text style={[styles.rowLabel, { color: colors.text }]}>Notifications Push</Text>
              </View>
              <Switch
                value={pushEnabled}
                onValueChange={handleTogglePush}
                trackColor={{ false: colors.outlineVariant, true: colors.primary }}
                thumbColor={colors.card}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.outlineVariant + '40' }]} />

            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <Ionicons name="location-outline" size={20} color={colors.primary} />
                <Text style={[styles.rowLabel, { color: colors.text }]}>Géolocalisation GPS</Text>
              </View>
              <Switch
                value={locationEnabled}
                onValueChange={handleToggleLocation}
                trackColor={{ false: colors.outlineVariant, true: colors.primary }}
                thumbColor={colors.card}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.outlineVariant + '40' }]} />

            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <Ionicons name="phone-portrait-outline" size={20} color={colors.primary} />
                <Text style={[styles.rowLabel, { color: colors.text }]}>Retours haptiques (Vibrations)</Text>
              </View>
              <Switch
                value={hapticsEnabled}
                onValueChange={handleToggleHaptics}
                trackColor={{ false: colors.outlineVariant, true: colors.primary }}
                thumbColor={colors.card}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.outlineVariant + '40' }]} />

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                if (hapticsEnabled) triggerHaptic('light');
                showAppModal({
                  title: 'Langue',
                  message: 'Seul le Français (FR) est disponible actuellement.',
                  icon: 'language-outline',
                });
              }}
              style={styles.row}
            >
              <View style={styles.rowLeft}>
                <Ionicons name="language-outline" size={20} color={colors.primary} />
                <Text style={[styles.rowLabel, { color: colors.text }]}>Langue de l'application</Text>
              </View>
              <View style={styles.rowRightGroup}>
                <Text style={[styles.rowValue, { color: colors.textSecondary }]}>Français (FR)</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Support & Legal Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionHeaderTitle, { color: colors.textSecondary }]}>Assistance & Légal</Text>
          <View style={[styles.card, cardDynamicStyle]}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                if (hapticsEnabled) triggerHaptic('light');
                setShowFaqModal(true);
              }}
              style={styles.row}
            >
              <View style={styles.rowLeft}>
                <Ionicons name="help-circle-outline" size={20} color={colors.primary} />
                <Text style={[styles.rowLabel, { color: colors.text }]}>Centre d'aide & FAQ</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: colors.outlineVariant + '40' }]} />

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                if (hapticsEnabled) triggerHaptic('light');
                setShowSupportModal(true);
              }}
              style={styles.row}
            >
              <View style={styles.rowLeft}>
                <Ionicons name="mail-outline" size={20} color={colors.primary} />
                <Text style={[styles.rowLabel, { color: colors.text }]}>Contacter le support / Signaler un bug</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: colors.outlineVariant + '40' }]} />

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                if (hapticsEnabled) triggerHaptic('light');
                setShowPrivacyModal(true);
              }}
              style={styles.row}
            >
              <View style={styles.rowLeft}>
                <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
                <Text style={[styles.rowLabel, { color: colors.text }]}>Politique de confidentialité (RGPD)</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Danger Zone: Log out & Delete Account */}
        <View style={styles.dangerZone}>
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => {
              if (hapticsEnabled) triggerHaptic('medium');
              setShowLogoutModal(true);
            }}
            style={[styles.logoutBtn, { backgroundColor: colors.turquoiseSoft }]}
          >
            <Ionicons name="log-out-outline" size={18} color={colors.primary} />
            <Text style={[styles.logoutBtnText, { color: colors.primary }]}>Se déconnecter</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              if (hapticsEnabled) triggerHaptic('medium');
              setShowDeleteAccountModal(true);
            }}
            style={styles.deleteAccountBtn}
          >
            <Ionicons name="trash-outline" size={16} color={colors.error} />
            <Text style={[styles.deleteAccountText, { color: colors.error }]}>Supprimer définitivement mon compte</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* DOUBLE-LEVEL IDENTITY VERIFICATION MODAL */}
      <Modal
        visible={showIdentityModal && kycCameraMode === null}
        transparent
        animationType="slide"
        onRequestClose={() => setShowIdentityModal(false)}
      >
        <View style={styles.modalOverlayCenter}>
          <View style={[styles.modalCardCenter, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="shield-checkmark" size={22} color={colors.primary} />
                <Text style={[styles.modalTitle, { color: colors.text }]}>Vérification d'identité</Text>
              </View>
              <TouchableOpacity onPress={() => setShowIdentityModal(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Step Wizard Tabs (Niveau 1 SMS vs Niveau 2 CNI) */}
            <View style={[styles.wizardTabRow, { backgroundColor: colors.backgroundElement }]}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setVerificationStep('level1')}
                style={[
                  styles.wizardTabBtn,
                  verificationStep === 'level1' && [styles.wizardTabActive, { backgroundColor: colors.card }],
                ]}
              >
                <Ionicons name="phone-portrait-outline" size={14} color={verificationStep === 'level1' ? colors.primary : colors.textSecondary} />
                <Text style={[styles.wizardTabText, { color: colors.textSecondary }, verificationStep === 'level1' && { color: colors.primary, fontWeight: '700' }]}>
                  Niveau 1 (Téléphone)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setVerificationStep('level2')}
                style={[
                  styles.wizardTabBtn,
                  verificationStep === 'level2' && [styles.wizardTabActive, { backgroundColor: colors.card }],
                ]}
              >
                <Ionicons name="card-outline" size={14} color={verificationStep === 'level2' ? colors.primary : colors.textSecondary} />
                <Text style={[styles.wizardTabText, { color: colors.textSecondary }, verificationStep === 'level2' && { color: colors.primary, fontWeight: '700' }]}>
                  Niveau 2 (CNI/Selfie)
                </Text>
              </TouchableOpacity>
            </View>

            {/* Step 1: Phone Number */}
            {verificationStep === 'level1' ? (
              <ScrollView contentContainerStyle={{ gap: Spacing.md, paddingVertical: Spacing.xs }}>
                <Text style={[styles.wizardSubTitle, { color: colors.textSecondary }]}>
                  Enregistrez votre numéro de téléphone sur votre compte FindMe pour faciliter les restitutions.
                </Text>

                <TextField
                  label="Numéro de mobile"
                  value={phoneInput}
                  onChangeText={setPhoneInput}
                  keyboardType="phone-pad"
                  placeholder="+33 6 12 34 56 78"
                />

                <Button title="Enregistrer mon numéro" onPress={handleSendOtpCode} />
              </ScrollView>
            ) : (
              /* Step 2: CNI / Passport Photo + Live Selfie */
              <ScrollView contentContainerStyle={{ gap: Spacing.md, paddingVertical: Spacing.xs }}>
                {isLevel2Done ? (
                  <View style={[styles.uploadBox, { backgroundColor: colors.turquoiseSoft + '55', borderColor: colors.primary }]}>
                    <View style={styles.uploadPromptRow}>
                      <Ionicons name="checkmark-circle" size={28} color={colors.primary} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[styles.uploadTitle, { color: colors.text }]}>Identité certifiée ✓</Text>
                        <Text style={[styles.uploadSub, { color: colors.textSecondary }]}>
                          Votre compte dispose déjà du badge officiel Membre Certifié.
                        </Text>
                      </View>
                    </View>
                  </View>
                ) : verificationStatus === 'pending' ? (
                  <View style={[styles.uploadBox, { backgroundColor: colors.turquoiseSoft + '55', borderColor: colors.primaryContainer }]}>
                    <View style={styles.uploadPromptRow}>
                      <Ionicons name="time-outline" size={28} color={colors.primary} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[styles.uploadTitle, { color: colors.text }]}>Vérification en cours ⏳</Text>
                        <Text style={[styles.uploadSub, { color: colors.textSecondary }]}>
                          Vos documents ont bien été reçus et sont en attente de validation par un administrateur.
                        </Text>
                      </View>
                    </View>
                  </View>
                ) : (
                  <>
                    {verificationStatus === 'rejected' && (
                      <View style={[styles.uploadBox, { backgroundColor: colors.error + '14', borderColor: colors.error + '50' }]}>
                        <View style={styles.uploadPromptRow}>
                          <Ionicons name="alert-circle" size={24} color={colors.error} />
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text style={[styles.uploadTitle, { color: colors.error }]}>Demande précédente refusée</Text>
                            <Text style={[styles.uploadSub, { color: colors.textSecondary }]}>
                              Motif : {verificationRejectionReason || 'Document illisible'}. Vous pouvez soumettre un nouveau dossier.
                            </Text>
                          </View>
                        </View>
                      </View>
                    )}

                    <View style={[styles.kycSecurityBanner, { backgroundColor: colors.turquoiseSoft + '55', borderColor: colors.primaryContainer }]}>
                      <Ionicons name="camera-outline" size={18} color={colors.primary} />
                      <Text style={[styles.kycSecurityText, { color: colors.text }]}>
                        Prise de photo en direct obligatoire via la caméra (galerie désactivée pour garantir l'authenticité).
                      </Text>
                    </View>

                    {/* Document Type Selector */}
                    <View style={styles.docTypeRow}>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => handleSelectDocumentType('cni')}
                        style={[
                          styles.docTypeChip,
                          { backgroundColor: colors.backgroundElement, borderColor: colors.outlineVariant + '60' },
                          documentType === 'cni' && { backgroundColor: colors.turquoiseSoft, borderColor: colors.primary },
                        ]}
                      >
                        <Ionicons
                          name="card-outline"
                          size={16}
                          color={documentType === 'cni' ? colors.primary : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.docTypeChipText,
                            { color: documentType === 'cni' ? colors.primary : colors.textSecondary },
                          ]}
                        >
                          CNI (2 faces)
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => handleSelectDocumentType('passport')}
                        style={[
                          styles.docTypeChip,
                          { backgroundColor: colors.backgroundElement, borderColor: colors.outlineVariant + '60' },
                          documentType === 'passport' && { backgroundColor: colors.turquoiseSoft, borderColor: colors.primary },
                        ]}
                      >
                        <Ionicons
                          name="book-outline"
                          size={16}
                          color={documentType === 'passport' ? colors.primary : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.docTypeChipText,
                            { color: documentType === 'passport' ? colors.primary : colors.textSecondary },
                          ]}
                        >
                          Passeport (1 face)
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {/* Step 1: ID Document Front (CNI Recto or Passport) */}
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => handleOpenKycCamera(documentType === 'cni' ? 'cni_front' : 'passport')}
                      style={[
                        styles.uploadBox,
                        { backgroundColor: colors.turquoiseSoft + '33', borderColor: colors.primaryContainer },
                        idPhotoUri ? [styles.uploadBoxDone, { backgroundColor: colors.card, borderColor: colors.primary }] : null,
                      ]}
                    >
                      {idPhotoUri ? (
                        <View style={styles.uploadDoneRow}>
                          <Image source={{ uri: idPhotoUri }} style={styles.uploadThumbId} contentFit="cover" />
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text style={[styles.uploadTitleDone, { color: colors.text }]}>
                              {documentType === 'cni' ? 'CNI — Recto (avant)' : "Passeport — Page d'identité"}
                            </Text>
                            <Text style={[styles.uploadSubDone, { color: colors.primary }]}>Photo capturée en direct ✓</Text>
                          </View>
                          <View style={[styles.retakePill, { backgroundColor: colors.turquoiseSoft }]}>
                            <Ionicons name="camera-reverse-outline" size={14} color={colors.primary} />
                            <Text style={[styles.retakePillText, { color: colors.primary }]}>Reprendre</Text>
                          </View>
                        </View>
                      ) : (
                        <View style={styles.uploadPromptRow}>
                          <View style={[styles.kycIconBadge, { backgroundColor: colors.turquoiseSoft }]}>
                            <Ionicons name="camera" size={22} color={colors.primary} />
                          </View>
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text style={[styles.uploadTitle, { color: colors.text }]}>
                              {documentType === 'cni'
                                ? '1. CNI — Face avant (Recto)'
                                : "1. Passeport — Page d'identité"}
                            </Text>
                            <Text style={[styles.uploadSub, { color: colors.textSecondary }]}>
                              Caméra arrière · Cadrez bien la face avant à plat
                            </Text>
                          </View>
                        </View>
                      )}
                    </TouchableOpacity>

                    {/* Step 2 (CNI ONLY): ID Document Back (CNI Verso) */}
                    {documentType === 'cni' && (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => handleOpenKycCamera('cni_back')}
                        style={[
                          styles.uploadBox,
                          { backgroundColor: colors.turquoiseSoft + '33', borderColor: colors.primaryContainer },
                          idBackPhotoUri ? [styles.uploadBoxDone, { backgroundColor: colors.card, borderColor: colors.primary }] : null,
                        ]}
                      >
                        {idBackPhotoUri ? (
                          <View style={styles.uploadDoneRow}>
                            <Image source={{ uri: idBackPhotoUri }} style={styles.uploadThumbId} contentFit="cover" />
                            <View style={{ flex: 1, gap: 2 }}>
                              <Text style={[styles.uploadTitleDone, { color: colors.text }]}>CNI — Verso (arrière)</Text>
                              <Text style={[styles.uploadSubDone, { color: colors.primary }]}>Photo capturée en direct ✓</Text>
                            </View>
                            <View style={[styles.retakePill, { backgroundColor: colors.turquoiseSoft }]}>
                              <Ionicons name="camera-reverse-outline" size={14} color={colors.primary} />
                              <Text style={[styles.retakePillText, { color: colors.primary }]}>Reprendre</Text>
                            </View>
                          </View>
                        ) : (
                          <View style={styles.uploadPromptRow}>
                            <View style={[styles.kycIconBadge, { backgroundColor: colors.turquoiseSoft }]}>
                              <Ionicons name="card-outline" size={22} color={colors.primary} />
                            </View>
                            <View style={{ flex: 1, gap: 2 }}>
                              <Text style={[styles.uploadTitle, { color: colors.text }]}>
                                2. CNI — Face arrière (Verso)
                              </Text>
                              <Text style={[styles.uploadSub, { color: colors.textSecondary }]}>
                                Caméra arrière · Retournez la carte pour scanner le verso
                              </Text>
                            </View>
                          </View>
                        )}
                      </TouchableOpacity>
                    )}

                    {/* Final Step: Mandatory Live Front-Camera Selfie */}
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => handleOpenKycCamera('selfie')}
                      style={[
                        styles.uploadBox,
                        { backgroundColor: colors.turquoiseSoft + '33', borderColor: colors.primaryContainer },
                        selfiePhotoUri ? [styles.uploadBoxDone, { backgroundColor: colors.card, borderColor: colors.primary }] : null,
                      ]}
                    >
                      {selfiePhotoUri ? (
                        <View style={styles.uploadDoneRow}>
                          <Image source={{ uri: selfiePhotoUri }} style={styles.uploadThumb} contentFit="cover" />
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text style={[styles.uploadTitleDone, { color: colors.text }]}>Selfie en direct</Text>
                            <Text style={[styles.uploadSubDone, { color: colors.primary }]}>Selfie capturé ✓</Text>
                          </View>
                          <View style={[styles.retakePill, { backgroundColor: colors.turquoiseSoft }]}>
                            <Ionicons name="camera-reverse-outline" size={14} color={colors.primary} />
                            <Text style={[styles.retakePillText, { color: colors.primary }]}>Reprendre</Text>
                          </View>
                        </View>
                      ) : (
                        <View style={styles.uploadPromptRow}>
                          <View style={[styles.kycIconBadge, { backgroundColor: colors.turquoiseSoft }]}>
                            <Ionicons name="person-circle-outline" size={24} color={colors.primary} />
                          </View>
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text style={[styles.uploadTitle, { color: colors.text }]}>
                              {documentType === 'cni' ? '3. Prendre un Selfie en direct' : '2. Prendre un Selfie en direct'}
                            </Text>
                            <Text style={[styles.uploadSub, { color: colors.textSecondary }]}>
                              Caméra frontale · Visage dégagé et bien éclairé
                            </Text>
                          </View>
                        </View>
                      )}
                    </TouchableOpacity>

                    <Button
                      title="Soumettre mes pièces pour certification"
                      loading={isSubmittingIdentity}
                      disabled={!idPhotoUri || (documentType === 'cni' && !idBackPhotoUri) || !selfiePhotoUri}
                      onPress={handleSubmitIdentityDocs}
                      style={{ marginTop: Spacing.xs }}
                    />
                  </>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* IN-APP KYC LIVE CAMERA MODAL (ENFORCED BACK CAMERA FOR ID / FRONT CAMERA FOR SELFIE) */}
      <KycCameraModal
        visible={kycCameraMode !== null}
        mode={kycCameraMode || 'selfie'}
        onClose={() => setKycCameraMode(null)}
        onCapture={handleKycPhotoCaptured}
      />

      {/* CUSTOM LOGOUT CONFIRMATION POP-UP MODAL */}
      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLogoutModal(false)}
      >
        <View style={styles.modalOverlayCenter}>
          <View style={[styles.modalCardCenter, { backgroundColor: colors.card, alignItems: 'center' }]}>
            <View style={[styles.dangerIconCircle, { backgroundColor: colors.turquoiseSoft }]}>
              <Ionicons name="log-out-outline" size={36} color={colors.primary} />
            </View>
            <Text style={[styles.modalTitle, { color: colors.text, textAlign: 'center' }]}>Déconnexion</Text>
            <Text style={[styles.modalSubCenter, { color: colors.textSecondary }]}>
              Êtes-vous sûr de vouloir vous déconnecter de votre compte FindMe ?
            </Text>

            <View style={styles.modalActionsRow}>
              <Button
                title="Annuler"
                variant="ghost"
                onPress={() => setShowLogoutModal(false)}
                fullWidth={false}
              />
              <Button
                title="Se déconnecter"
                onPress={handleConfirmLogout}
                fullWidth={false}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* CUSTOM DELETE ACCOUNT CONFIRMATION POP-UP MODAL */}
      <Modal
        visible={showDeleteAccountModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDeleteAccountModal(false)}
      >
        <View style={styles.modalOverlayCenter}>
          <View style={[styles.modalCardCenter, { backgroundColor: colors.card, alignItems: 'center' }]}>
            <View style={[styles.dangerIconCircle, { backgroundColor: colors.error + '18' }]}>
              <Ionicons name="trash-outline" size={36} color={colors.error} />
            </View>
            <Text style={[styles.modalTitle, { color: colors.text, textAlign: 'center' }]}>Supprimer mon compte</Text>
            <Text style={[styles.modalSubCenter, { color: colors.textSecondary }]}>
              Cette action est irréversible. Saisissez votre mot de passe actuel pour confirmer.
            </Text>

            <View style={{ width: '100%' }}>
              <TextField
                label="Mot de passe actuel"
                icon="lock-closed-outline"
                value={deletePasswordInput}
                onChangeText={setDeletePasswordInput}
                secureTextEntry
                placeholder="••••••••"
              />
            </View>

            <View style={styles.modalActionsRow}>
              <Button
                title="Annuler"
                variant="ghost"
                onPress={() => {
                  setDeletePasswordInput('');
                  setShowDeleteAccountModal(false);
                }}
                fullWidth={false}
              />
              <Button
                title="Supprimer définitivement"
                variant="danger"
                loading={isDeletingAccount}
                onPress={handleConfirmDeleteAccount}
                fullWidth={false}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Thème d'Affichage */}
      <Modal
        visible={showThemeModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowThemeModal(false)}
      >
        <View style={styles.modalOverlayCenter}>
          <View style={[styles.modalCardCenter, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="moon-outline" size={22} color={colors.primary} />
                <Text style={[styles.modalTitle, { color: colors.text }]}>Thème d'affichage</Text>
              </View>
              <TouchableOpacity onPress={() => setShowThemeModal(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: Spacing.sm, paddingVertical: Spacing.sm }}>
              {[
                { id: 'light', label: 'Mode Clair ☀️', sub: 'Thème lumineux recommandé le jour' },
                { id: 'dark', label: 'Mode Sombre 🌙', sub: 'Économise la batterie et repose les yeux' },
                { id: 'auto', label: 'Automatique (Système) ⚙️', sub: 'Suit les paramètres globaux de votre téléphone' },
              ].map((item) => {
                const isSelected = themeMode === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    activeOpacity={0.85}
                    onPress={() => {
                      if (hapticsEnabled) triggerHaptic('selection');
                      setThemeMode(item.id as any);
                      setShowThemeModal(false);
                    }}
                    style={[
                      styles.themeOptionRow,
                      { backgroundColor: colors.backgroundElement + '55', borderColor: colors.outlineVariant + '40' },
                      isSelected && { borderColor: colors.primary, backgroundColor: colors.turquoiseSoft + '44' },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[styles.themeOptionLabel, { color: isSelected ? colors.primary : colors.text }]}>
                        {item.label}
                      </Text>
                      <Text style={[styles.themeOptionSub, { color: colors.textSecondary }]}>{item.sub}</Text>
                    </View>
                    {isSelected && <Ionicons name="checkmark-circle" size={20} color={colors.primary} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      {/* 1. Modal Informations Personnelles */}
      <Modal
        visible={showPersonalInfoModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPersonalInfoModal(false)}
      >
        <View style={styles.modalOverlayCenter}>
          <View style={[styles.modalCardCenter, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="person-outline" size={22} color={colors.primary} />
                <Text style={[styles.modalTitle, { color: colors.text }]}>Informations personnelles</Text>
              </View>
              <TouchableOpacity onPress={() => setShowPersonalInfoModal(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ gap: Spacing.md, paddingVertical: Spacing.sm }}>
              <TextField label="Nom complet" value={nameInput} onChangeText={setNameInput} />
              <TextField label="Adresse e-mail" value={emailInput} onChangeText={setEmailInput} />
              <TextField label="Numéro de téléphone" value={phoneInput} onChangeText={setPhoneInput} />
              <TextField label="Ville / Quartier par défaut" value={locationInput} onChangeText={setLocationInput} />
            </ScrollView>

            <Button
              title="Enregistrer les modifications"
              loading={isSavingProfile}
              onPress={handleSavePersonalInfo}
            />
          </View>
        </View>
      </Modal>

      {/* 2. Modal Mot de Passe & Sécurité */}
      <Modal
        visible={showSecurityModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSecurityModal(false)}
      >
        <View style={styles.modalOverlayCenter}>
          <View style={[styles.modalCardCenter, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="lock-closed-outline" size={22} color={colors.primary} />
                <Text style={[styles.modalTitle, { color: colors.text }]}>Mot de passe & Sécurité</Text>
              </View>
              <TouchableOpacity onPress={() => setShowSecurityModal(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ gap: Spacing.md, paddingVertical: Spacing.sm }}>
              <TextField
                label="Mot de passe actuel"
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry
                placeholder="••••••••"
              />
              <TextField
                label="Nouveau mot de passe"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
                placeholder="••••••••"
              />
              <TextField
                label="Confirmer le nouveau mot de passe"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                placeholder="••••••••"
              />
            </ScrollView>

            <Button
              title="Mettre à jour le mot de passe"
              loading={isSavingPassword}
              onPress={handleSaveSecurity}
            />
          </View>
        </View>
      </Modal>

      {/* 3. Modal Appareils Connectés */}
      <Modal
        visible={showDevicesModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDevicesModal(false)}
      >
        <View style={styles.modalOverlayCenter}>
          <View style={[styles.modalCardCenter, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="hardware-chip-outline" size={22} color={colors.primary} />
                <Text style={[styles.modalTitle, { color: colors.text }]}>Appareils & Sessions</Text>
              </View>
              <TouchableOpacity onPress={() => setShowDevicesModal(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 4 }}>
              {sessions.length <= 1
                ? '1 appareil connecté actuellement.'
                : `${sessions.length} appareils connectés à votre compte.`}
            </Text>

            <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: Spacing.sm, paddingVertical: Spacing.xs }}>
              {isLoadingSessions ? (
                <ListRowSkeleton count={3} />
              ) : sessions.length === 0 ? (
                <Text style={{ color: colors.textSecondary, textAlign: 'center', paddingVertical: 16 }}>
                  Aucune session active trouvée.
                </Text>
              ) : (
                sessions.map((session) => {
                  const isWeb = session.name.toLowerCase().includes('web');
                  return (
                    <View
                      key={session.id}
                      style={[
                        styles.deviceCardActive,
                        {
                          backgroundColor: session.is_current
                            ? colors.turquoiseSoft + '45'
                            : colors.backgroundElement,
                          borderColor: session.is_current
                            ? colors.primary
                            : colors.outlineVariant + '50',
                        },
                      ]}
                    >
                      <View
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 12,
                          backgroundColor: session.is_current ? colors.primary + '20' : colors.card,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Ionicons
                          name={isWeb ? 'laptop-outline' : 'phone-portrait-outline'}
                          size={20}
                          color={session.is_current ? colors.primary : colors.textSecondary}
                        />
                      </View>

                      <View style={{ flex: 1, gap: 2 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text numberOfLines={1} style={[styles.deviceName, { color: colors.text, flexShrink: 1 }]}>
                            {session.name}
                          </Text>
                          {session.is_current && (
                            <View
                              style={{
                                backgroundColor: colors.primary,
                                paddingHorizontal: 7,
                                paddingVertical: 2,
                                borderRadius: 99,
                              }}
                            >
                              <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '700' }}>
                                Actuel
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text style={[styles.deviceSub, { color: colors.textSecondary }]}>
                          Dernière activité : {session.last_used_at}
                        </Text>
                      </View>

                      {!session.is_current && (
                        <TouchableOpacity
                          activeOpacity={0.75}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          onPress={async () => {
                            try {
                              await api.auth.revokeSession(session.id);
                              if (hapticsEnabled) triggerHaptic('success');
                              setSessions((prev) => prev.filter((s) => s.id !== session.id));
                            } catch (error: any) {
                              showAppModal({
                                title: 'Erreur',
                                message: error?.message || 'Impossible de déconnecter cet appareil.',
                                icon: 'alert-circle-outline',
                              });
                            }
                          }}
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            backgroundColor: colors.error + '18',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                          accessibilityLabel="Déconnecter cet appareil"
                        >
                          <Ionicons name="log-out-outline" size={18} color={colors.error} />
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })
              )}
            </ScrollView>

            <Button
              title="Déconnecter tous les autres appareils"
              variant="danger"
              icon="log-out-outline"
              disabled={sessions.length <= 1}
              onPress={async () => {
                try {
                  const res = await api.auth.revokeOtherSessions();
                  if (hapticsEnabled) triggerHaptic('success');
                  showAppModal({
                    title: 'Sessions',
                    message: res.message || 'Autres sessions déconnectées.',
                    icon: 'checkmark-circle-outline',
                  });
                  const updated = await api.auth.getSessions();
                  setSessions(updated);
                } catch (error: any) {
                  showAppModal({
                    title: 'Erreur',
                    message: error?.message || 'Impossible de révoquer les autres sessions.',
                    icon: 'alert-circle-outline',
                  });
                }
              }}
            />
          </View>
        </View>
      </Modal>

      {/* 4. Modal Support Client */}
      <Modal
        visible={showSupportModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSupportModal(false)}
      >
        <View style={styles.modalOverlayCenter}>
          <View style={[styles.modalCardCenter, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="mail-outline" size={22} color={colors.primary} />
                <Text style={[styles.modalTitle, { color: colors.text }]}>Contacter le support</Text>
              </View>
              <TouchableOpacity onPress={() => setShowSupportModal(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ gap: Spacing.md, paddingVertical: Spacing.sm }}>
              <Text style={[styles.supportSubtitle, { color: colors.textSecondary }]}>
                Posez une question à l'équipe ou signalez un problème technique.
              </Text>

              <TextField
                label="Message / Description du problème"
                value={supportMessage}
                onChangeText={setSupportMessage}
                placeholder="Décrivez votre demande en quelques mots..."
                multiline
                numberOfLines={4}
              />
            </ScrollView>

            <Button
              title="Envoyer le message au support"
              loading={isSendingSupport}
              onPress={handleSendSupportMessage}
            />
          </View>
        </View>
      </Modal>

      {/* 5. Modal Centre d'Aide & FAQ */}
      <Modal
        visible={showFaqModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowFaqModal(false)}
      >
        <View style={styles.modalOverlayCenter}>
          <View style={[styles.modalCardCenter, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="help-circle-outline" size={22} color={colors.primary} />
                <Text style={[styles.modalTitle, { color: colors.text }]}>Centre d'aide & FAQ</Text>
              </View>
              <TouchableOpacity onPress={() => setShowFaqModal(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ gap: Spacing.sm, paddingVertical: Spacing.sm }}>
              {faqItems.map((item, idx) => {
                const isExpanded = expandedFaqIndex === idx;
                return (
                  <TouchableOpacity
                    key={idx}
                    activeOpacity={0.9}
                    onPress={() => {
                      if (hapticsEnabled) triggerHaptic('light');
                      setExpandedFaqIndex(isExpanded ? null : idx);
                    }}
                    style={[styles.faqCard, { backgroundColor: colors.backgroundElement + '66' }]}
                  >
                    <View style={styles.faqHeaderRow}>
                      <Text style={[styles.faqQuestion, { color: colors.text }]}>{item.q}</Text>
                      <Ionicons
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        size={18}
                        color={colors.primary}
                      />
                    </View>
                    {isExpanded && <Text style={[styles.faqAnswer, { color: colors.textSecondary }]}>{item.a}</Text>}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 6. Modal Politique de Confidentialité */}
      <Modal
        visible={showPrivacyModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPrivacyModal(false)}
      >
        <View style={styles.modalOverlayCenter}>
          <View style={[styles.modalCardCenter, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="shield-checkmark-outline" size={22} color={colors.primary} />
                <Text style={[styles.modalTitle, { color: colors.text }]}>Confidentialité (RGPD)</Text>
              </View>
              <TouchableOpacity onPress={() => setShowPrivacyModal(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ gap: Spacing.md, paddingVertical: Spacing.sm }}>
              <View style={styles.privacySection}>
                <Text style={[styles.privacyHeading, { color: colors.primary }]}>1. Protection des données</Text>
                <Text style={[styles.privacyBody, { color: colors.textSecondary }]}>
                  FindMe s'engage à respecter la confidentialité de vos informations personnelles conformément au RGPD. Vos coordonnées ne sont jamais revendues.
                </Text>
              </View>

              <View style={styles.privacySection}>
                <Text style={[styles.privacyHeading, { color: colors.primary }]}>2. Géolocalisation & Rayon 500m</Text>
                <Text style={[styles.privacyBody, { color: colors.textSecondary }]}>
                  Pour votre sécurité, vos coordonnées GPS exactes sont stockées de façon chiffrée. Sur les cartes publiques, votre annonce est positionnée sous un périmètre flouté de 500m.
                </Text>
              </View>

              <View style={styles.privacySection}>
                <Text style={[styles.privacyHeading, { color: colors.primary }]}>3. Droit d'accès et de suppression</Text>
                <Text style={[styles.privacyBody, { color: colors.textSecondary }]}>
                  Vous pouvez à tout moment demander la modification ou la suppression complète de votre compte et de vos annonces depuis cet écran ou par e-mail au support.
                </Text>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  scrollContent: {
    paddingHorizontal: Spacing.pageMargin,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl * 2,
    gap: Spacing.lg,
  },
  section: {
    gap: Spacing.xs,
  },
  sectionHeaderTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.light.textSecondary,
    paddingHorizontal: Spacing.xs,
  },
  card: {
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.default,
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '40',
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md + 2,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  rowRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.light.text,
  },
  rowValue: {
    fontSize: 13,
    color: Colors.light.textSecondary,
  },
  statusBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: Colors.light.outlineVariant + '40',
  },
  dangerZone: {
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.turquoiseSoft,
  },
  logoutBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.light.primary,
  },
  deleteAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
  },
  deleteAccountText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.light.error,
  },
  modalOverlayCenter: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.pageMargin,
  },
  modalCardCenter: {
    width: '100%',
    maxHeight: '85%',
    backgroundColor: Colors.light.card,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    gap: Spacing.md,
    shadowColor: Colors.light.text,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.light.text,
  },
  modalSubCenter: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  dangerIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  modalActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
    width: '100%',
    marginTop: Spacing.sm,
  },
  closeBtn: {
    padding: 4,
  },
  wizardTabRow: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: BorderRadius.full,
    gap: 4,
  },
  wizardTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
  },
  wizardTabActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 1,
  },
  wizardTabText: {
    fontSize: 12,
    fontWeight: '600',
  },
  wizardSubTitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  uploadBox: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: BorderRadius.default,
    padding: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadBoxDone: {
    borderStyle: 'solid',
    backgroundColor: Colors.light.card,
  },
  uploadPromptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    width: '100%',
  },
  uploadDoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    width: '100%',
  },
  uploadThumb: {
    width: 52,
    height: 52,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.backgroundElement,
  },
  uploadThumbId: {
    width: 68,
    height: 46,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.light.backgroundElement,
  },
  kycSecurityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.default,
    borderWidth: 1,
  },
  kycSecurityText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '500',
  },
  docTypeRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  docTypeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: BorderRadius.default,
    borderWidth: 1,
  },
  docTypeChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  kycIconBadge: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retakePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: BorderRadius.default,
  },
  retakePillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  uploadTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  uploadSub: {
    fontSize: 12,
  },
  uploadTitleDone: {
    fontSize: 14,
    fontWeight: '700',
  },
  uploadSubDone: {
    fontSize: 12,
    fontWeight: '600',
  },
  themeOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    borderRadius: BorderRadius.default,
    backgroundColor: Colors.light.backgroundElement + '55',
    borderWidth: 1,
    borderColor: Colors.light.outlineVariant + '40',
  },
  themeOptionRowSelected: {
    borderColor: Colors.light.primary,
    backgroundColor: Colors.light.turquoiseSoft + '44',
  },
  themeOptionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.light.text,
  },
  themeOptionLabelSelected: {
    color: Colors.light.primary,
  },
  themeOptionSub: {
    fontSize: 12,
    color: Colors.light.textSecondary,
  },
  deviceCardActive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.light.turquoiseSoft + '55',
    padding: Spacing.md,
    borderRadius: BorderRadius.default,
    borderWidth: 1,
    borderColor: Colors.light.primaryContainer,
  },
  deviceName: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.light.text,
  },
  deviceSub: {
    fontSize: 12,
    color: Colors.light.textSecondary,
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.light.primary,
  },
  supportSubtitle: {
    fontSize: 13,
    color: Colors.light.textSecondary,
    lineHeight: 18,
  },
  faqCard: {
    backgroundColor: Colors.light.backgroundElement + '66',
    borderRadius: BorderRadius.default,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  faqHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  faqQuestion: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.light.text,
    flex: 1,
  },
  faqAnswer: {
    fontSize: 13,
    color: Colors.light.textSecondary,
    lineHeight: 18,
    marginTop: 4,
  },
  privacySection: {
    gap: 4,
  },
  privacyHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.light.primary,
  },
  privacyBody: {
    fontSize: 13,
    color: Colors.light.textSecondary,
    lineHeight: 19,
  },
});
