import React, { useState, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { CustomModal, ModalAction } from '@/components/ui/CustomModal';
import { ButtonVariant } from '@/components/ui/Button';

export interface AppModalOptions {
  title: string;
  message?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  confirmText?: string;
  cancelText?: string;
  confirmVariant?: ButtonVariant;
  onConfirm?: () => void;
  actions?: ModalAction[];
}

type ModalListener = (options: AppModalOptions | null) => void;
let modalListener: ModalListener | null = null;

/**
 * Displays the uniform FindMe CustomModal from anywhere (screens, hooks, or services).
 */
export function showAppModal(options: AppModalOptions): void {
  modalListener?.(options);
}

export function hideAppModal(): void {
  modalListener?.(null);
}

export const ModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [modalOptions, setModalOptions] = useState<AppModalOptions | null>(null);

  useEffect(() => {
    modalListener = (opts) => setModalOptions(opts);
    return () => {
      modalListener = null;
    };
  }, []);

  const handleClose = () => {
    setModalOptions(null);
  };

  return (
    <>
      {children}
      <CustomModal
        visible={modalOptions !== null}
        onClose={handleClose}
        title={modalOptions?.title || ''}
        message={modalOptions?.message}
        icon={modalOptions?.icon || 'information-circle-outline'}
        iconColor={modalOptions?.iconColor}
        confirmText={modalOptions?.confirmText || 'OK'}
        cancelText={modalOptions?.cancelText}
        confirmVariant={modalOptions?.confirmVariant || 'primary'}
        actions={modalOptions?.actions}
        onConfirm={
          modalOptions?.onConfirm
            ? () => {
                const cb = modalOptions.onConfirm;
                handleClose();
                cb?.();
              }
            : handleClose
        }
      />
    </>
  );
};
