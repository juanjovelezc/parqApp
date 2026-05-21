import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase-server';
import { SettingsClient } from './SettingsClient';

export const dynamic = 'force-dynamic';

export default async function ParkingSettingsPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: lot } = await supabase
    .from('parking_lots')
    .select('*')
    .order('created_at')
    .limit(1)
    .single();
  if (!lot) redirect('/parking/setup');

  const { data: rates } = await supabase
    .from('rates')
    .select('*')
    .eq('parking_lot_id', lot.id);

  return (
    <main className="min-h-screen p-6 max-w-3xl mx-auto">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/dashboard" className="text-slate-400 hover:text-white">← Volver</Link>
        <h1 className="text-2xl font-bold">Ajustes</h1>
        <div className="w-12" />
      </div>
      <SettingsClient lot={lot} rates={rates ?? []} />
    </main>
  );
}
