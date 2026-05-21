'use client';

import { useMemo, useState } from 'react';
import { formatMoney } from '@/lib/format';

interface Row {
  bucket: string;
  total_entries: number;
  total_exits: number;
  revenue: number;
}

type Range = 'daily' | 'monthly' | 'yearly';

export function StatsClient({
  currency,
  daily,
  monthly,
  yearly,
}: {
  currency: string;
  daily: Row[];
  monthly: Row[];
  yearly: Row[];
}) {
  const [range, setRange] = useState<Range>('daily');
  const rows = range === 'daily' ? daily : range === 'monthly' ? monthly : yearly;

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        entries: acc.entries + r.total_entries,
        exits: acc.exits + r.total_exits,
        revenue: acc.revenue + r.revenue,
      }),
      { entries: 0, exits: 0, revenue: 0 },
    );
  }, [rows]);

  const maxRevenue = Math.max(1, ...rows.map((r) => r.revenue));
  const maxEntries = Math.max(1, ...rows.map((r) => r.total_entries));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 flex-wrap">
        <TabButton active={range === 'daily'} onClick={() => setRange('daily')}>
          Día a día (30 días)
        </TabButton>
        <TabButton active={range === 'monthly'} onClick={() => setRange('monthly')}>
          Mes a mes (12 meses)
        </TabButton>
        <TabButton active={range === 'yearly'} onClick={() => setRange('yearly')}>
          Año a año (5 años)
        </TabButton>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <KPI label="Total entradas" value={totals.entries.toLocaleString('es-CO')} />
        <KPI label="Total salidas" value={totals.exits.toLocaleString('es-CO')} />
        <KPI label="Ingresos totales" value={formatMoney(totals.revenue, currency)} />
      </div>

      {/* Gráfico de ingresos */}
      <section className="card">
        <h2 className="font-bold mb-4">Ingresos</h2>
        <Chart
          rows={rows}
          getValue={(r) => r.revenue}
          formatValue={(v) => formatMoney(v, currency)}
          maxValue={maxRevenue}
          range={range}
          color="bg-gradient-to-t from-primary to-primary-light"
        />
      </section>

      {/* Gráfico de movimientos */}
      <section className="card">
        <h2 className="font-bold mb-4">Movimientos</h2>
        <Chart
          rows={rows}
          getValue={(r) => r.total_entries}
          formatValue={(v) => v.toString()}
          maxValue={maxEntries}
          range={range}
          color="bg-gradient-to-t from-emerald-600 to-emerald-400"
        />
      </section>

      {/* Tabla detallada */}
      <section className="card overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-slate-500 uppercase tracking-wider">
            <tr className="border-b border-border">
              <th className="px-4 py-3">{range === 'daily' ? 'Día' : range === 'monthly' ? 'Mes' : 'Año'}</th>
              <th className="px-4 py-3 text-right">Entradas</th>
              <th className="px-4 py-3 text-right">Salidas</th>
              <th className="px-4 py-3 text-right">Ingresos</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.bucket} className="border-b border-border/50">
                <td className="px-4 py-3">{formatBucket(r.bucket, range)}</td>
                <td className="px-4 py-3 text-right">{r.total_entries}</td>
                <td className="px-4 py-3 text-right">{r.total_exits}</td>
                <td className="px-4 py-3 text-right text-emerald-400 font-semibold">
                  {formatMoney(r.revenue, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function Chart({
  rows,
  getValue,
  formatValue,
  maxValue,
  range,
  color,
}: {
  rows: Row[];
  getValue: (r: Row) => number;
  formatValue: (v: number) => string;
  maxValue: number;
  range: Range;
  color: string;
}) {
  if (rows.length === 0) {
    return <div className="text-center text-slate-500 py-8">Sin datos en el período</div>;
  }
  return (
    <div className="flex items-end gap-1 h-48">
      {rows.map((r) => {
        const v = getValue(r);
        const h = Math.max(2, Math.round((v / maxValue) * 100));
        return (
          <div key={r.bucket} className="flex-1 flex flex-col items-center group min-w-0">
            <div
              className={`w-full rounded-t-md ${color} transition-all hover:opacity-80 cursor-pointer relative`}
              style={{ height: `${h}%` }}
              title={`${formatBucket(r.bucket, range)}: ${formatValue(v)}`}
            >
              <div className="opacity-0 group-hover:opacity-100 absolute -top-7 left-1/2 -translate-x-1/2 text-xs bg-elevated border border-border rounded px-2 py-1 whitespace-nowrap z-10">
                {formatValue(v)}
              </div>
            </div>
            <div className="text-[9px] text-slate-500 mt-1 truncate w-full text-center">
              {formatBucketShort(r.bucket, range)}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded-xl font-semibold text-sm transition ${
        active ? 'bg-primary text-white' : 'bg-elevated border border-border hover:border-primary'
      }`}
    >
      {children}
    </button>
  );
}

function KPI({ label, value }: { label: string; value: string }) {
  return (
    <div className="card">
      <div className="text-xs text-slate-500 uppercase tracking-wider">{label}</div>
      <div className="text-2xl font-extrabold mt-1">{value}</div>
    </div>
  );
}

function formatBucket(bucket: string, range: Range) {
  const d = new Date(bucket);
  if (range === 'yearly') return d.getFullYear().toString();
  if (range === 'monthly')
    return d.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
  return d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' });
}

function formatBucketShort(bucket: string, range: Range) {
  const d = new Date(bucket);
  if (range === 'yearly') return d.getFullYear().toString();
  if (range === 'monthly') return d.toLocaleDateString('es-CO', { month: 'short' });
  return d.getDate().toString();
}
