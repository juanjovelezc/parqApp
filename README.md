# ParqApp — Sistema de Gestión de Parqueaderos

Aplicación completa para administrar parqueaderos de autos y motos, con notificación automática vía WhatsApp al cliente cuando ingresa o sale su vehículo.

## Componentes

| Componente | Tecnología | Ubicación |
|---|---|---|
| **App móvil** (iOS + Android) | Expo (React Native) + TypeScript | `mobile/` |
| **App web** | Next.js 14 + Tailwind CSS | `web/` |
| **Backend / DB** | Supabase (Postgres + Auth + Edge Functions) | `supabase/` |
| **Mensajería** | WhatsApp Cloud API (Meta) | `supabase/functions/send-whatsapp` |

## Características

- Autenticación con email + contraseña (Supabase Auth)
- **Login biométrico (FaceID / TouchID / huella)** en la app móvil
- Registro de parqueadero: nombre, dirección, horarios, teléfono
- Tarifas configurables por hora y por día, separadas para autos y motos
- Registro de entrada con placa + celular del cliente
- **Notificación automática por WhatsApp** al ingreso y a la salida
- Cálculo automático del valor a cobrar al salir
- Dashboard con vehículos actualmente dentro del parqueadero
- Historial de movimientos
- **Seguridad multi-tenant con Row Level Security (RLS)** — cada operador solo ve sus datos
- Diseñado para escalar horizontalmente (sin estado, edge functions, índices apropiados)

## Setup rápido

1. Crear proyecto en [Supabase](https://supabase.com) y copiar `URL` + `anon key`
2. Aplicar el esquema:
   ```bash
   # En el SQL Editor de Supabase, pegar el contenido de:
   supabase/migrations/001_initial_schema.sql
   ```
3. Desplegar la Edge Function de WhatsApp:
   ```bash
   cd supabase
   supabase functions deploy send-whatsapp
   supabase secrets set WHATSAPP_ACCESS_TOKEN=...
   supabase secrets set WHATSAPP_PHONE_NUMBER_ID=...
   ```
4. App móvil:
   ```bash
   cd mobile
   cp .env.example .env   # llenar SUPABASE_URL + SUPABASE_ANON_KEY
   npm install
   npx expo start
   ```
5. App web:
   ```bash
   cd web
   cp .env.example .env.local
   npm install
   npm run dev
   ```

Detalles completos en `docs/SETUP.md`.

## Credenciales necesarias

Ver `docs/CREDENTIALS.md` para la lista completa de credenciales que debes proveer.
