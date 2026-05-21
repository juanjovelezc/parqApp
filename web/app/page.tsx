import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase-server';

export default async function HomePage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect('/dashboard');

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-2xl text-center space-y-6">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-primary to-primary-light text-3xl font-black text-white shadow-xl">
          P
        </div>
        <h1 className="text-5xl md:text-6xl font-black bg-gradient-to-br from-white to-slate-400 bg-clip-text text-transparent">
          ParqApp
        </h1>
        <p className="text-lg text-slate-300">
          Gestiona las entradas y salidas de tu parqueadero, calcula cobros y avisa a tus clientes por WhatsApp — todo en un lugar.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Link href="/signup" className="btn-primary">Crear cuenta</Link>
          <Link href="/login" className="btn-secondary">Iniciar sesión</Link>
        </div>
        <div className="grid sm:grid-cols-3 gap-4 mt-12 text-left">
          <Feature icon="🅿️" title="Multi-parqueadero" desc="Un operador, un parqueadero, sin mezclar datos." />
          <Feature icon="💬" title="WhatsApp" desc="Avisamos al cliente al entrar y al salir." />
          <Feature icon="🔒" title="Seguridad" desc="Row Level Security en Postgres + HTTPS." />
        </div>
      </div>
    </main>
  );
}

function Feature({ icon, title, desc }: { icon: string; title: string; desc: string }) {
  return (
    <div className="card">
      <div className="text-2xl">{icon}</div>
      <div className="font-semibold mt-2">{title}</div>
      <div className="text-sm text-slate-400 mt-1">{desc}</div>
    </div>
  );
}
