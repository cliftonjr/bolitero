# AGENTS.md — Bolitero

Reglas operativas obligatorias para cualquier agente o desarrollador que modifique este repositorio.

## 1. Alcance mínimo
- Tocar únicamente los archivos estrictamente necesarios para el requerimiento actual.
- Prohibido realizar refactors no solicitados, renombrados masivos o agregar dependencias externas sin necesidad explícita.
- Modelo de negocio: plataforma SaaS B2B por suscripción para empresas; **sin custodia de apuestas ni liquidación automática**.

## 2. Aislamiento Multi-Tenant estricto
- Toda consulta o mutación de negocio debe validar `empresa_id` y pertenencia en el servidor a partir de la sesión autenticada (nunca desde `body`, `query` o headers manipulables por el cliente).
- **Nunca confiar** en `empresa_id`, `rol`, `estado`, `actor_id` ni `timestamp` enviados por el cliente.
- Reglas por rol:
  - `MASTER`: administración SaaS global (empresas y suscripciones); nunca mezcla operaciones internas de banca sin alcance explícito.
  - `BANQUERO`: acceso estricto a su propia `empresa_id`.
  - `RECOGEDOR`: acceso estricto a su `empresa_id` y únicamente a jugadas/jugadores asignados a su `recogedor_id`.
  - `JUGADOR`: acceso estricto a su `empresa_id` y únicamente a sus propias jugadas (`jugador_id === session.userId`).

## 3. Hora de corte (Cutoff) en servidor
- La validación de hora de corte se calcula **siempre en el servidor** usando la hora del servidor (`new Date()` / reloj inyectado en pruebas), nunca el reloj del cliente.
- Toda hora de corte se normaliza a la zona horaria del sorteo (por defecto `America/New_York`), respetando cambios de horario de verano (DST).
- Una jugada es aceptable únicamente cuando `now < cutoff` (estrictamente menor); en `now >= cutoff` se bloquea creación y aprobación.

## 4. Cero `DELETE` físico y auditoría obligatoria
- **Cero `DELETE` físico** en tablas de negocio (`empresas`, `usuarios`, `sorteos`, `resultados_sorteo`, `jugadas`) y en `audit_events`.
- Toda anulación, rechazo, cancelación o desactivación usa transiciones de estado + `motivo` obligatorio + `actor_id` + registro inmutable en `audit_events`.
- Toda mutación relevante (creación de sorteo, creación de jugada, decisión de jugada, confirmación de resultados) debe registrar un evento en `audit_events`.

## 5. Transacciones SQL atómicas
- La creación de jugadas y las decisiones sobre jugadas (`/api/jugadas`, `/api/jugadas/[id]/decision`, `/api/resultados/confirmar`) deben ejecutarse dentro de transacciones SQL atómicas (`db.transaction(...)`), verificando estado actual y hora de corte dentro de la misma transacción para evitar condiciones de carrera (TOCTOU).

## 6. Estética UI (Cuaderno de banca / archivo — Anti-plantilla IA)
- Canvas principal: `#F6F4EF` (papel cálido de archivo).
- Superficies/tarjetas: `#FFFFFF` con borde fino `1px` (`#D8D2C5`).
- Acento primario: `#0F5132` (esmeralda oscuro de banca).
- Acento secundario / alerta: `#9A3412` (óxido/ámbar).
- Prohibido usar gradientes violetas, neones, glassmorphism o sombras pesadas.
- Uso obligatorio de `tabular-nums` en montos, horas, fechas, contadores y números de jugada.

## 7. Verificación y pruebas obligatorias antes de cerrar
Antes de dar por cerrado cualquier hito se deben ejecutar y pasar:
1. `npm run typecheck`
2. `npm run lint`
3. `npm run test`
4. Revisión aislada del **Auditor** (`.agents/agents/auditor.md`) verificando los hallazgos críticos.
