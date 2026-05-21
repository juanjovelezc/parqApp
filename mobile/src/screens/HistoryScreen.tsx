import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '@/components/Card';
import { supabase } from '@/lib/supabase';
import { colors, fontSize, radius, spacing } from '@/theme/colors';
import { formatDateTime, formatDuration, formatMoney } from '@/utils/format';

interface Log {
  id: string;
  license_plate: string;
  customer_phone: string;
  vehicle_type: 'car' | 'motorcycle';
  entry_time: string;
  exit_time: string | null;
  amount_charged: number | null;
  status: 'inside' | 'completed';
}

export default function HistoryScreen({ navigation, route }: any) {
  const { parkingLotId } = route.params as { parkingLotId: string };
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);
  const [currency, setCurrency] = useState('COP');

  const load = useCallback(async () => {
    const [{ data: l }, { data: lot }] = await Promise.all([
      supabase
        .from('vehicle_logs')
        .select('id,license_plate,customer_phone,vehicle_type,entry_time,exit_time,amount_charged,status')
        .eq('parking_lot_id', parkingLotId)
        .order('entry_time', { ascending: false })
        .limit(200),
      supabase.from('parking_lots').select('currency').eq('id', parkingLotId).single(),
    ]);
    setLogs((l as Log[]) ?? []);
    if (lot) setCurrency(lot.currency ?? 'COP');
    setLoading(false);
  }, [parkingLotId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Historial</Text>
        <View style={{ width: 24 }} />
      </View>

      <FlatList
        data={logs}
        keyExtractor={(it) => it.id}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}
        ListEmptyComponent={
          <Card style={{ alignItems: 'center', padding: spacing.xl }}>
            <Text style={{ color: colors.textSecondary }}>Aún no hay movimientos</Text>
          </Card>
        }
        renderItem={({ item }) => {
          const isCar = item.vehicle_type === 'car';
          const duration =
            item.exit_time
              ? (new Date(item.exit_time).getTime() - new Date(item.entry_time).getTime()) / 60000
              : null;
          return (
            <Card>
              <View style={styles.itemRow}>
                <View
                  style={[
                    styles.iconBox,
                    { backgroundColor: isCar ? colors.car : colors.motorcycle },
                  ]}
                >
                  <Text style={{ fontSize: 18 }}>{isCar ? '🚗' : '🏍️'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.plate}>{item.license_plate}</Text>
                  <Text style={styles.sub}>{item.customer_phone}</Text>
                  <Text style={styles.sub}>
                    {formatDateTime(item.entry_time)}
                    {item.exit_time ? ` → ${formatDateTime(item.exit_time)}` : ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  {item.status === 'inside' ? (
                    <Text style={styles.badgeInside}>DENTRO</Text>
                  ) : (
                    <>
                      <Text style={styles.amount}>
                        {formatMoney(item.amount_charged ?? 0, currency)}
                      </Text>
                      {duration != null && (
                        <Text style={styles.sub}>{formatDuration(duration)}</Text>
                      )}
                    </>
                  )}
                </View>
              </View>
            </Card>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
  },
  back: { color: colors.textPrimary, fontSize: 28 },
  title: { color: colors.textPrimary, fontSize: fontSize.xl, fontWeight: '700' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plate: { color: colors.textPrimary, fontWeight: '800', fontSize: fontSize.md, letterSpacing: 1 },
  sub: { color: colors.textSecondary, fontSize: fontSize.xs },
  amount: { color: colors.success, fontWeight: '700' },
  badgeInside: {
    color: colors.warning,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
});
