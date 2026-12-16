import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ModalProps } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';
import { Button, ButtonVariant } from './Button';

export interface ModalAction {
  text: string;
  variant?: ButtonVariant;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
}

export interface CustomModalProps extends ModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  message?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm?: () => void;
  confirmVariant?: ButtonVariant;
  actions?: ModalAction[];
  children?: React.ReactNode;
}

export const CustomModal: React.FC<CustomModalProps> = ({
  visible,
  onClose,
  title,
  message,
  icon,
  iconColor,
  confirmText = 'OK',
  cancelText,
  onConfirm,
  confirmVariant = 'primary',
  actions,
  children,
  ...modalProps
}) => {
  const { isDark, colors } = useTheme();

  const handleConfirm = () => {
    if (onConfirm) {
      onConfirm();
    } else {
      onClose();
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      {...modalProps}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View
        style={[
          styles.modalOverlayCenter,
          { backgroundColor: isDark ? 'rgba(0, 0, 0, 0.78)' : 'rgba(0, 0, 0, 0.55)' },
        ]}
      >
        <View
          style={[
            styles.modalCardCenter,
            { backgroundColor: colors.card, borderColor: colors.outlineVariant + '40' },
          ]}
        >
          {/* Header Row */}
          <View style={styles.modalHeader}>
            <View style={styles.modalTitleRow}>
              {icon && (
                <Ionicons
                  name={icon}
                  size={24}
                  color={iconColor || colors.primary}
                  style={{ marginRight: 8 }}
                />
              )}
              <Text style={[styles.modalTitle, { color: colors.text }]}>{title}</Text>
            </View>

            <TouchableOpacity activeOpacity={0.8} onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Subtitle / Message */}
          {message && (
            <Text style={[styles.modalMessage, { color: colors.textSecondary }]}>{message}</Text>
          )}

          {/* Custom Body Children if provided */}
          {children}

          {/* Actions Row */}
          {actions && actions.length > 0 ? (
            <View style={styles.modalActionsColumn}>
              {actions.map((action, idx) => (
                <Button
                  key={idx}
                  title={action.text}
                  variant={action.variant || 'outline'}
                  icon={action.icon}
                  onPress={() => {
                    onClose();
                    action.onPress?.();
                  }}
                />
              ))}
            </View>
          ) : (
            <View style={styles.modalActionsRow}>
              {cancelText && (
                <Button
                  title={cancelText}
                  variant="ghost"
                  onPress={onClose}
                  fullWidth={false}
                />
              )}
              <Button
                title={confirmText}
                variant={confirmVariant}
                onPress={handleConfirm}
                fullWidth={false}
              />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlayCenter: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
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
    borderWidth: 1,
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
    flex: 1,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
  },
  closeBtn: {
    padding: 4,
  },
  modalMessage: {
    fontSize: 14,
    lineHeight: 20,
  },
  modalActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  modalActionsColumn: {
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
});
