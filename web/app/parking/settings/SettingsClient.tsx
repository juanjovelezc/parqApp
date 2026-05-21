'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase-browser';

interface Rate {
  id: string;
  vehicle_type: 'car' | 'motorcycle';
  unit: 'hour' | 'day' | 'minute';
  amount: number;
}

interface Lot {
  id: string;
  name: string;
  address: string;
  city: string | null;
  phone: string | null;
}

function rateOf(rates: Rate[], type: 'car' | 'motorcycle', unit: 'hour' | 'day') {
  return rates.find((r) => r.vehicle_type === type && r.unit === unit)?.amount?.toString() ?? '0';
}

export function SettingsClient({ lot, rates }: { lot: Lot; rates: Rate[] }) {
  const router = useRouter();
  const [name, setName] = useState(lot.name);
  const [address, setAddress] = useState(lot.address);
  const [city, setCity] = useState(lot.city ?? '');
  const [phone, setPhone] = useState(lot.phone ?? '');
  const [carHour, setCarHour] = useState(rateOf(rates, 'car', 'hour'));
  const [carDay, setCarDay] = useState(rateOf(rates, 'car', 'day'));
  const [motoHour, setMotoHour] = useState(rateOf(rates, 'motorcycle', 'hour'));
  const [motoDay, setMotoDay] = useState(rateOf(rates, 'motorcycle', 'day'));
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    const supabase = createClient();

    const { error: lotErr } = await supabase
      .from('parking_lots')
      .update({
        name: name.trim(),
        address: address.trim(),
        city: city.trim() || null,
        phone: phone.trim() || null,
      })
      .eq('id', lot.id);
    if (lotErr) {
      setLoading(false);
      return setError(lotErr.message);
    }

    const upserts = [
      { parking_lot_id: lot.id, vehicle_type: 'car', unit: 'hour', amount: Number(carHour) },
      { parking_lot_id: lot.id, vehicle_type: 'car', unit: 'day', amount: Number(carDay) },
      { parking_lot_id: lot.id, vehicle_type: 'motorcycle', unit: 'hour', amount: Number(motoHour) },
      { parking_lot_id: lot.id, vehicle_type: 'motorcycle', unit: 'day', amount: Number(motoDay) },
    ];
    const { error: rErr } = await supabase
      .from('rates')
      .upsert(upserts, { onConflict: 'parking_lot_id,vehicle_type,unit' });

    setLoading(false);
    if (rErr) return setError(rErr.message);
    setNotice('Cambios guardados ✓');
    router.refresh();
  };

  return (
    <form onSubmit={save} className="space-y-4">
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
        <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">{error}</div>
      ) : null}
      {notice ? (
        <div className="text-sm text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">{notice}</div>
      ) : null}

      <button type="submit" className="btn-primary w-full" disabled={loading}>
        {loading ? 'Guardando…' : 'Guardar cambios'}
      </button>
    </form>
  );
}
