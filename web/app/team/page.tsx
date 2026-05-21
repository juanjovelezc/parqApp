import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentMembership } from '@/lib/membership';
import { createClient } from '@/lib/supabase-server';
import { TeamClient } from './TeamClient';

export const dynamic = 'force-dynamic';

export default async function TeamPage() {
  const membership = await getCurrentMembership();
  if (!membership) redirect('/login');
  if (membership.role !== 'admin') redirect('/dashboard');

  const supabase = createClient();
  const { data: members } = await supabase
    .from('parking_lot_members')
    .select('user_id, role, created_at, profiles ( email, full_name )')
    .eq('parking_lot_id', membership.parkingLot.id)
    .order('created_at');

  const normalized = (members ?? []).map((m: any) => ({
    user_id: m.user_id,
    role: m.role as 'admin' | 'operator',
    created_at: m.created_at as string,
    email: m.profiles?.email ?? '',
    full_name: m.profiles?.full_name ?? '',
  }));

  return (
    <main className="min-h-screen p-6 max-w-4xl mx-auto">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/dashboard" className="text-slate-400 hover:text-white">← Volver</Link>
        <h1 className="text-2xl font-bold">Equipo</h1>
        <div className="w-12" />
      </div>

      <TeamClient
        parkingLotId={membership.parkingLot.id}
        currentUserId={membership.userId}
        initialMembers={normalized}
      />
    </main>
  );
}
