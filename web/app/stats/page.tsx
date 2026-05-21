import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentMembership } from '@/lib/membership';
import { createClient } from '@/lib/supabase-server';
import { StatsClient } from './StatsClient';

export const dynamic = 'force-dynamic';

export default async function StatsPage() {
  const membership = await getCurrentMembership();
  if (!membership) redirect('/login');
  if (membership.role !== 'admin') redirect('/dashboard');

  const lot = membership.parkingLot;
  const supabase = createClient();

  const [daily, monthly, yearly] = await Promise.all([
    supabase.rpc('stats_daily', { p_lot: lot.id, p_days: 30 }),
    supabase.rpc('stats_monthly', { p_lot: lot.id, p_months: 12 }),
    supabase.rpc('stats_yearly', { p_lot: lot.id, p_years: 5 }),
  ]);

  return (
    <main className="min-h-screen p-6 max-w-6xl mx-auto">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/dashboard" className="text-slate-400 hover:text-white">← Volver</Link>
        <h1 className="text-2xl font-bold">Estadísticas</h1>
        <div className="w-12" />
      </div>

      <StatsClient
        currency={lot.currency}
        daily={(daily.data ?? []).map(serialize)}
        monthly={(monthly.data ?? []).map(serialize)}
        yearly={(yearly.data ?? []).map(serialize)}
      />
    </main>
  );
}

function serialize(row: any) {
  return {
    bucket: row.bucket as string,
    total_entries: Number(row.total_entries),
    total_exits: Number(row.total_exits),
    revenue: Number(row.revenue),
  };
}
