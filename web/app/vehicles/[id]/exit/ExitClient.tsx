'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase-browser';
import { formatDateTime, formatDuration, formatMoney } from '@/lib/format';

interface Vehicle {
  id: string;
  license_plate: string;
  customer_phone: string;
  vehicle_type: 'car' | 'motorcycle';
  entry_time: string;
  parking_lot_id: string;
}

interface Lot {
  id: string;
  name: string;
  currency: string;
}

export function ExitClient({ vehicle, lot }: { vehicle: Vehicle; lot: Lot }) {
  const router = useRouter();
  const [amount, setAmount] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const recalc = async () => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('calculate_charge', {
        p_parking_lot_id: vehicle.parking_lot_id,
        p_vehicle_type: vehicle.vehicle_type,
        p_entry: vehicle.entry_time,
        p_exit: new Date().toISOString(),
      });
      if (!error && typeof data === 'number') setAmount(data);
    };
    recalc();
    const i = setInterval(() => {
      setNow(Date.now());
      recalc();
    }, 30_000);
    return () => clearInterval(i);
  }, [vehicle]);

  const minutes = (now - new Date(vehicle.entry_time).getTime()) / 60000;
  const isCar = vehicle.vehicle_type === 'car';

  const submit = async () => {
    if (amount == null) return;
    setSubmitting(true);
    setError(null);
    const supabase = createClient();
    const exitTime = new Date().toISOString();

    const { error: upErr } = await supabase
      .from('vehicle_logs')
      .update({ exit_time: exitTime, amount_charged: amount, status: 'completed' })
      .eq('id', vehicle.id);
    if (upErr) {
      setSubmitting(false);
      return setError(upErr.message);
    }

    const { data: notif, error: wErr } = await supabase.functions.invoke('send-whatsapp', {
      body: {
        to: vehicle.customer_phone,
        type: 'exit',
        parkingName: lot.name,
        licensePlate: vehicle.license_plate,
        time: exitTime,
        amount,
        currency: lot.currency,
      },
    });
    await supabase
      .from('vehicle_logs')
      .update({
        whatsapp_exit_sent: !wErr && !!notif?.ok,
        whatsapp_exit_error: !wErr && notif?.ok ? null : (wErr?.message ?? notif?.error ?? null),
      })
      .eq('id', vehicle.id);

    router.push('/dashboard');
    router.refresh();
  };

  return (
    <main className="min-h-screen p-6 max-w-xl mx-auto">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/dashboard" className="text-slate-400 hover:text-white">← Volver</Link>
        <h1 className="text-2xl font-bold">Registrar salida</h1>
        <div className="w-12" />
      </div>

      <div className="card text-center space-y-3">
        <div
          className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center text-4xl ${
            isCar ? 'bg-car' : 'bg-moto'
          }`}
        >
          {isCar ? '🚗' : '🏍️'}
        </div>
        <div className="text-3xl font-extrabold tracking-widest">{vehicle.license_plate}</div>
        <div className="text-slate-400">{vehicle.customer_phone}</div>
      </div>

      <div className="card mt-4 space-y-3">
        <Row label="Entrada" value={formatDateTime(vehicle.entry_time)} />
        <Row label="Tiempo dentro" value={formatDuration(minutes)} />
        <div className="border-t border-border pt-4">
          <div className="text-xs text-slate-500 uppercase tracking-wider">Total a cobrar</div>
          <div className="text-4xl font-extrabold text-primary-light mt-1">
            {amount != null ? formatMoney(amount, lot.currency) : '—'}
          </div>
        </div>
      </div>

      {error ? (
        <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2 mt-4">
          {error}
        </div>
      ) : null}

      <button
        type="button"
        onClick={submit}
        className="btn-primary w-full mt-6"
        disabled={submitting || amount == null}
      >
        {submitting ? 'Procesando…' : 'Confirmar salida y avisar al cliente'}
      </button>
      <Link href="/dashboard" className="btn-secondary w-full mt-2 block text-center">
        Cancelar
      </Link>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-400">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}
