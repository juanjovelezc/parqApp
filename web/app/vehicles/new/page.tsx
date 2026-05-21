'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase-browser';
import { formatPhone, formatPlate } from '@/lib/format';

export default function NewVehiclePage() {
  const router = useRouter();
  const [parkingLot, setParkingLot] = useState<{ id: string; name: string } | null>(null);
  const [plate, setPlate] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicleType, setVehicleType] = useState<'car' | 'motorcycle'>('car');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from('parking_lot_members')
        .select('parking_lots ( id, name )')
        .eq('user_id', user.id)
        .order('created_at')
        .limit(1)
        .maybeSingle();
      const lot: any = Array.isArray(data?.parking_lots) ? data?.parking_lots[0] : data?.parking_lots;
      if (lot) setParkingLot({ id: lot.id, name: lot.name });
    })();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!parkingLot) return;

    const normalizedPlate = formatPlate(plate);
    const normalizedPhone = formatPhone(phone);
    if (normalizedPlate.length < 3) return setError('Placa inválida');
    if (normalizedPhone.replace(/\D/g, '').length < 10) return setError('Celular inválido');

    setLoading(true);
    const supabase = createClient();

    const { data: existing } = await supabase
      .from('vehicle_logs')
      .select('id')
      .eq('parking_lot_id', parkingLot.id)
      .eq('license_plate', normalizedPlate)
      .eq('status', 'inside')
      .maybeSingle();
    if (existing) {
      setLoading(false);
      return setError(`El vehículo ${normalizedPlate} ya está adentro.`);
    }

    const entryTime = new Date().toISOString();
    const { data: log, error: insErr } = await supabase
      .from('vehicle_logs')
      .insert({
        parking_lot_id: parkingLot.id,
        license_plate: normalizedPlate,
        customer_phone: normalizedPhone,
        vehicle_type: vehicleType,
        entry_time: entryTime,
      })
      .select()
      .single();

    if (insErr || !log) {
      setLoading(false);
      return setError(insErr?.message ?? 'No se pudo registrar');
    }

    const { data: notif, error: wErr } = await supabase.functions.invoke('send-whatsapp', {
      body: {
        to: normalizedPhone,
        type: 'entry',
        parkingName: parkingLot.name,
        licensePlate: normalizedPlate,
        time: entryTime,
      },
    });

    const ok = !wErr && notif?.ok;
    await supabase
      .from('vehicle_logs')
      .update({
        whatsapp_entry_sent: !!ok,
        whatsapp_entry_error: ok ? null : (wErr?.message ?? notif?.error ?? null),
      })
      .eq('id', log.id);

    setLoading(false);
    setSuccess(
      ok
        ? `✅ Vehículo registrado. WhatsApp enviado a ${normalizedPhone}.`
        : `⚠️ Vehículo registrado, pero no se pudo enviar WhatsApp: ${
            wErr?.message ?? notif?.error ?? 'desconocido'
          }`,
    );
    setPlate('');
    setPhone('');
    setTimeout(() => router.push('/dashboard'), 1500);
  };

  return (
    <main className="min-h-screen p-6 max-w-xl mx-auto">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/dashboard" className="text-slate-400 hover:text-white">← Volver</Link>
        <h1 className="text-2xl font-bold">Registrar entrada</h1>
        <div className="w-12" />
      </div>

      <form onSubmit={submit} className="card space-y-5">
        <div>
          <label className="label">Tipo de vehículo</label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setVehicleType('car')}
              className={`rounded-xl py-4 font-bold border-2 transition ${
                vehicleType === 'car'
                  ? 'bg-car border-car'
                  : 'bg-input border-border hover:border-car'
              }`}
            >
              🚗 Auto
            </button>
            <button
              type="button"
              onClick={() => setVehicleType('motorcycle')}
              className={`rounded-xl py-4 font-bold border-2 transition ${
                vehicleType === 'motorcycle'
                  ? 'bg-moto border-moto'
                  : 'bg-input border-border hover:border-moto'
              }`}
            >
              🏍️ Moto
            </button>
          </div>
        </div>

        <div>
          <label className="label">Placa</label>
          <input
            className="input text-2xl font-extrabold tracking-widest uppercase"
            value={plate}
            onChange={(e) => setPlate(formatPlate(e.target.value))}
            maxLength={7}
            required
            placeholder="ABC123"
          />
        </div>

        <div>
          <label className="label">Celular del cliente</label>
          <input
            className="input"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+57 300 1234567"
            required
          />
          <p className="text-xs text-slate-500 mt-1">
            Le enviaremos un WhatsApp con la confirmación.
          </p>
        </div>

        {error ? (
          <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
            {error}
          </div>
        ) : null}
        {success ? (
          <div className="text-sm text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
            {success}
          </div>
        ) : null}

        <button type="submit" className="btn-primary w-full" disabled={loading || !parkingLot}>
          {loading ? 'Registrando…' : 'Registrar entrada'}
        </button>
      </form>
    </main>
  );
}
