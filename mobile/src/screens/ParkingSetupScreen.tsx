import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Card } from '@/components/Card';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { colors, fontSize, spacing } from '@/theme/colors';

interface Props {
  onCreated?: () => void;
}

export default function ParkingSetupScreen({ onCreated }: Props) {
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [openTime, setOpenTime] = useState('06:00');
  const [closeTime, setCloseTime] = useState('22:00');

  const [carHour, setCarHour] = useState('3000');
  const [carDay, setCarDay] = useState('20000');
  const [motoHour, setMotoHour] = useState('1500');
  const [motoDay, setMotoDay] = useState('10000');

  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    if (!name || !address) {
      return Alert.alert('Faltan datos', 'Ingresa nombre y dirección');
    }
    if (!user) return;
    setLoading(true);

    const schedule = {
      monday: { open: openTime, close: closeTime, closed: false },
      tuesday: { open: openTime, close: closeTime, closed: false },
      wednesday: { open: openTime, close: closeTime, closed: false },
      thursday: { open: openTime, close: closeTime, closed: false },
      friday: { open: openTime, close: closeTime, closed: false },
      saturday: { open: openTime, close: closeTime, closed: false },
      sunday: { open: openTime, close: closeTime, closed: false },
    };

    const { data, error } = await supabase
      .from('parking_lots')
      .insert({
        owner_id: user.id,
        name: name.trim(),
        address: address.trim(),
        city: city.trim() || null,
        phone: phone.trim() || null,
        schedule,
      })
      .select()
      .single();

    if (error || !data) {
      setLoading(false);
      return Alert.alert('Error', error?.message ?? 'No se pudo crear');
    }

    const rates = [
      { parking_lot_id: data.id, vehicle_type: 'car', unit: 'hour', amount: Number(carHour) },
      { parking_lot_id: data.id, vehicle_type: 'car', unit: 'day', amount: Number(carDay) },
      { parking_lot_id: data.id, vehicle_type: 'motorcycle', unit: 'hour', amount: Number(motoHour) },
      { parking_lot_id: data.id, vehicle_type: 'motorcycle', unit: 'day', amount: Number(motoDay) },
    ];
    const { error: rateErr } = await supabase.from('rates').insert(rates);
    setLoading(false);
    if (rateErr) return Alert.alert('Error guardando tarifas', rateErr.message);

    onCreated?.();
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Configura tu parqueadero</Text>
          <Text style={styles.subtitle}>
            Estos datos los puedes editar luego desde Ajustes.
          </Text>

          <Card style={styles.card}>
            <Text style={styles.cardTitle}>Información</Text>
            <Input label="Nombre" value={name} onChangeText={setName} placeholder="Parqueadero Central" />
            <Input label="Dirección" value={address} onChangeText={setAddress} placeholder="Cra 7 # 12-34" />
            <View style={styles.row2}>
              <Input label="Ciudad" value={city} onChangeText={setCity} containerStyle={{ flex: 1 }} />
              <Input
                label="Teléfono"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                containerStyle={{ flex: 1 }}
              />
            </View>
          </Card>

          <Card style={styles.card}>
            <Text style={styles.cardTitle}>Horario</Text>
            <Text style={styles.help}>Aplica a todos los días (puedes ajustarlo después).</Text>
            <View style={styles.row2}>
              <Input
                label="Apertura"
                value={openTime}
                onChangeText={setOpenTime}
                placeholder="06:00"
                containerStyle={{ flex: 1 }}
              />
              <Input
                label="Cierre"
                value={closeTime}
                onChangeText={setCloseTime}
                placeholder="22:00"
                containerStyle={{ flex: 1 }}
              />
            </View>
          </Card>

          <Card style={styles.card}>
            <Text style={styles.cardTitle}>Tarifas autos 🚗</Text>
            <View style={styles.row2}>
              <Input
                label="Por hora (COP)"
                value={carHour}
                onChangeText={setCarHour}
                keyboardType="numeric"
                containerStyle={{ flex: 1 }}
              />
              <Input
                label="Por día (COP)"
                value={carDay}
                onChangeText={setCarDay}
                keyboardType="numeric"
                containerStyle={{ flex: 1 }}
              />
            </View>
          </Card>

          <Card style={styles.card}>
            <Text style={styles.cardTitle}>Tarifas motos 🏍️</Text>
            <View style={styles.row2}>
              <Input
                label="Por hora (COP)"
                value={motoHour}
                onChangeText={setMotoHour}
                keyboardType="numeric"
                containerStyle={{ flex: 1 }}
              />
              <Input
                label="Por día (COP)"
                value={motoDay}
                onChangeText={setMotoDay}
                keyboardType="numeric"
                containerStyle={{ flex: 1 }}
              />
            </View>
          </Card>

          <Button
            title="Guardar y continuar"
            onPress={handleSave}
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
  container: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  title: { color: colors.textPrimary, fontSize: fontSize.xxl, fontWeight: '800' },
  subtitle: { color: colors.textSecondary, marginBottom: spacing.md },
  card: { gap: spacing.md },
  cardTitle: { color: colors.textPrimary, fontSize: fontSize.lg, fontWeight: '700' },
  row2: { flexDirection: 'row', gap: spacing.md },
  help: { color: colors.textMuted, fontSize: fontSize.xs },
});
