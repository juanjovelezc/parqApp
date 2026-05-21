# Guía de Setup — ParqApp

## 1. Crear proyecto en Supabase

1. Ve a [https://supabase.com](https://supabase.com) y crea un nuevo proyecto.
2. Espera a que se provisione (≈2 min).
3. En **Project Settings → API**, copia:
   - `Project URL` → será tu `SUPABASE_URL`
   - `anon public` key → será tu `SUPABASE_ANON_KEY`
   - `service_role` (mantenla **privada**, solo para CLI/edge functions)

## 2. Crear el esquema

Abre el **SQL Editor** del proyecto y ejecuta **EN ORDEN**:

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_roles_and_stats.sql`

La 001 crea:
- Tablas: `profiles`, `parking_lots`, `rates`, `vehicle_logs`
- Función `calculate_charge` (cobro automático)
- Vista `vehicles_inside`
- Triggers de `updated_at` y de creación de perfil
- **Row Level Security** habilitado en todas las tablas

La 002 agrega:
- Tabla `parking_lot_members` con roles `admin` / `operator`
- El creador del parqueadero queda automáticamente como `admin` (trigger)
- Helpers `is_lot_member()`, `is_lot_admin()`, `current_lot_role()`
- RLS reescritas: cualquier miembro puede registrar entradas/salidas, solo el admin edita tarifas, parqueadero o ve estadísticas
- Funciones `stats_daily`, `stats_monthly`, `stats_yearly`

## 3. Configurar Auth

En **Authentication → Providers → Email**:
- Para desarrollo: desactiva "Confirm email" (registro directo).
- Para producción: déjalo activo y configura el SMTP.

En **Authentication → URL Configuration**:
- `Site URL`: `http://localhost:3000`
- Redirect URLs: agrega `parqapp://` (para la app móvil).

## 4. WhatsApp via Twilio

1. Crea cuenta gratuita en [https://www.twilio.com](https://www.twilio.com).
2. Ve a **Messaging → Try it out → Send a WhatsApp message**.
3. Copia:
   - **Account SID** (en el Console)
   - **Auth Token** (en el Console)
   - **WhatsApp From**: `whatsapp:+14155238886` (sandbox compartido)
4. Apunta el **join code** del sandbox (ej. `join silver-dog`).
5. Cada celular que vaya a recibir mensajes debe enviar ese join code al `+1 415 523 8886` una vez. A partir de ahí Twilio les envía mensajes sin más configuración.

Para producción: registra un **WhatsApp Sender** propio en el console de Twilio (te lleva por el trámite de aprobación con Meta) y cambia `TWILIO_WHATSAPP_FROM` al número aprobado.

## 5. Desplegar Edge Function

Instala la [Supabase CLI](https://supabase.com/docs/guides/cli):

```bash
npm install -g supabase
cd supabase
supabase login
supabase link --project-ref <tu-project-ref>
supabase functions deploy send-whatsapp
supabase functions deploy create-operator
supabase functions deploy delete-operator
supabase secrets set TWILIO_ACCOUNT_SID=AC...
supabase secrets set TWILIO_AUTH_TOKEN=...
supabase secrets set TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=eyJhbGc...
```

Verifica:
```bash
supabase functions invoke send-whatsapp --body '{
  "to":"+57300xxxxxxx",
  "type":"entry",
  "parkingName":"Test",
  "licensePlate":"ABC123",
  "time":"2026-05-21T15:00:00Z"
}'
# Importante: el número de prueba debió haber enviado el join code del
# sandbox al +1 415 523 8886 antes. Si no, Twilio responde con error 63007.
```

## 6. App web (Next.js)

```bash
cd web
cp .env.example .env.local
# editar y poner NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY
npm install
npm run dev
# abrir http://localhost:3000
```

Para producción (Vercel):
```bash
vercel
# o:
npm run build && npm start
```

## 7. App móvil (Expo)

```bash
cd mobile
cp .env.example .env
# editar y poner EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY
npm install
npx expo start
```

Escanea el QR con la app **Expo Go** (iOS / Android). Para usar **Face ID** en iOS, necesitas un **development build** (no funciona en Expo Go a partir de SDK 51 — funciona pero con la firma de Expo Go):

```bash
npx expo install expo-dev-client
eas build --profile development --platform ios
# o
eas build --profile development --platform android
```

Compilar para tienda:
```bash
eas build --platform ios --profile production
eas build --platform android --profile production
```

## 8. Verificación de seguridad

- Confirma en Supabase → Authentication → Policies que **TODAS** las tablas tienen RLS activo.
- Cada usuario solo puede ver/editar SUS parqueaderos (probado en las políticas `parking_lots_owner_all`, `rates_owner_all`, `vehicle_logs_owner_all`).
- En producción, agrega tu dominio a "Allowed Origins" y a "Site URL".
- Activa MFA en tu cuenta de Supabase.
