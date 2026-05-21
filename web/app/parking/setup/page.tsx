'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase-browser';

export default function ParkingSetupPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [openTime, setOpenTime] = useState('06:00');
  const [closeTime, setCloseTime] = useState('22:00');
  const [carHour, setCarHour] = useState('3000');
  const [carDay, setCarDay] = useState('20000');
  const [motoHour, setMotoHour] = useState('1500');
  const [motoDay, setMotoDay] = useState('10000');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      router.push('/login');
      return;
    }
    // Si ya pertenece a algún parqueadero como operador, no debería crear uno nuevo
    const { count } = await supabase
      .from('parking_lot_members')
      .select('parking_lot_id', { count: 'exact', head: true });
    if ((count ?? 0) > 0) {
      setLoading(false);
      router.push('/dashboard');
      return;
    }

    const schedule = Object.fromEntries(
      ['monday','tuesday','wednesday','thursday','friday','saturday','sunday'].map((d) => [
        d,
        { open: openTime, close: closeTime, closed: false },
      ]),
    );

    const { data: lot, error: lotErr } = await supabase
      .from('parking_lots')
      .insert({
        owner_id: user.id,
        name: name.trim(),
        address: address.trim(),
        city: city.trim() || null,
        phone: phone.trim() || null,
        schedule,
      })
      .select()
      .single();

    if (lotErr || !lot) {
      setLoading(false);
      setError(lotErr?.message ?? 'No se pudo crear');
      return;
    }

    const rates = [
      { parking_lot_id: lot.id, vehicle_type: 'car', unit: 'hour', amount: Number(carHour) },
      { parking_lot_id: lot.id, vehicle_type: 'car', unit: 'day', amount: Number(carDay) },
      { parking_lot_id: lot.id, vehicle_type: 'motorcycle', unit: 'hour', amount: Number(motoHour) },
      { parking_lot_id: lot.id, vehicle_type: 'motorcycle', unit: 'day', amount: Number(motoDay) },
    ];
    const { error: ratesErr } = await supabase.from('rates').insert(rates);
    setLoading(false);
    if (ratesErr) {
      setError(ratesErr.message);
      return;
    }
    router.push('/dashboard');
    router.refresh();
  };

  return (
    <main className="min-h-screen p-6 max-w-3xl mx-auto">
      <h1 className="text-3xl font-bold mb-1">Configura tu parqueadero</h1>
      <p className="text-slate-400 mb-6">Puedes editar esta información después.</p>

      <form onSubmit={submit} className="space-y-4">
        <div className="card space-y-4">
          <h2 className="font-bold">Información</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Nombre</label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label className="label">Teléfono</label>
              <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Dirección</label>
              <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} required />
            </div>
            <div>
              <label className="label">Ciudad</label>
              <input className="input" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="card space-y-4">
          <h2 className="font-bold">Horario</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Apertura</label>
              <input type="time" className="input" value={openTime} onChange={(e) => setOpenTime(e.target.value)} />
            </div>
            <div>
              <label className="label">Cierre</label>
              <input type="time" className="input" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="card space-y-4">
            <h2 className="font-bold">Tarifas autos 🚗</h2>
            <div>
              <label className="label">Por hora (COP)</label>
              <input type="number" min="0" className="input" value={carHour} onChange={(e) => setCarHour(e.target.value)} />
            </div>
            <div>
              <label className="label">Por día (COP)</label>
              <input type="number" min="0" className="input" value={carDay} onChange={(e) => setCarDay(e.target.value)} />
            </div>
          </div>
          <div className="card space-y-4">
            <h2 className="font-bold">Tarifas motos 🏍️</h2>
            <div>
              <label className="label">Por hora (COP)</label>
              <input type="number" min="0" className="input" value={motoHour} onChange={(e) => setMotoHour(e.target.value)} />
            </div>
            <div>
              <label className="label">Por día (COP)</label>
              <input type="number" min="0" className="input" value={motoDay} onChange={(e) => setMotoDay(e.target.value)} />
            </div>
          </div>
        </div>

        {error ? (
          <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
            {error}
          </div>
        ) : null}

        <button type="submit" className="btn-primary w-full" disabled={loading}>
          {loading ? 'Guardando…' : 'Guardar y continuar'}
        </button>
      </form>
    </main>
  );
}
