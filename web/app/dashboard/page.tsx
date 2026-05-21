import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase-server';
import { getCurrentMembership } from '@/lib/membership';
import { DashboardClient } from './DashboardClient';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const membership = await getCurrentMembership();
  if (!membership) {
    // El admin que aún no creó parqueadero pasa por setup.
    // Un usuario sin membresía cae aquí solo si fue creado pero nadie lo
    // asignó (no debería pasar via flujo normal).
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect('/login');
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

  const { parkingLot: lot, role } = membership;
  const supabase = createClient();

  const [{ data: inside }, { data: today }] = await Promise.all([
    supabase
      .from('vehicle_logs')
      .select('id,license_plate,customer_phone,vehicle_type,entry_time')
      .eq('parking_lot_id', lot.id)
      .eq('status', 'inside')
      .order('entry_time', { ascending: false }),
    role === 'admin'
      ? supabase
          .from('vehicle_logs')
          .select('amount_charged,status')
          .eq('parking_lot_id', lot.id)
          .gte('entry_time', new Date(new Date().setHours(0, 0, 0, 0)).toISOString())
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const completed = (today ?? []).filter((r) => r.status === 'completed');
  const todayRevenue = completed.reduce((s, r) => s + Number(r.amount_charged ?? 0), 0);

  return (
    <DashboardClient
      lot={lot}
      role={role}
      initialInside={inside ?? []}
      todayCount={today?.length ?? 0}
      todayRevenue={todayRevenue}
    />
  );
}
