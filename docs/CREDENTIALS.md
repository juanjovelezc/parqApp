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
# (también ya están disponibles automáticamente SUPABASE_URL y SUPABASE_ANON_KEY)
```

Esta key **nunca** debe vivir en el cliente. Solo en `supabase secrets`.

## 3. WhatsApp Cloud API — Meta (obligatorio para las notificaciones)

En https://developers.facebook.com → crea una App → agrega producto "WhatsApp":

| Variable | Dónde se usa |
|---|---|
| `WHATSAPP_ACCESS_TOKEN` | Edge Function `send-whatsapp` |
| `WHATSAPP_PHONE_NUMBER_ID` | Edge Function `send-whatsapp` |

Se configuran como secretos en Supabase:

```bash
supabase secrets set WHATSAPP_ACCESS_TOKEN=EAAxxxxxxx
supabase secrets set WHATSAPP_PHONE_NUMBER_ID=1234567890
```

**Importante:**
- En modo "Desarrollo" de Meta solo puedes enviar a números registrados como testers.
- En producción, en los primeros envíos a un cliente que no te haya escrito, **debes** usar una *plantilla* aprobada. Si el cliente ya escribió a tu número en las últimas 24 h, puedes enviar texto libre como hacemos hoy.
- Para escalar, registra una plantilla de tipo `UTILITY` llamada `parking_entry` y `parking_exit` y reemplaza el `text` por `template` en `supabase/functions/send-whatsapp/index.ts`.

Y renumera el resto:

### Alternativa: Twilio WhatsApp

Si prefieres Twilio (sandbox gratuito muy rápido de configurar):

| Variable | Dónde |
|---|---|
| `TWILIO_ACCOUNT_SID` | Edge Function |
| `TWILIO_AUTH_TOKEN` | Edge Function |
| `TWILIO_WHATSAPP_FROM` | Edge Function (ej. `whatsapp:+14155238886`) |

Avísame si prefieres Twilio y reemplazo la edge function.

## 3. EAS (opcional, solo para publicar la app móvil en tiendas)

| Variable | Dónde |
|---|---|
| Cuenta Expo (`npx eas login`) | Build de iOS/Android |
| Cuenta Apple Developer ($99/año) | Solo iOS |
| Cuenta Google Play Developer ($25 único) | Solo Android |

## 4. Dominio + hosting web (opcional)

- **Vercel** (recomendado): deploy gratuito desde GitHub. Solo agrega las dos variables `NEXT_PUBLIC_*`.
- O un dominio propio + Cloudflare / Netlify / cualquier host de Next.js.

## Lista de qué necesito de ti

Si me das los siguientes valores, los integro y dejo la app funcionando end-to-end:

- [ ] `SUPABASE_URL`
- [ ] `SUPABASE_ANON_KEY`
- [ ] `WHATSAPP_ACCESS_TOKEN`
- [ ] `WHATSAPP_PHONE_NUMBER_ID`
- [ ] Lista de números de prueba (si estás en modo desarrollo de Meta)

**No me envíes** la `SUPABASE_SERVICE_ROLE_KEY` por chat: úsala solo localmente con la CLI de Supabase.
