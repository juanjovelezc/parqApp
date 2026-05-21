# Credenciales que debes proveer

ParqApp depende de servicios externos. Para que la app funcione de extremo a extremo necesitas:

## 1. Supabase (obligatorio)

Crea un proyecto gratuito en https://supabase.com y copia:

| Variable | Dónde se usa | Visibilidad |
|---|---|---|
| `SUPABASE_URL` | Mobile + Web + Edge Functions | pública |
| `SUPABASE_ANON_KEY` | Mobile + Web | pública (limitada por RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | Solo CLI / despliegues | **PRIVADA** |

En cada app:
- `web/.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `mobile/.env`: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`

## 2. Supabase service role (obligatorio para crear operadores)

La función `create-operator` necesita el service-role key para crear cuentas vía Auth Admin API.

```bash
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=eyJhbGc...
# (SUPABASE_URL y SUPABASE_ANON_KEY ya están disponibles automáticamente)
```

Esta key **nunca** debe vivir en el cliente. Solo en `supabase secrets`.

## 3. Twilio WhatsApp (obligatorio para las notificaciones)

En https://www.twilio.com/console (cuenta gratuita) → **Messaging → Try it out → Send a WhatsApp message**:

| Variable | Dónde se usa | Ejemplo |
|---|---|---|
| `TWILIO_ACCOUNT_SID` | Edge Function `send-whatsapp` | `AC1a2b3c4d…` |
| `TWILIO_AUTH_TOKEN` | Edge Function `send-whatsapp` | (tóken largo en el console) |
| `TWILIO_WHATSAPP_FROM` | Edge Function `send-whatsapp` | `whatsapp:+14155238886` |

Se configuran como secretos en Supabase:

```bash
supabase secrets set TWILIO_ACCOUNT_SID=AC...
supabase secrets set TWILIO_AUTH_TOKEN=...
supabase secrets set TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
```

### Sandbox (lo que vas a usar al principio)

Twilio te da un número compartido (`+1 415 523 8886`) y un *join code* (algo como `join silver-dog`). Pasos:

1. En tu Twilio Console abre **Messaging → Try WhatsApp → Sandbox settings**.
2. Apunta el "join code" que aparece.
3. Cada cliente (y los testers internos) **debe enviar ese código por WhatsApp** al `+1 415 523 8886` UNA vez para autorizar que Twilio les envíe mensajes.
4. A partir de ese momento, tu app les envía mensajes sin más configuración.

Esto es **gratis** y funciona para pruebas. Para producción (envío a clientes que no enviaron el join code):

### Producción

1. Solicitar un **WhatsApp Sender** propio en Twilio (te lleva por un trámite con Meta para usar un número de tu negocio).
2. Twilio te asigna `+57…` o el número que registres.
3. Cambias `TWILIO_WHATSAPP_FROM` al número aprobado.
4. Para enviar a clientes que **no** te han escrito en las últimas 24 horas, registras plantillas (templates) en Twilio Content Builder. Cuando llegue ese momento, te ajusto la edge function para usar `ContentSid` en lugar de `Body`. Mientras estés dentro de la ventana de 24h (el cliente acaba de escribirte o te dio join code), el `Body` libre que usamos hoy funciona perfecto.

## 4. EAS (opcional, solo para publicar la app móvil en tiendas)

| Variable | Dónde |
|---|---|
| Cuenta Expo (`npx eas login`) | Build de iOS/Android |
| Cuenta Apple Developer ($99/año) | Solo iOS |
| Cuenta Google Play Developer ($25 único) | Solo Android |

## 5. Dominio + hosting web (opcional)

- **Vercel** (recomendado): deploy gratuito desde GitHub. Solo agrega las dos variables `NEXT_PUBLIC_*`.
- O un dominio propio + Cloudflare / Netlify / cualquier host de Next.js.

## Lista de qué necesito de ti

Si me das los siguientes valores, los integro y dejo la app funcionando end-to-end:

- [ ] `SUPABASE_URL`
- [ ] `SUPABASE_ANON_KEY`
- [ ] `TWILIO_ACCOUNT_SID`
- [ ] `TWILIO_AUTH_TOKEN`
- [ ] `TWILIO_WHATSAPP_FROM` (tu sandbox number con el prefijo `whatsapp:`)
- [ ] Lista de teléfonos que ya enviaron el join code al sandbox (para probar)

**No me envíes** la `SUPABASE_SERVICE_ROLE_KEY` ni el `TWILIO_AUTH_TOKEN` por chat: confíguralos tú con `supabase secrets set ...` desde tu máquina.
