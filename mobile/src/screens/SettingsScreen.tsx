import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { useAuth } from '@/contexts/AuthContext';
import {
  disableBiometricLogin,
  enableBiometricLogin,
  getBiometricCapabilities,
  isBiometricLoginEnabled,
} from '@/lib/biometric';
import { colors, fontSize, spacing } from '@/theme/colors';

export default function SettingsScreen({ navigation }: any) {
  const { user, signOut } = useAuth();
  const [bioEnabled, setBioEnabled] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioLabel, setBioLabel] = useState('Biometría');

  useEffect(() => {
    (async () => {
      const caps = await getBiometricCapabilities();
      setBioAvailable(caps.hasHardware && caps.isEnrolled);
      setBioLabel(
        caps.supportsFaceId ? 'Face ID' : caps.supportsFingerprint ? 'Huella' : 'Biometría',
      );
      setBioEnabled(await isBiometricLoginEnabled());
    })();
  }, []);

  const toggleBiometric = async (value: boolean) => {
    if (!value) {
      await disableBiometricLogin();
      setBioEnabled(false);
      return;
    }
    Alert.prompt?.(
      'Activar ' + bioLabel,
      'Por seguridad, ingresa tu contraseña para enlazarla con tu biometría.',
      async (password?: string) => {
        if (!password || !user?.email) return;
        try {
          await enableBiometricLogin(user.email, password);
          setBioEnabled(true);
        } catch (e) {
          Alert.alert('Error', (e as Error).message);
        }
      },
      'secure-text',
    );
  };

  const handleLogout = async () => {
    Alert.alert('Cerrar sesión', '¿Estás seguro?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Cerrar',
        style: 'destructive',
        onPress: async () => {
          await disableBiometricLogin();
          await signOut();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Ajustes</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        <Card>
          <Text style={styles.section}>Cuenta</Text>
          <Text style={styles.email}>{user?.email}</Text>
        </Card>

        <Card style={{ marginTop: spacing.md }}>
          <Text style={styles.section}>Seguridad</Text>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Iniciar sesión con {bioLabel}</Text>
              <Text style={styles.rowSub}>
                {bioAvailable
                  ? 'Almacenamos tus credenciales cifradas en el dispositivo.'
                  : 'Tu dispositivo no tiene biometría configurada.'}
              </Text>
            </View>
            <Switch
              value={bioEnabled}
              disabled={!bioAvailable}
              onValueChange={toggleBiometric}
              trackColor={{ true: colors.primary, false: colors.border }}
            />
          </View>
        </Card>

        <Button
          title="Cerrar sesión"
          variant="danger"
          onPress={handleLogout}
          style={{ marginTop: spacing.xl }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
  },
  back: { color: colors.textPrimary, fontSize: 28 },
  title: { color: colors.textPrimary, fontSize: fontSize.xl, fontWeight: '700' },
  container: { padding: spacing.md },
  section: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', letterSpacing: 1 },
  email: { color: colors.textPrimary, fontSize: fontSize.md, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  rowLabel: { color: colors.textPrimary, fontSize: fontSize.md, fontWeight: '600' },
  rowSub: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2 },
});
