'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase-browser';

interface Member {
  user_id: string;
  role: 'admin' | 'operator';
  created_at: string;
  email: string;
  full_name: string;
}

export function TeamClient({
  parkingLotId,
  currentUserId,
  initialMembers,
}: {
  parkingLotId: string;
  currentUserId: string;
  initialMembers: Member[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [members, setMembers] = useState(initialMembers);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(genPassword());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdNotice, setCreatedNotice] = useState<string | null>(null);

  const reset = () => {
    setFullName('');
    setEmail('');
    setPassword(genPassword());
    setError(null);
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreatedNotice(null);
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres');
    setLoading(true);
    const supabase = createClient();
    const { data, error: err } = await supabase.functions.invoke('create-operator', {
      body: { parkingLotId, email: email.trim().toLowerCase(), password, fullName: fullName.trim() },
    });
    setLoading(false);
    if (err || !data?.ok) {
      return setError(err?.message ?? data?.error ?? 'No se pudo crear');
    }
    setCreatedNotice(
      `✅ Operador creado. Comparte: correo ${email.trim().toLowerCase()} / contraseña ${password}`,
    );
    setOpen(false);
    reset();
    router.refresh();
  };

  const remove = async (member: Member) => {
    if (member.user_id === currentUserId) return;
    if (!confirm(`¿Eliminar a ${member.full_name || member.email}? Perderá el acceso definitivamente.`)) {
      return;
    }
    const supabase = createClient();
    const { data, error: err } = await supabase.functions.invoke('delete-operator', {
      body: { parkingLotId, userId: member.user_id },
    });
    if (err || !data?.ok) {
      alert(err?.message ?? data?.error ?? 'No se pudo eliminar');
      return;
    }
    setMembers((prev) => prev.filter((m) => m.user_id !== member.user_id));
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-slate-400 text-sm">
          {members.length} {members.length === 1 ? 'persona' : 'personas'} en tu equipo
        </p>
        <button onClick={() => setOpen(true)} className="btn-primary text-sm">
          + Crear operador
        </button>
      </div>

      {createdNotice ? (
        <div className="text-sm text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-3">
          {createdNotice}
        </div>
      ) : null}

      <div className="card p-0 overflow-hidden">
        {members.map((m) => (
          <div
            key={m.user_id}
            className="flex items-center justify-between gap-4 p-4 border-b border-border/50 last:border-0"
          >
            <div className="min-w-0">
              <div className="font-semibold truncate">{m.full_name || m.email}</div>
              <div className="text-xs text-slate-400 truncate">{m.email}</div>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`text-[10px] font-bold px-2 py-1 rounded-full ${
                  m.role === 'admin'
                    ? 'bg-primary/20 text-primary-light'
                    : 'bg-slate-700 text-slate-300'
                }`}
              >
                {m.role === 'admin' ? 'ADMIN' : 'OPERADOR'}
              </span>
              {m.role === 'operator' ? (
                <button
                  onClick={() => remove(m)}
                  className="text-xs text-red-400 hover:text-red-300"
                  aria-label="Eliminar"
                >
                  Eliminar
                </button>
              ) : (
                m.user_id === currentUserId ? (
                  <span className="text-xs text-slate-500">tú</span>
                ) : null
              )}
            </div>
          </div>
        ))}
      </div>

      {open ? (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-20" onClick={() => setOpen(false)}>
          <form
            onSubmit={create}
            onClick={(e) => e.stopPropagation()}
            className="card w-full max-w-md space-y-4"
          >
            <h2 className="text-xl font-bold">Crear operador</h2>
            <p className="text-xs text-slate-400">
              Tendrá acceso solo para registrar entradas y salidas. No podrá editar tarifas ni ver estadísticas.
            </p>
            <div>
              <label className="label">Nombre completo</label>
              <input
                className="input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label">Correo</label>
              <input
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label">Contraseña temporal</label>
              <div className="flex gap-2">
                <input
                  className="input font-mono"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="btn-secondary text-xs"
                  onClick={() => setPassword(genPassword())}
                >
                  ⟳
                </button>
              </div>
              <p className="text-xs text-slate-500 mt-1">Compártela con el operador.</p>
            </div>
            {error ? (
              <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
                {error}
              </div>
            ) : null}
            <div className="flex gap-2">
              <button type="button" className="btn-secondary flex-1" onClick={() => setOpen(false)}>
                Cancelar
              </button>
              <button type="submit" className="btn-primary flex-1" disabled={loading}>
                {loading ? 'Creando…' : 'Crear'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function genPassword() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < 12; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}
