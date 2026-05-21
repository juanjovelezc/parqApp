import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '@/components/Card';
import { supabase } from '@/lib/supabase';
import { useMembership } from '@/contexts/MembershipContext';
import { colors, fontSize, radius, spacing } from '@/theme/colors';
import { formatMoney } from '@/utils/format';

type Range = 'daily' | 'monthly' | 'yearly';

interface Row {
  bucket: string;
  total_entries: number;
  total_exits: number;
  revenue: number;
}

export default function StatsScreen({ navigation }: any) {
  const { membership } = useMembership();
  const [range, setRange] = useState<Range>('daily');
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const lot = membership?.parkingLot;
  const currency = lot?.currency ?? 'COP';

  useEffect(() => {
    if (!lot) return;
    (async () => {
      setLoading(true);
      const rpc =
        range === 'daily' ? 'stats_daily' : range === 'monthly' ? 'stats_monthly' : 'stats_yearly';
      const param =
        range === 'daily' ? { p_lot: lot.id, p_days: 30 } :
        range === 'monthly' ? { p_lot: lot.id, p_months: 12 } :
        { p_lot: lot.id, p_years: 5 };
      const { data } = await supabase.rpc(rpc, param);
      setRows((data as Row[] | null) ?? []);
      setLoading(false);
    })();
  }, [lot, range]);

  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, r) => ({
          entries: acc.entries + Number(r.total_entries),
          exits: acc.exits + Number(r.total_exits),
          revenue: acc.revenue + Number(r.revenue),
        }),
        { entries: 0, exits: 0, revenue: 0 },
      ),
    [rows],
  );

  const maxRevenue = Math.max(1, ...rows.map((r) => Number(r.revenue)));

  if (!lot) return null;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Estadísticas</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.tabs}>
        {(['daily', 'monthly', 'yearly'] as Range[]).map((r) => (
          <TouchableOpacity
            key={r}
            onPress={() => setRange(r)}
            style={[styles.tab, range === r && styles.tabActive]}
          >
            <Text style={[styles.tabText, range === r && styles.tabTextActive]}>
              {r === 'daily' ? 'Día' : r === 'monthly' ? 'Mes' : 'Año'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 40 }}>
        <View style={styles.kpis}>
          <Kpi label="Entradas" value={totals.entries.toString()} />
          <Kpi label="Salidas" value={totals.exits.toString()} />
        </View>
        <Card style={{ marginBottom: spacing.md }}>
          <Text style={styles.kpiLabel}>Ingresos totales</Text>
          <Text style={styles.kpiTotalValue}>{formatMoney(totals.revenue, currency)}</Text>
        </Card>

        <Card>
          <Text style={styles.chartTitle}>Ingresos</Text>
          {loading ? (
            <ActivityIndicator color={colors.primary} />
          ) : rows.length === 0 ? (
            <Text style={{ color: colors.textSecondary, textAlign: 'center', paddingVertical: 20 }}>
              Sin datos en el período
            </Text>
          ) : (
            <View style={styles.chartRow}>
              {rows.map((r) => {
                const h = Math.max(2, Math.round((Number(r.revenue) / maxRevenue) * 140));
                return (
                  <View key={r.bucket} style={styles.barWrap}>
                    <View style={[styles.bar, { height: h }]} />
                    <Text style={styles.barLabel}>{formatShort(r.bucket, range)}</Text>
                  </View>
                );
              })}
            </View>
          )}
        </Card>

        <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
          {rows.slice().reverse().map((r) => (
            <Card key={r.bucket} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowBucket}>{formatLong(r.bucket, range)}</Text>
                <Text style={styles.rowMeta}>
                  {Number(r.total_entries)} entradas · {Number(r.total_exits)} salidas
                </Text>
              </View>
              <Text style={styles.rowRevenue}>{formatMoney(Number(r.revenue), currency)}</Text>
            </Card>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <Card style={{ flex: 1 }}>
      <Text style={styles.kpiLabel}>{label}</Text>
      <Text style={styles.kpiValue}>{value}</Text>
    </Card>
  );
}

function formatShort(iso: string, range: Range) {
  const d = new Date(iso);
  if (range === 'yearly') return d.getFullYear().toString();
  if (range === 'monthly') return d.toLocaleDateString('es-CO', { month: 'short' });
  return d.getDate().toString();
}
function formatLong(iso: string, range: Range) {
  const d = new Date(iso);
  if (range === 'yearly') return d.getFullYear().toString();
  if (range === 'monthly')
    return d.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
  return d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' });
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
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.bgElevated,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { color: colors.textSecondary, fontWeight: '600' },
  tabTextActive: { color: colors.white },
  kpis: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md },
  kpiLabel: { color: colors.textMuted, fontSize: fontSize.xs },
  kpiValue: { color: colors.textPrimary, fontSize: fontSize.xxl, fontWeight: '800', marginTop: 4 },
  kpiTotalValue: { color: colors.primaryLight, fontSize: fontSize.xl, fontWeight: '800', marginTop: 4 },
  chartTitle: { color: colors.textPrimary, fontWeight: '700', marginBottom: spacing.md },
  chartRow: { flexDirection: 'row', alignItems: 'flex-end', height: 160, gap: 2 },
  barWrap: { flex: 1, alignItems: 'center', minWidth: 0 },
  bar: { width: '100%', backgroundColor: colors.primary, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  barLabel: { color: colors.textMuted, fontSize: 9, marginTop: 4 },
  rowBucket: { color: colors.textPrimary, fontWeight: '600' },
  rowMeta: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2 },
  rowRevenue: { color: colors.success, fontWeight: '700', alignSelf: 'center' },
});
