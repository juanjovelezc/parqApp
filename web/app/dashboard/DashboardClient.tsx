'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase-browser';
import { formatDuration, formatMoney } from '@/lib/format';

interface VehicleInside {
  id: string;
  license_plate: string;
  customer_phone: string;
  vehicle_type: 'car' | 'motorcycle';
  entry_time: string;
}

interface Props {
  lot: { id: string; name: string; currency: string };
  initialInside: VehicleInside[];
  todayCount: number;
  todayRevenue: number;
}

export function DashboardClient({ lot, initialInside, todayCount, todayRevenue }: Props) {
  const router = useRouter();
  const [vehicles, setVehicles] = useState<VehicleInside[]>(initialInside);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(i);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`vehicle_logs:${lot.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'vehicle_logs', filter: `parking_lot_id=eq.${lot.id}` },
        () => router.refresh(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [lot.id, router]);

  const counts = useMemo(
    () => ({
      cars: vehicles.filter((v) => v.vehicle_type === 'car').length,
      motos: vehicles.filter((v) => v.vehicle_type === 'motorcycle').length,
    }),
    [vehicles],
  );

  useEffect(() => setVehicles(initialInside), [initialInside]);

  const signOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    <main className="min-h-screen">
      <header className="border-b border-border bg-bg/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 uppercase tracking-wider">Parqueadero</div>
            <div className="text-xl font-bold">{lot.name}</div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/parking/settings" className="btn-secondary text-sm">
              Ajustes
            </Link>
            <button onClick={signOut} className="btn-secondary text-sm">
              Salir
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto p-6 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard icon="🚗" value={counts.cars} label="Autos dentro" color="text-car" />
          <StatCard icon="🏍️" value={counts.motos} label="Motos dentro" color="text-moto" />
          <StatCard value={todayCount} label="Movimientos hoy" />
          <StatCard
            value={formatMoney(todayRevenue, lot.currency)}
            label="Ingresos de hoy"
            small
          />
        </div>

        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Adentro ahora</h2>
          <div className="flex gap-2">
            <Link href="/vehicles/history" className="btn-secondary text-sm">
              Historial
            </Link>
            <Link href="/vehicles/new" className="btn-primary text-sm">
              + Registrar entrada
            </Link>
          </div>
        </div>

        {vehicles.length === 0 ? (
          <div className="card text-center text-slate-400">No hay vehículos dentro</div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {vehicles.map((v) => {
              const mins = (now - new Date(v.entry_time).getTime()) / 60000;
              const isCar = v.vehicle_type === 'car';
              return (
                <Link key={v.id} href={`/vehicles/${v.id}/exit`} className="card hover:border-primary transition group">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center text-xl ${
                        isCar ? 'bg-car' : 'bg-moto'
                      }`}
                    >
                      {isCar ? '🚗' : '🏍️'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-extrabold text-lg tracking-wider">{v.license_plate}</div>
                      <div className="text-sm text-slate-400 truncate">{v.customer_phone}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-primary-light font-bold">{formatDuration(mins)}</div>
                      <div className="text-xs text-slate-500">dentro</div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

function StatCard({
  icon,
  value,
  label,
  color,
  small,
}: {
  icon?: string;
  value: string | number;
  label: string;
  color?: string;
  small?: boolean;
}) {
  return (
    <div className="card">
      {icon ? <div className="text-2xl mb-2">{icon}</div> : null}
      <div className={`${small ? 'text-xl' : 'text-3xl'} font-extrabold ${color ?? ''}`}>{value}</div>
      <div className="text-xs text-slate-400 mt-1">{label}</div>
    </div>
  );
}
