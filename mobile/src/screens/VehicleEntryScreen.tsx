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
import * as Haptics from 'expo-haptics';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Card } from '@/components/Card';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { sendWhatsApp } from '@/lib/whatsapp';
import { formatPhone, formatPlate } from '@/utils/format';
import { colors, fontSize, radius, spacing } from '@/theme/colors';

export default function VehicleEntryScreen({ navigation, route }: any) {
  const { parkingLotId } = route.params as { parkingLotId: string };
  const { user } = useAuth();
  const [plate, setPlate] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicleType, setVehicleType] = useState<'car' | 'motorcycle'>('car');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!plate || plate.length < 3) {
      return Alert.alert('Placa inválida', 'Ingresa una placa válida');
    }
    if (!phone || phone.replace(/\D/g, '').length < 8) {
      return Alert.alert('Celular inválido', 'Ingresa un número válido');
    }
    if (!user) return;
    setLoading(true);

    const normalizedPhone = formatPhone(phone);
    const normalizedPlate = formatPlate(plate);

    const { data: existing } = await supabase
      .from('vehicle_logs')
      .select('id')
      .eq('parking_lot_id', parkingLotId)
      .eq('license_plate', normalizedPlate)
      .eq('status', 'inside')
      .maybeSingle();
    if (existing) {
      setLoading(false);
      return Alert.alert('Ya está dentro', `El vehículo ${normalizedPlate} ya está registrado adentro.`);
    }

    const entryTime = new Date().toISOString();

    const { data: log, error } = await supabase
      .from('vehicle_logs')
      .insert({
        parking_lot_id: parkingLotId,
        license_plate: normalizedPlate,
        customer_phone: normalizedPhone,
        vehicle_type: vehicleType,
        entry_time: entryTime,
        status: 'inside',
        created_by: user.id,
      })
      .select()
      .single();

    if (error || !log) {
      setLoading(false);
      return Alert.alert('Error', error?.message ?? 'No se pudo registrar');
    }

    // Notificar por WhatsApp (no bloquea)
    const { data: lot } = await supabase
      .from('parking_lots')
      .select('name')
      .eq('id', parkingLotId)
      .single();

    const whatsapp = await sendWhatsApp({
      to: normalizedPhone,
      type: 'entry',
      parkingName: lot?.name ?? 'Tu parqueadero',
      licensePlate: normalizedPlate,
      time: entryTime,
    });

    await supabase
      .from('vehicle_logs')
      .update({
        whatsapp_entry_sent: whatsapp.ok,
        whatsapp_entry_error: whatsapp.ok ? null : whatsapp.error ?? null,
      })
      .eq('id', log.id);

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setLoading(false);

    Alert.alert(
      'Vehículo registrado',
      whatsapp.ok
        ? `Se envió notificación por WhatsApp a ${normalizedPhone}`
        : `Se registró el ingreso, pero no se pudo enviar WhatsApp: ${whatsapp.error}`,
    );
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Text style={styles.back}>←</Text>
            </TouchableOpacity>
            <Text style={styles.title}>Registrar entrada</Text>
            <View style={{ width: 24 }} />
          </View>

          <Card style={{ gap: spacing.md, marginTop: spacing.md }}>
            <Text style={styles.label}>Tipo de vehículo</Text>
            <View style={styles.typeRow}>
              <TouchableOpacity
                onPress={() => setVehicleType('car')}
                style={[
                  styles.typeBtn,
                  vehicleType === 'car' && {
                    backgroundColor: colors.car,
                    borderColor: colors.car,
                  },
                ]}
              >
                <Text style={styles.typeEmoji}>🚗</Text>
                <Text style={styles.typeText}>Auto</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setVehicleType('motorcycle')}
                style={[
                  styles.typeBtn,
                  vehicleType === 'motorcycle' && {
                    backgroundColor: colors.motorcycle,
                    borderColor: colors.motorcycle,
                  },
                ]}
              >
                <Text style={styles.typeEmoji}>🏍️</Text>
                <Text style={styles.typeText}>Moto</Text>
              </TouchableOpacity>
            </View>

            <Input
              label="Placa"
              value={plate}
              onChangeText={(t) => setPlate(formatPlate(t))}
              autoCapitalize="characters"
              placeholder="ABC123"
              style={{ letterSpacing: 2, fontWeight: '800', fontSize: 22 }}
              maxLength={7}
            />

            <Input
              label="Celular del cliente"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="+57 300 1234567"
              hint="Le enviaremos un WhatsApp con el aviso de ingreso"
            />
          </Card>

          <Button
            title="Registrar entrada"
            onPress={handleSubmit}
            loading={loading}
            style={{ marginTop: spacing.lg }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { padding: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { color: colors.textPrimary, fontSize: 28 },
  title: { color: colors.textPrimary, fontSize: fontSize.xl, fontWeight: '700' },
  label: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '500' },
  typeRow: { flexDirection: 'row', gap: spacing.md },
  typeBtn: {
    flex: 1,
    backgroundColor: colors.bgInput,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.border,
  },
  typeEmoji: { fontSize: 32 },
  typeText: { color: colors.white, fontWeight: '700', marginTop: 4 },
});
