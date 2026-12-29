# Bolitero — MVP Piloto (SaaS B2B)

Plataforma SaaS B2B por suscripción para el registro y control operativo de sorteos y jugadas (**sin custodia de apuestas ni liquidación automática**).

## Stack
- **Next.js App Router** + **TypeScript**
- **Tailwind CSS v4** (estética de cuaderno de banca / archivo)
- **PostgreSQL + Drizzle ORM** con selección automática de driver:
  - **Desarrollo local**: `pg` (`Pool` + `drizzle-orm/node-postgres`) cuando `DATABASE_URL` apunta a `localhost`, `127.0.0.1`, `::1` o cuando `DB_DRIVER=pg`.
  - **Producción (Vercel + Neon)**: `@neondatabase/serverless` (`Pool` + `drizzle-orm/neon-serverless`) para transacciones SQL atómicas sobre Neon.
- **Vitest** para pruebas automatizadas
- **PWA base** (`public/manifest.webmanifest` + `next.config.ts`)

## Reglas operativas clave
Ver [AGENTS.md](./AGENTS.md) y la guía de revisión en [.agents/agents/auditor.md](./.agents/agents/auditor.md):
- Aislamiento multi-tenant estricto por `empresa_id` (y `recogedor_id` / `jugador_id`) resuelto siempre en servidor.
- Validación de hora de corte (`cutoff`) en servidor normalizada a la zona horaria del sorteo (default `America/New_York`, con soporte DST).
- Cero `DELETE` físico en tablas de negocio y `audit_events`; transiciones con `motivo` obligatorio + auditoría inmutable.
- Modalidades `FIJO`, `CORRIDO`, `PARLET` activas y `CENTENA` como flag desactivado por defecto en `empresas`.

## 1. Configuración de entorno

Copia `.env.example` a `.env.local` (ambos `.env` y `.env.local` están ignorados en `.gitignore`):

```bash
cp .env.example .env.local
```

### Desarrollo local (`.env.local` con PostgreSQL local)
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/bolitero"
AUTH_SECRET="dev-secret-change-me-at-least-32-characters-long"
DEFAULT_SORTEO_TIMEZONE="America/New_York"
```
El driver detecta `localhost` / `127.0.0.1` / `::1` (o `DB_DRIVER=pg`) y conecta con `pg` (`node-postgres`) sin exigir WebSockets ni TLS de Neon.

### Producción (Vercel + Neon)
Configura en las variables de entorno de Vercel (`Production`):
```env
DATABASE_URL="postgresql://neondb_owner:PASSWORD@ep-example-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require"
AUTH_SECRET="<secreto-aleatorio-de-minimo-32-caracteres>"
DEFAULT_SORTEO_TIMEZONE="America/New_York"
```
En producción, al usar el host *pooled* de Neon, el cliente selecciona automáticamente `@neondatabase/serverless` (`Pool`).

## 2. Instalación

```bash
npm install
```

## 3. Migración de base de datos (Drizzle)

Tanto `drizzle.config.ts` como `src/db/seed.ts` cargan `.env.local` automáticamente en local (sin sobrescribir variables ya definidas en el entorno):

```bash
npm run db:generate
npm run db:migrate
```

Alternativa rápida en entorno piloto:

```bash
npm run db:push
```

## 4. Seed inicial

Crea **1 Master**, **1 Empresa** (`Banca Central Piloto`, `centena_habilitada = false`), **1 Banquero** titular de la empresa, **1 Recogedor**, **1 Jugador** asignado al recogedor y un sorteo inicial abierto:

```bash
npm run db:seed
```

Credenciales locales generadas por el seed:
- **Master**: `master@bolitero.local` / `Master1234!`
- **Banquero (Empresa)**: `banquero@bolitero.local` / `Banquero1234!`
- **Recogedor**: `recogedor@bolitero.local` / `Recogedor1234!`
- **Jugador**: `jugador@bolitero.local` / `Jugador1234!`

## 5. Ejecución local y verificaciones

```bash
npm run dev
```

Verificaciones obligatorias antes de cerrar cambios:

```bash
npm run typecheck
npm run lint
npm run test
```

Modo interactivo de pruebas:

```bash
npm run test:watch
```
