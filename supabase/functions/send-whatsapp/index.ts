// =============================================================================
// Edge Function: send-whatsapp (proveedor: Twilio)
//
// Envía un mensaje de WhatsApp al cliente usando la API REST de Twilio.
// Misma interfaz que la versión anterior — los clientes no cambian.
//
// Variables de entorno requeridas (supabase secrets set ...):
//   TWILIO_ACCOUNT_SID       - AC...
//   TWILIO_AUTH_TOKEN        - token de la cuenta
//   TWILIO_WHATSAPP_FROM     - p.ej. "whatsapp:+14155238886" (sandbox) o
//                              "whatsapp:+57301..." (número propio aprobado)
//
// Body esperado:
//   {
//     "to": "+573001234567",
//     "type": "entry" | "exit",
//     "parkingName": "Parqueadero Central",
//     "licensePlate": "ABC123",
//     "time": "2026-05-21T15:30:00Z",
//     "amount": 12000,        // solo en "exit"
//     "currency": "COP"       // opcional
//   }
// =============================================================================
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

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

function normalizePhoneE164(raw: string): string {
  // Twilio espera E.164 con '+'. Si entran 10 dígitos, asumimos Colombia (+57).
  const trimmed = raw.trim();
  if (trimmed.startsWith('+')) return '+' + trimmed.slice(1).replace(/[^\d]/g, '');
  const digits = trimmed.replace(/[^\d]/g, '');
  if (digits.length === 10) return `+57${digits}`;
  if (digits.startsWith('57')) return `+${digits}`;
  return `+${digits}`;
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
    const sid = Deno.env.get('TWILIO_ACCOUNT_SID');
    const token = Deno.env.get('TWILIO_AUTH_TOKEN');
    const from = Deno.env.get('TWILIO_WHATSAPP_FROM');
    if (!sid || !token || !from) {
      return json(
        { ok: false, error: 'WhatsApp (Twilio) no está configurado en el servidor' },
        500,
      );
    }

    const payload = (await req.json()) as Payload;
    if (!payload?.to || !payload?.type || !payload?.licensePlate) {
      return json({ ok: false, error: 'Faltan campos obligatorios' }, 400);
    }

    const message = buildMessage(payload);
    const to = `whatsapp:${normalizePhoneE164(payload.to)}`;
    // 'from' ya viene con el prefijo 'whatsapp:' en el secret
    const fromNumber = from.startsWith('whatsapp:') ? from : `whatsapp:${from}`;

    const body = new URLSearchParams({
      To: to,
      From: fromNumber,
      Body: message,
    });

    const r = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: 'Basic ' + btoa(`${sid}:${token}`),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
      },
    );

    const data = await r.json();
    if (!r.ok) {
      return json(
        {
          ok: false,
          error: data?.message ?? 'Twilio API error',
          code: data?.code,
        },
        r.status,
      );
    }
    return json({ ok: true, messageId: data?.sid ?? null, status: data?.status });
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
