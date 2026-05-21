import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

const KEY_EMAIL = 'parqapp.biometric.email';
const KEY_PASSWORD = 'parqapp.biometric.password';
const KEY_ENABLED = 'parqapp.biometric.enabled';

export interface BiometricCapabilities {
  hasHardware: boolean;
  isEnrolled: boolean;
  supportsFaceId: boolean;
  supportsFingerprint: boolean;
}

export async function getBiometricCapabilities(): Promise<BiometricCapabilities> {
  const [hasHardware, isEnrolled, types] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
    LocalAuthentication.supportedAuthenticationTypesAsync(),
  ]);
  return {
    hasHardware,
    isEnrolled,
    supportsFaceId: types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION),
    supportsFingerprint: types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT),
  };
}

export async function authenticateWithBiometrics(reason = 'Inicia sesión en ParqApp') {
  return LocalAuthentication.authenticateAsync({
    promptMessage: reason,
    fallbackLabel: 'Usar contraseña',
    cancelLabel: 'Cancelar',
    disableDeviceFallback: false,
  });
}

export async function enableBiometricLogin(email: string, password: string) {
  await SecureStore.setItemAsync(KEY_EMAIL, email, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  await SecureStore.setItemAsync(KEY_PASSWORD, password, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    requireAuthentication: true,
  });
  await SecureStore.setItemAsync(KEY_ENABLED, '1');
}

export async function disableBiometricLogin() {
  await Promise.all([
    SecureStore.deleteItemAsync(KEY_EMAIL),
    SecureStore.deleteItemAsync(KEY_PASSWORD),
    SecureStore.deleteItemAsync(KEY_ENABLED),
  ]);
}

export async function isBiometricLoginEnabled(): Promise<boolean> {
  const v = await SecureStore.getItemAsync(KEY_ENABLED);
  return v === '1';
}

export async function readStoredCredentials() {
  const [email, password] = await Promise.all([
    SecureStore.getItemAsync(KEY_EMAIL),
    SecureStore.getItemAsync(KEY_PASSWORD, {
      requireAuthentication: true,
      authenticationPrompt: 'Inicia sesión en ParqApp',
    }),
  ]);
  if (!email || !password) return null;
  return { email, password };
}
