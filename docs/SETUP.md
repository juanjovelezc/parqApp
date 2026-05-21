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

## 4. WhatsApp Cloud API (Meta)

1. Crea una **App** en [https://developers.facebook.com](https://developers.facebook.com).
2. Agrega el producto **WhatsApp**.
3. Obtén:
   - `WHATSAPP_PHONE_NUMBER_ID` (en la sección API Setup)
   - **Access Token permanente** (mediante "System User" + token sin expiración)
4. Si vas a usar texto libre, asegúrate de que el cliente te haya escrito antes (ventana de 24h) **o** usa plantillas aprobadas.
5. En modo desarrollo, agrega los números de prueba en el panel.

Alternativa más sencilla: **Twilio WhatsApp Sandbox** — cambia el endpoint en `supabase/functions/send-whatsapp/index.ts`.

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
supabase secrets set WHATSAPP_ACCESS_TOKEN=EAAxxxxxxxx
supabase secrets set WHATSAPP_PHONE_NUMBER_ID=1234567890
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
