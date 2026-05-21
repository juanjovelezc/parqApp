import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase-server';
import { DashboardClient } from './DashboardClient';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: lots } = await supabase
    .from('parking_lots')
    .select('id,name,currency')
    .order('created_at')
    .limit(1);

  if (!lots || lots.length === 0) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="card max-w-md text-center space-y-4">
          <h1 className="text-2xl font-bold">Aún no tienes parqueadero</h1>
          <p className="text-slate-400">Crea el primero para empezar a registrar vehículos.</p>
          <Link href="/parking/setup" className="btn-primary inline-block">
            Crear parqueadero
          </Link>
        </div>
      </main>
    );
  }

  const lot = lots[0];

  const [{ data: inside }, { data: today }] = await Promise.all([
    supabase
      .from('vehicle_logs')
      .select('id,license_plate,customer_phone,vehicle_type,entry_time')
      .eq('parking_lot_id', lot.id)
      .eq('status', 'inside')
      .order('entry_time', { ascending: false }),
    supabase
      .from('vehicle_logs')
      .select('amount_charged,status')
      .eq('parking_lot_id', lot.id)
      .gte('entry_time', new Date(new Date().setHours(0, 0, 0, 0)).toISOString()),
  ]);

  const completed = (today ?? []).filter((r) => r.status === 'completed');
  const todayRevenue = completed.reduce((s, r) => s + Number(r.amount_charged ?? 0), 0);

  return (
    <DashboardClient
      lot={lot}
      initialInside={inside ?? []}
      todayCount={today?.length ?? 0}
      todayRevenue={todayRevenue}
    />
  );
}
