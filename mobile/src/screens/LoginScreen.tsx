import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Logo } from '@/components/Logo';
import { colors, fontSize, spacing } from '@/theme/colors';
import {
  authenticateWithBiometrics,
  getBiometricCapabilities,
  isBiometricLoginEnabled,
  readStoredCredentials,
} from '@/lib/biometric';

export default function LoginScreen({ navigation }: any) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricLabel, setBiometricLabel] = useState('Ingresar con biometría');

  useEffect(() => {
    (async () => {
      const enabled = await isBiometricLoginEnabled();
      if (!enabled) return;
      const caps = await getBiometricCapabilities();
      if (!caps.hasHardware || !caps.isEnrolled) return;
      setBiometricAvailable(true);
      setBiometricLabel(
        caps.supportsFaceId
          ? 'Ingresar con Face ID'
          : caps.supportsFingerprint
          ? 'Ingresar con huella'
          : 'Ingresar con biometría',
      );
    })();
  }, []);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Faltan datos', 'Ingresa tu correo y contraseña');
      return;
    }
    setLoading(true);
    const { error } = await signIn(email.trim().toLowerCase(), password);
    setLoading(false);
    if (error) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('No pudimos iniciar sesión', error);
    }
  };

  const handleBiometric = async () => {
    const result = await authenticateWithBiometrics('Inicia sesión en ParqApp');
    if (!result.success) return;
    const creds = await readStoredCredentials();
    if (!creds) {
      Alert.alert('Biometría', 'No encontramos credenciales guardadas');
      return;
    }
    setLoading(true);
    const { error } = await signIn(creds.email, creds.password);
    setLoading(false);
    if (error) Alert.alert('Error', error);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brand}>
            <Logo size={72} />
            <Text style={styles.title}>ParqApp</Text>
            <Text style={styles.subtitle}>Tu parqueadero, en orden</Text>
          </View>

          <View style={styles.form}>
            <Input
              label="Correo"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              placeholder="tu@correo.com"
            />
            <Input
              label="Contraseña"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••••"
            />

            <Button title="Iniciar sesión" onPress={handleLogin} loading={loading} />

            {biometricAvailable ? (
              <Button
                title={biometricLabel}
                onPress={handleBiometric}
                variant="ghost"
              />
            ) : null}

            <TouchableOpacity
              onPress={() => navigation.navigate('SignUp')}
              style={styles.signupLink}
            >
              <Text style={styles.signupText}>
                ¿No tienes cuenta? <Text style={styles.signupHighlight}>Regístrate</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: {
    flexGrow: 1,
    padding: spacing.lg,
    justifyContent: 'center',
  },
  brand: { alignItems: 'center', marginBottom: spacing.xxl },
  title: {
    fontSize: fontSize.display,
    fontWeight: '800',
    color: colors.textPrimary,
    marginTop: spacing.md,
  },
  subtitle: { color: colors.textSecondary, fontSize: fontSize.md, marginTop: 4 },
  form: { gap: spacing.md },
  signupLink: { alignItems: 'center', marginTop: spacing.lg },
  signupText: { color: colors.textSecondary, fontSize: fontSize.sm },
  signupHighlight: { color: colors.primary, fontWeight: '600' },
});
