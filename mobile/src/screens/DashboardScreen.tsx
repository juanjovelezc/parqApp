import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { supabase } from '@/lib/supabase';
import { colors, fontSize, radius, spacing } from '@/theme/colors';
import { formatDuration, formatMoney } from '@/utils/format';

interface ParkingLot {
  id: string;
  name: string;
  currency: string;
}

interface VehicleInside {
  id: string;
  license_plate: string;
  customer_phone: string;
  vehicle_type: 'car' | 'motorcycle';
  entry_time: string;
}

export default function DashboardScreen({ navigation, route }: any) {
  const [lot, setLot] = useState<ParkingLot | null>(null);
  const [vehicles, setVehicles] = useState<VehicleInside[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [stats, setStats] = useState({ todayCount: 0, todayRevenue: 0 });

  const load = useCallback(async () => {
    const { data: lots } = await supabase
      .from('parking_lots')
      .select('id,name,currency')
      .order('created_at')
      .limit(1);
    if (!lots || lots.length === 0) {
      setLot(null);
      setLoading(false);
      return;
    }
    const current = lots[0];
    setLot(current);

    const [{ data: inside }, { data: today }] = await Promise.all([
      supabase
        .from('vehicle_logs')
        .select('id,license_plate,customer_phone,vehicle_type,entry_time')
        .eq('parking_lot_id', current.id)
        .eq('status', 'inside')
        .order('entry_time', { ascending: false }),
      supabase
        .from('vehicle_logs')
        .select('amount_charged,status,exit_time')
        .eq('parking_lot_id', current.id)
        .gte('entry_time', new Date(new Date().setHours(0, 0, 0, 0)).toISOString()),
    ]);

    setVehicles((inside as VehicleInside[]) ?? []);
    const completed = (today ?? []).filter((r: any) => r.status === 'completed');
    setStats({
      todayCount: (today ?? []).length,
      todayRevenue: completed.reduce((s: number, r: any) => s + Number(r.amount_charged ?? 0), 0),
    });
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => {
    load();
  }, [load]));

  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(i);
  }, []);

  const counts = useMemo(() => {
    return {
      cars: vehicles.filter((v) => v.vehicle_type === 'car').length,
      motos: vehicles.filter((v) => v.vehicle_type === 'motorcycle').length,
    };
  }, [vehicles]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (!lot) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Aún no tienes parqueadero</Text>
          <Text style={styles.emptySub}>Crea uno para empezar a registrar vehículos.</Text>
          <Button
            title="Crear parqueadero"
            onPress={() => navigation.navigate('ParkingSetup')}
            style={{ marginTop: spacing.lg }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerLabel}>Parqueadero</Text>
          <Text style={styles.headerName}>{lot.name}</Text>
        </View>
        <TouchableOpacity
          onPress={() => navigation.navigate('Settings')}
          style={styles.settingsBtn}
        >
          <Text style={{ color: colors.textPrimary, fontSize: 22 }}>⚙</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.statsRow}>
        <Card style={[styles.stat, { borderColor: colors.car }]}>
          <Text style={styles.statIcon}>🚗</Text>
          <Text style={styles.statValue}>{counts.cars}</Text>
          <Text style={styles.statLabel}>Autos dentro</Text>
        </Card>
        <Card style={[styles.stat, { borderColor: colors.motorcycle }]}>
          <Text style={styles.statIcon}>🏍️</Text>
          <Text style={styles.statValue}>{counts.motos}</Text>
          <Text style={styles.statLabel}>Motos dentro</Text>
        </Card>
      </View>

      <View style={styles.statsRow}>
        <Card style={styles.stat}>
          <Text style={styles.statLabelTop}>Hoy</Text>
          <Text style={styles.statValue}>{stats.todayCount}</Text>
          <Text style={styles.statLabel}>Movimientos</Text>
        </Card>
        <Card style={styles.stat}>
          <Text style={styles.statLabelTop}>Ingresos hoy</Text>
          <Text style={styles.statValueSm}>
            {formatMoney(stats.todayRevenue, lot.currency)}
          </Text>
        </Card>
      </View>

      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>Adentro ahora</Text>
        <TouchableOpacity onPress={() => navigation.navigate('History', { parkingLotId: lot.id })}>
          <Text style={styles.historyLink}>Ver historial →</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={vehicles}
        keyExtractor={(it) => it.id}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.sm, paddingBottom: 120 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.primary}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
        ListEmptyComponent={
          <Card style={{ alignItems: 'center', paddingVertical: spacing.xl }}>
            <Text style={{ color: colors.textSecondary }}>No hay vehículos dentro</Text>
          </Card>
        }
        renderItem={({ item }) => {
          const mins = (now - new Date(item.entry_time).getTime()) / 60000;
          const isCar = item.vehicle_type === 'car';
          return (
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('VehicleExit', {
                  vehicleId: item.id,
                  parkingLotId: lot.id,
                })
              }
            >
              <Card>
                <View style={styles.itemRow}>
                  <View
                    style={[
                      styles.iconBox,
                      { backgroundColor: isCar ? colors.car : colors.motorcycle },
                    ]}
                  >
                    <Text style={styles.iconText}>{isCar ? '🚗' : '🏍️'}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.plate}>{item.license_plate}</Text>
                    <Text style={styles.phone}>{item.customer_phone}</Text>
                  </View>
                  <View style={styles.timeBox}>
                    <Text style={styles.timeValue}>{formatDuration(mins)}</Text>
                    <Text style={styles.timeLabel}>dentro</Text>
                  </View>
                </View>
              </Card>
            </TouchableOpacity>
          );
        }}
      />

      <View style={styles.fabWrap}>
        <Button
          title="+ Registrar entrada"
          onPress={() =>
            navigation.navigate('VehicleEntry', { parkingLotId: lot.id })
          }
        />
      </View>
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
    paddingBottom: spacing.md,
  },
  headerLabel: { color: colors.textMuted, fontSize: fontSize.xs },
  headerName: { color: colors.textPrimary, fontSize: fontSize.xl, fontWeight: '800' },
  settingsBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  stat: { flex: 1, alignItems: 'flex-start', gap: 2 },
  statIcon: { fontSize: 22, marginBottom: 4 },
  statLabelTop: { color: colors.textMuted, fontSize: fontSize.xs, marginBottom: 4 },
  statValue: { color: colors.textPrimary, fontSize: fontSize.xxl, fontWeight: '800' },
  statValueSm: { color: colors.textPrimary, fontSize: fontSize.lg, fontWeight: '800' },
  statLabel: { color: colors.textSecondary, fontSize: fontSize.xs },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  listTitle: { color: colors.textPrimary, fontSize: fontSize.lg, fontWeight: '700' },
  historyLink: { color: colors.primary, fontSize: fontSize.sm, fontWeight: '600' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: { fontSize: 22 },
  plate: { color: colors.textPrimary, fontSize: fontSize.lg, fontWeight: '800', letterSpacing: 1 },
  phone: { color: colors.textSecondary, fontSize: fontSize.sm },
  timeBox: { alignItems: 'flex-end' },
  timeValue: { color: colors.primary, fontWeight: '700' },
  timeLabel: { color: colors.textMuted, fontSize: fontSize.xs },
  fabWrap: {
    position: 'absolute',
    bottom: spacing.xl,
    left: spacing.lg,
    right: spacing.lg,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  emptyTitle: { color: colors.textPrimary, fontSize: fontSize.xl, fontWeight: '700' },
  emptySub: { color: colors.textSecondary, marginTop: spacing.sm, textAlign: 'center' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
