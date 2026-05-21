// =============================================================================
// Edge Function: send-whatsapp
// Envía un mensaje de WhatsApp al cliente usando la WhatsApp Cloud API (Meta).
// Se invoca desde la app cuando se registra entrada o salida del vehículo.
//
// Variables de entorno requeridas (supabase secrets set ...):
//   WHATSAPP_ACCESS_TOKEN     - token permanente del sistema
//   WHATSAPP_PHONE_NUMBER_ID  - ID del número remitente
//
// Body esperado:
//   {
//     "to": "+573001234567",
//     "type": "entry" | "exit",
//     "parkingName": "Parqueadero Central",
//     "licensePlate": "ABC123",
//     "time": "2026-05-21T15:30:00Z",
//     "amount": 12000        // solo en "exit"
//   }
// =============================================================================
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const WHATSAPP_API = 'https://graph.facebook.com/v20.0';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface Payload {
  to: string;
  type: 'entry' | 'exit';
  parkingName: string;
  licensePlate: string;
  time: string;
  amount?: number;
  currency?: string;
}

function normalizePhone(raw: string): string {
  // E.164 sin '+' para la API de WhatsApp
  const digits = raw.replace(/[^\d]/g, '');
  return digits;
}

function buildMessage(p: Payload): string {
  const t = new Date(p.time);
  const time = t.toLocaleString('es-CO', {
    timeZone: 'America/Bogota',
    dateStyle: 'short',
    timeStyle: 'short',
  });
  if (p.type === 'entry') {
    return (
      `🅿️ *${p.parkingName}*\n\n` +
      `Tu vehículo con placa *${p.licensePlate}* ingresó al parqueadero.\n` +
      `🕐 Hora de ingreso: ${time}\n\n` +
      `Te avisaremos cuando salga. ¡Gracias!`
    );
  }
  const amount = (p.amount ?? 0).toLocaleString('es-CO', {
    style: 'currency',
    currency: p.currency ?? 'COP',
    maximumFractionDigits: 0,
  });
  return (
    `🅿️ *${p.parkingName}*\n\n` +
    `Tu vehículo con placa *${p.licensePlate}* salió del parqueadero.\n` +
    `🕐 Hora de salida: ${time}\n` +
    `💵 Total cobrado: ${amount}\n\n` +
    `¡Gracias por preferirnos!`
  );
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const token = Deno.env.get('WHATSAPP_ACCESS_TOKEN');
    const phoneId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');
    if (!token || !phoneId) {
      return json(
        { ok: false, error: 'WhatsApp no está configurado en el servidor' },
        500,
      );
    }

    const payload = (await req.json()) as Payload;
    if (!payload?.to || !payload?.type || !payload?.licensePlate) {
      return json({ ok: false, error: 'Faltan campos obligatorios' }, 400);
    }

    const message = buildMessage(payload);
    const to = normalizePhone(payload.to);

    const r = await fetch(`${WHATSAPP_API}/${phoneId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'text',
        text: { preview_url: false, body: message },
      }),
    });

    const data = await r.json();
    if (!r.ok) {
      return json(
        { ok: false, error: data?.error?.message ?? 'WhatsApp API error', data },
        r.status,
      );
    }
    return json({ ok: true, messageId: data?.messages?.[0]?.id ?? null });
  } catch (err) {
    return json({ ok: false, error: (err as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}
