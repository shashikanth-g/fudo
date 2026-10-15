import { Alert, Platform } from 'react-native';
import { strings } from '@/config';

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
}

export function confirmAdminAction({
  title,
  message,
  confirmLabel = strings.common.ok,
  cancelLabel = strings.common.cancel,
  isDestructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogOptions) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) {
      onConfirm();
    } else if (onCancel) {
      onCancel();
    }
    return;
  }

  Alert.alert(title, message, [
    {
      text: cancelLabel,
      style: 'cancel',
      onPress: onCancel,
    },
    {
      text: confirmLabel,
      style: isDestructive ? 'destructive' : 'default',
      onPress: onConfirm,
    },
  ]);
}
