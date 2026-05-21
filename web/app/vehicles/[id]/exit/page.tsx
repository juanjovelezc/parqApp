import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase-server';
import { ExitClient } from './ExitClient';

export const dynamic = 'force-dynamic';

export default async function ExitPage({ params }: { params: { id: string } }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: vehicle } = await supabase
    .from('vehicle_logs')
    .select('id,license_plate,customer_phone,vehicle_type,entry_time,parking_lot_id,status')
    .eq('id', params.id)
    .single();

  if (!vehicle || vehicle.status !== 'inside') {
    return (
      <main className="min-h-screen p-6 max-w-xl mx-auto">
        <div className="card text-center space-y-4">
          <h1 className="text-xl font-bold">Vehículo no disponible</h1>
          <p className="text-slate-400">Es posible que ya haya salido.</p>
          <Link href="/dashboard" className="btn-primary inline-block">Volver al panel</Link>
        </div>
      </main>
    );
  }

  const { data: lot } = await supabase
    .from('parking_lots')
    .select('id,name,currency')
    .eq('id', vehicle.parking_lot_id)
    .single();

  return <ExitClient vehicle={vehicle} lot={lot!} />;
}
