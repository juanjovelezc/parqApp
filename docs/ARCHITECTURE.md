# Arquitectura — ParqApp

## Visión general

```
┌──────────────────────┐      ┌──────────────────────┐
│  Mobile (Expo / RN)  │      │   Web (Next.js 14)   │
│  iOS + Android       │      │   App Router + SSR   │
│  FaceID / Huella     │      │   Realtime updates   │
└──────────┬───────────┘      └──────────┬───────────┘
           │                              │
           │  HTTPS + JWT (Supabase Auth) │
           └──────────────┬───────────────┘
                          │
              ┌───────────▼─────────────┐
              │       Supabase          │
              │  ┌─────────────────┐    │
              │  │  Postgres + RLS │    │
              │  │  - profiles     │    │
              │  │  - parking_lots │    │
              │  │  - rates        │    │
              │  │  - vehicle_logs │    │
              │  └─────────────────┘    │
              │  ┌─────────────────┐    │
              │  │  Auth (JWT)     │    │
              │  └─────────────────┘    │
              │  ┌─────────────────┐    │
              │  │  Edge Functions │    │
              │  │  send-whatsapp  │────┼──► Twilio WhatsApp API
              │  │  create-operator│    │
              │  │  delete-operator│    │
              │  └─────────────────┘    │
              └─────────────────────────┘
```

## Por qué escalable

1. **Sin servidor propio**: Supabase corre managed Postgres + Auth + Functions. Escala vertical/horizontal sin cambios de código.
2. **Multi-tenant en la capa de datos**: RLS asegura que cada operador solo vea sus datos. Una sola base de datos puede atender miles de parqueaderos.
3. **Edge Functions sin estado**: el envío de WhatsApp es stateless. Cualquier región responde.
4. **Realtime opcional**: el dashboard web suscribe `postgres_changes` por parqueadero, evitando polling.
5. **Índices clave**:
   - `idx_vehicle_logs_status` para listar "adentro" en O(log n).
   - `idx_vehicle_logs_unique_inside` (parcial, `where status='inside'`) garantiza unicidad en O(1).
   - `idx_vehicle_logs_entry_time desc` acelera el historial.
6. **App móvil con cliente delgado**: toda la lógica de cobro vive en `calculate_charge` (Postgres). Si cambia la regla de cobro, no hay que actualizar la app.

## Seguridad

- **Autenticación** vía Supabase Auth (PBKDF2 + JWT firmado).
- **Autorización** vía RLS por `auth.uid()`. Una operación sin sesión válida es rechazada en SQL.
- **Biometría móvil** con `expo-local-authentication`. Las credenciales se guardan en Keychain (iOS) / Keystore (Android) cifradas y con `requireAuthentication: true` para liberarlas.
- **Headers de seguridad web** (HSTS, CSP-lite, X-Frame-Options) configurados en `next.config.js`.
- **Secrets** (`TWILIO_AUTH_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY`) viven solo como `supabase secrets` — nunca llegan al cliente.
- **Validación**: placas, teléfonos y montos se sanean antes de insertar.
- **Concurrencia**: el índice único parcial sobre `(parking_lot_id, license_plate) WHERE status='inside'` impide registrar dos veces el mismo vehículo si dos operarios lo intentan al mismo tiempo.

## Modelo de roles (migración 002)

```
parking_lot_members
├── parking_lot_id (FK)
├── user_id (FK)
└── role: 'admin' | 'operator'
```

- El usuario que crea el parqueadero queda automáticamente como `admin` (trigger `on_parking_lot_created`).
- El admin crea operadores vía Edge Function `create-operator` (requiere service_role).
- Cualquier miembro puede ver el parqueadero y registrar entradas/salidas.
- Solo el admin puede editar tarifas, editar el parqueadero, ver historial completo, ver estadísticas y gestionar el equipo. Las RLS lo enforcen a nivel de Postgres (no se puede bypassear desde el cliente).

## Crecer a la siguiente etapa

Cuando se quiera reservar puestos en línea, agregar una tabla `bookings` con su propia política y un endpoint público para clientes (vista anónima `available_slots`).
