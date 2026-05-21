import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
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
import { useMembership } from '@/contexts/MembershipContext';
import { colors, fontSize, radius, spacing } from '@/theme/colors';
import { formatDuration, formatMoney } from '@/utils/format';

interface VehicleInside {
  id: string;
  license_plate: string;
  customer_phone: string;
  vehicle_type: 'car' | 'motorcycle';
  entry_time: string;
}

export default function DashboardScreen({ navigation }: any) {
  const { membership } = useMembership();
  const [vehicles, setVehicles] = useState<VehicleInside[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [stats, setStats] = useState({ todayCount: 0, todayRevenue: 0 });

  const lot = membership?.parkingLot;
  const isAdmin = membership?.role === 'admin';

  const load = useCallback(async () => {
    if (!lot) return;
    const queries: Promise<any>[] = [
      supabase
        .from('vehicle_logs')
        .select('id,license_plate,customer_phone,vehicle_type,entry_time')
        .eq('parking_lot_id', lot.id)
        .eq('status', 'inside')
        .order('entry_time', { ascending: false }),
    ];
    if (isAdmin) {
      queries.push(
        supabase
          .from('vehicle_logs')
          .select('amount_charged,status,exit_time')
          .eq('parking_lot_id', lot.id)
          .gte('entry_time', new Date(new Date().setHours(0, 0, 0, 0)).toISOString()),
      );
    }
    const results = await Promise.all(queries);
    setVehicles((results[0].data as VehicleInside[]) ?? []);
    if (isAdmin) {
      const today = results[1].data ?? [];
      const completed = today.filter((r: any) => r.status === 'completed');
      setStats({
        todayCount: today.length,
        todayRevenue: completed.reduce((s: number, r: any) => s + Number(r.amount_charged ?? 0), 0),
      });
    }
    setLoading(false);
  }, [lot, isAdmin]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(i);
  }, []);

  const counts = useMemo(
    () => ({
      cars: vehicles.filter((v) => v.vehicle_type === 'car').length,
      motos: vehicles.filter((v) => v.vehicle_type === 'motorcycle').length,
    }),
    [vehicles],
  );

  if (!lot) return null;
  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <View style={styles.roleBadgeRow}>
            <Text style={styles.headerLabel}>Parqueadero</Text>
            <View
              style={[
                styles.roleBadge,
                isAdmin
                  ? { backgroundColor: colors.primary + '33' }
                  : { backgroundColor: colors.bgInput },
              ]}
            >
              <Text
                style={[
                  styles.roleText,
                  { color: isAdmin ? colors.primaryLight : colors.textSecondary },
                ]}
              >
                {isAdmin ? 'ADMIN' : 'OPERADOR'}
              </Text>
            </View>
          </View>
          <Text style={styles.headerName} numberOfLines={1}>{lot.name}</Text>
        </View>
        <TouchableOpacity
          onPress={() => navigation.navigate('Settings')}
          style={styles.settingsBtn}
        >
          <Text style={{ color: colors.textPrimary, fontSize: 22 }}>⚙</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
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
        contentContainerStyle={{ paddingBottom: 140 }}
      >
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

        {isAdmin ? (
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
        ) : null}

        {isAdmin ? (
          <View style={styles.adminLinks}>
            <AdminLink emoji="📊" label="Estadísticas" onPress={() => navigation.navigate('Stats')} />
            <AdminLink emoji="👥" label="Equipo" onPress={() => navigation.navigate('Team')} />
            <AdminLink emoji="📋" label="Historial" onPress={() => navigation.navigate('History', { parkingLotId: lot.id })} />
          </View>
        ) : null}

        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>Adentro ahora</Text>
        </View>

        {vehicles.length === 0 ? (
          <Card style={{ marginHorizontal: spacing.md, alignItems: 'center', paddingVertical: spacing.xl }}>
            <Text style={{ color: colors.textSecondary }}>No hay vehículos dentro</Text>
          </Card>
        ) : (
          <View style={{ paddingHorizontal: spacing.md, gap: spacing.sm }}>
            {vehicles.map((item) => {
              const mins = (now - new Date(item.entry_time).getTime()) / 60000;
              const isCar = item.vehicle_type === 'car';
              return (
                <TouchableOpacity
                  key={item.id}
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
            })}
          </View>
        )}
      </ScrollView>

      <View style={styles.fabWrap}>
        <Button
          title="+ Registrar entrada"
          onPress={() => navigation.navigate('VehicleEntry', { parkingLotId: lot.id })}
        />
      </View>
    </SafeAreaView>
  );
}

function AdminLink({ emoji, label, onPress }: { emoji: string; label: string; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.adminLink}>
      <Text style={{ fontSize: 22 }}>{emoji}</Text>
      <Text style={styles.adminLinkText}>{label}</Text>
    </TouchableOpacity>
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
    gap: spacing.md,
  },
  roleBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  roleBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.full },
  roleText: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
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
  adminLinks: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  adminLink: {
    flex: 1,
    backgroundColor: colors.bgElevated,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  adminLinkText: {
    color: colors.textPrimary,
    fontWeight: '600',
    fontSize: fontSize.xs,
    marginTop: 4,
  },
  listHeader: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  listTitle: { color: colors.textPrimary, fontSize: fontSize.lg, fontWeight: '700' },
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
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
