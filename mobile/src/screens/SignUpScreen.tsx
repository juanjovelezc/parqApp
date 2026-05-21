import React, { useState } from 'react';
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
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import {
  enableBiometricLogin,
  getBiometricCapabilities,
} from '@/lib/biometric';
import { colors, fontSize, spacing } from '@/theme/colors';

export default function SignUpScreen({ navigation }: any) {
  const { signUp, signIn } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSignUp = async () => {
    if (!fullName.trim()) return Alert.alert('Falta tu nombre');
    if (!email.trim()) return Alert.alert('Falta el correo');
    if (password.length < 8)
      return Alert.alert('Contraseña débil', 'Debe tener al menos 8 caracteres');
    if (password !== password2) return Alert.alert('Las contraseñas no coinciden');

    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();
    const { error } = await signUp(cleanEmail, password, fullName.trim());
    if (error) {
      setLoading(false);
      return Alert.alert('No pudimos registrarte', error);
    }
    // intentar iniciar sesión automáticamente
    const { error: signInError } = await signIn(cleanEmail, password);
    setLoading(false);
    if (signInError) {
      return Alert.alert(
        'Cuenta creada',
        'Revisa tu correo para confirmar y luego inicia sesión.',
      );
    }

    // Ofrecer activar biometría
    const caps = await getBiometricCapabilities();
    if (caps.hasHardware && caps.isEnrolled) {
      Alert.alert(
        'Activar biometría',
        caps.supportsFaceId
          ? '¿Quieres iniciar sesión con Face ID la próxima vez?'
          : '¿Quieres iniciar sesión con tu huella la próxima vez?',
        [
          { text: 'Ahora no', style: 'cancel' },
          {
            text: 'Sí, activar',
            onPress: async () => {
              try {
                await enableBiometricLogin(cleanEmail, password);
              } catch (e) {
                Alert.alert('Error', (e as Error).message);
              }
            },
          },
        ],
      );
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={styles.title}>Crea tu cuenta</Text>
            <Text style={styles.subtitle}>Administra tu parqueadero en minutos</Text>
          </View>

          <View style={styles.form}>
            <Input label="Nombre completo" value={fullName} onChangeText={setFullName} />
            <Input
              label="Correo"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
            <Input
              label="Contraseña"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              hint="Mínimo 8 caracteres"
            />
            <Input
              label="Repite la contraseña"
              value={password2}
              onChangeText={setPassword2}
              secureTextEntry
            />

            <Button title="Crear cuenta" onPress={handleSignUp} loading={loading} />

            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.linkWrap}>
              <Text style={styles.linkText}>
                ¿Ya tienes cuenta? <Text style={styles.link}>Inicia sesión</Text>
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
  container: { padding: spacing.lg, paddingTop: spacing.xxl },
  header: { marginBottom: spacing.xl },
  title: { color: colors.textPrimary, fontSize: fontSize.xxl, fontWeight: '800' },
  subtitle: { color: colors.textSecondary, marginTop: 4 },
  form: { gap: spacing.md },
  linkWrap: { alignItems: 'center', marginTop: spacing.lg },
  linkText: { color: colors.textSecondary },
  link: { color: colors.primary, fontWeight: '600' },
});
