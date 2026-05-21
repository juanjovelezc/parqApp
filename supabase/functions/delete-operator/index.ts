// =============================================================================
// Edge Function: delete-operator
//
// Permite a un ADMIN eliminar un operador de su parqueadero.
// Elimina tanto la membresía como la cuenta de Auth (usando service_role).
//
// Body:
//   { "parkingLotId": "uuid", "userId": "uuid" }
// =============================================================================
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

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
    const { parkingLotId, userId } = await req.json();
    if (!parkingLotId || !userId) {
      return json({ ok: false, error: 'Faltan campos' }, 400);
    }

    const userClient = createClient(url, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    // Verificar que el llamante es admin
    const { data: isAdmin } = await userClient.rpc('is_lot_admin', { p_lot: parkingLotId });
    if (!isAdmin) {
      return json({ ok: false, error: 'Solo el admin puede eliminar operadores' }, 403);
    }
    // No permitir auto-eliminación
    const { data: { user } } = await userClient.auth.getUser();
    if (user?.id === userId) {
      return json({ ok: false, error: 'No puedes eliminarte a ti mismo' }, 400);
    }

    // Confirmar que ese userId es realmente un operador de ese parqueadero
    const { data: member } = await userClient
      .from('parking_lot_members')
      .select('role')
      .eq('parking_lot_id', parkingLotId)
      .eq('user_id', userId)
      .maybeSingle();
    if (!member) {
      return json({ ok: false, error: 'El usuario no pertenece al parqueadero' }, 404);
    }
    if (member.role === 'admin') {
      return json({ ok: false, error: 'No se puede eliminar otro admin desde aquí' }, 400);
    }

    const adminClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Eliminamos membresía y luego la cuenta de Auth
    await userClient
      .from('parking_lot_members')
      .delete()
      .eq('parking_lot_id', parkingLotId)
      .eq('user_id', userId);
    await adminClient.auth.admin.deleteUser(userId);

    return json({ ok: true });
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
