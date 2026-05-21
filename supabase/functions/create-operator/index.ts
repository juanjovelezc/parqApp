// =============================================================================
// Edge Function: create-operator
//
// Permite a un ADMIN crear una cuenta de operador para SU parqueadero.
// Usa el service-role key para llamar la Auth Admin API (necesario para
// crear cuentas sin que el usuario tenga que registrarse por sí mismo).
//
// Body esperado:
//   {
//     "parkingLotId": "uuid",
//     "email": "operario@correo.com",
//     "password": "TempPass123!",
//     "fullName": "Juan Pérez"
//   }
//
// Devuelve:
//   { ok: true, userId: "uuid" }
//   { ok: false, error: "..." }
//
// Seguridad:
//   - verify_jwt = true en config.toml exige que el llamante tenga sesión.
//   - Validamos que el llamante sea ADMIN del parking_lot que indica.
//   - Solo entonces usamos service_role para crear el usuario.
// =============================================================================
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface Payload {
  parkingLotId: string;
  email: string;
  password: string;
  fullName?: string;
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  try {
    const url = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !anonKey || !serviceKey) {
      return json({ ok: false, error: 'Backend no configurado' }, 500);
    }

    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return json({ ok: false, error: 'Sin sesión' }, 401);
    }

    const body = (await req.json()) as Payload;
    if (!body?.parkingLotId || !body?.email || !body?.password) {
      return json({ ok: false, error: 'Faltan campos' }, 400);
    }
    if (body.password.length < 8) {
      return json({ ok: false, error: 'Contraseña muy corta (mín. 8)' }, 400);
    }

    // Cliente con el JWT del llamante: respeta RLS
    const userClient = createClient(url, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    // Validamos que el llamante sea admin del parking_lot
    const { data: isAdmin, error: adminErr } = await userClient.rpc('is_lot_admin', {
      p_lot: body.parkingLotId,
    });
    if (adminErr) return json({ ok: false, error: adminErr.message }, 500);
    if (!isAdmin) {
      return json({ ok: false, error: 'Solo el admin puede crear operadores' }, 403);
    }

    // Cliente con service role (NO se expone al cliente)
    const adminClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Crear cuenta de Supabase Auth (sin enviar email de confirmación)
    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email: body.email.trim().toLowerCase(),
      password: body.password,
      email_confirm: true, // skip email confirmation flow
      user_metadata: { full_name: body.fullName ?? '' },
    });
    if (createErr || !created?.user) {
      return json(
        { ok: false, error: createErr?.message ?? 'No se pudo crear el usuario' },
        400,
      );
    }

    // Insertar como operador del parqueadero (con la sesión del admin para
    // que dispare la RLS y dejemos invited_by registrado)
    const { error: memErr } = await userClient.from('parking_lot_members').insert({
      parking_lot_id: body.parkingLotId,
      user_id: created.user.id,
      role: 'operator',
    });
    if (memErr) {
      // Si falla, rollback: eliminamos el auth user que acabamos de crear
      await adminClient.auth.admin.deleteUser(created.user.id);
      return json({ ok: false, error: memErr.message }, 500);
    }

    return json({ ok: true, userId: created.user.id });
  } catch (err) {
    return json({ ok: false, error: (err as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}
