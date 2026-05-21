import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase-server';
import { formatDateTime, formatDuration, formatMoney } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function HistoryPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: lot } = await supabase
    .from('parking_lots')
    .select('id,currency')
    .order('created_at')
    .limit(1)
    .single();
  if (!lot) redirect('/parking/setup');

  const { data: logs } = await supabase
    .from('vehicle_logs')
    .select('id,license_plate,customer_phone,vehicle_type,entry_time,exit_time,amount_charged,status,whatsapp_entry_sent,whatsapp_exit_sent')
    .eq('parking_lot_id', lot.id)
    .order('entry_time', { ascending: false })
    .limit(200);

  return (
    <main className="min-h-screen p-6 max-w-5xl mx-auto">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/dashboard" className="text-slate-400 hover:text-white">← Volver</Link>
        <h1 className="text-2xl font-bold">Historial</h1>
        <div className="w-12" />
      </div>

      <div className="card overflow-hidden p-0">
        <table className="w-full">
          <thead className="text-left text-xs text-slate-500 uppercase tracking-wider">
            <tr className="border-b border-border">
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">Placa</th>
              <th className="px-4 py-3 hidden sm:table-cell">Celular</th>
              <th className="px-4 py-3">Entrada → Salida</th>
              <th className="px-4 py-3">Tiempo</th>
              <th className="px-4 py-3 text-right">Cobro</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {(logs ?? []).map((l) => {
              const duration = l.exit_time
                ? (new Date(l.exit_time).getTime() - new Date(l.entry_time).getTime()) / 60000
                : null;
              return (
                <tr key={l.id} className="border-b border-border/50 hover:bg-input/20">
                  <td className="px-4 py-3 text-xl">
                    {l.vehicle_type === 'car' ? '🚗' : '🏍️'}
                  </td>
                  <td className="px-4 py-3 font-extrabold tracking-wider">{l.license_plate}</td>
                  <td className="px-4 py-3 text-slate-400 hidden sm:table-cell">{l.customer_phone}</td>
                  <td className="px-4 py-3 text-slate-300 text-xs">
                    {formatDateTime(l.entry_time)}
                    {l.exit_time ? <> → {formatDateTime(l.exit_time)}</> : null}
                  </td>
                  <td className="px-4 py-3">
                    {duration != null ? formatDuration(duration) : <span className="text-amber-400 font-bold text-xs">DENTRO</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {l.amount_charged != null
                      ? <span className="text-emerald-400 font-bold">{formatMoney(l.amount_charged, lot.currency)}</span>
                      : '—'}
                  </td>
                </tr>
              );
            })}
            {(!logs || logs.length === 0) ? (
              <tr>
                <td colSpan={6} className="text-center text-slate-500 py-10">
                  No hay movimientos aún
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </main>
  );
}
