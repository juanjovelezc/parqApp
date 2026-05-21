import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { supabase } from '@/lib/supabase';
import { sendWhatsApp } from '@/lib/whatsapp';
import { formatDateTime, formatDuration, formatMoney } from '@/utils/format';
import { colors, fontSize, radius, spacing } from '@/theme/colors';

interface Vehicle {
  id: string;
  license_plate: string;
  customer_phone: string;
  vehicle_type: 'car' | 'motorcycle';
  entry_time: string;
}

export default function VehicleExitScreen({ navigation, route }: any) {
  const { vehicleId, parkingLotId } = route.params as { vehicleId: string; parkingLotId: string };
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [lotName, setLotName] = useState('');
  const [currency, setCurrency] = useState('COP');

  useEffect(() => {
    (async () => {
      const [{ data: v }, { data: lot }] = await Promise.all([
        supabase
          .from('vehicle_logs')
          .select('id,license_plate,customer_phone,vehicle_type,entry_time')
          .eq('id', vehicleId)
          .single(),
        supabase
          .from('parking_lots')
          .select('name,currency')
          .eq('id', parkingLotId)
          .single(),
      ]);
      setVehicle(v as Vehicle | null);
      if (lot) {
        setLotName(lot.name);
        setCurrency(lot.currency ?? 'COP');
      }
      setLoading(false);
    })();
  }, [vehicleId, parkingLotId]);

  useEffect(() => {
    if (!vehicle) return;
    const recalc = async () => {
      const exit = new Date().toISOString();
      const { data } = await supabase.rpc('calculate_charge', {
        p_parking_lot_id: parkingLotId,
        p_vehicle_type: vehicle.vehicle_type,
        p_entry: vehicle.entry_time,
        p_exit: exit,
      });
      setAmount(typeof data === 'number' ? data : 0);
    };
    recalc();
    const i = setInterval(() => {
      setNow(Date.now());
      recalc();
    }, 30_000);
    return () => clearInterval(i);
  }, [vehicle, parkingLotId]);

  const handleExit = async () => {
    if (!vehicle || amount == null) return;
    setSubmitting(true);

    const exitTime = new Date().toISOString();
    const { error } = await supabase
      .from('vehicle_logs')
      .update({
        exit_time: exitTime,
        amount_charged: amount,
        status: 'completed',
      })
      .eq('id', vehicle.id);

    if (error) {
      setSubmitting(false);
      return Alert.alert('Error', error.message);
    }

    const whatsapp = await sendWhatsApp({
      to: vehicle.customer_phone,
      type: 'exit',
      parkingName: lotName,
      licensePlate: vehicle.license_plate,
      time: exitTime,
      amount,
      currency,
    });

    await supabase
      .from('vehicle_logs')
      .update({
        whatsapp_exit_sent: whatsapp.ok,
        whatsapp_exit_error: whatsapp.ok ? null : whatsapp.error ?? null,
      })
      .eq('id', vehicle.id);

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSubmitting(false);
    navigation.goBack();
  };

  if (loading || !vehicle) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  const minutes = (now - new Date(vehicle.entry_time).getTime()) / 60000;
  const isCar = vehicle.vehicle_type === 'car';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={styles.back}>←</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Registrar salida</Text>
          <View style={{ width: 24 }} />
        </View>

        <Card style={{ alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.sm }}>
          <View
            style={[
              styles.iconBox,
              { backgroundColor: isCar ? colors.car : colors.motorcycle },
            ]}
          >
            <Text style={{ fontSize: 40 }}>{isCar ? '🚗' : '🏍️'}</Text>
          </View>
          <Text style={styles.plate}>{vehicle.license_plate}</Text>
          <Text style={styles.phone}>{vehicle.customer_phone}</Text>
        </Card>

        <Card style={{ marginTop: spacing.md, gap: spacing.md }}>
          <Row label="Entrada" value={formatDateTime(vehicle.entry_time)} />
          <Row label="Tiempo dentro" value={formatDuration(minutes)} />
          <View style={styles.divider} />
          <View>
            <Text style={styles.totalLabel}>Total a cobrar</Text>
            <Text style={styles.totalValue}>
              {amount != null ? formatMoney(amount, currency) : '—'}
            </Text>
          </View>
        </Card>

        <Button
          title="Confirmar salida y avisar al cliente"
          onPress={handleExit}
          loading={submitting}
          style={{ marginTop: spacing.lg }}
        />
        <Button
          title="Cancelar"
          variant="ghost"
          onPress={() => navigation.goBack()}
          style={{ marginTop: spacing.sm }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { padding: spacing.lg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg },
  back: { color: colors.textPrimary, fontSize: 28 },
  title: { color: colors.textPrimary, fontSize: fontSize.xl, fontWeight: '700' },
  iconBox: {
    width: 80,
    height: 80,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plate: { color: colors.textPrimary, fontSize: fontSize.xxl, fontWeight: '800', letterSpacing: 2 },
  phone: { color: colors.textSecondary, fontSize: fontSize.md },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  rowLabel: { color: colors.textSecondary },
  rowValue: { color: colors.textPrimary, fontWeight: '600' },
  divider: { height: 1, backgroundColor: colors.border },
  totalLabel: { color: colors.textMuted, fontSize: fontSize.sm },
  totalValue: { color: colors.primary, fontSize: fontSize.display, fontWeight: '800' },
});
