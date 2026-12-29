import { auditEvents, type RolUsuario } from "@/db/schema";

export type AuditEntidad =
  | "EMPRESA"
  | "USUARIO"
  | "SORTEO"
  | "RESULTADO_SORTEO"
  | "JUGADA";

export interface AuditEventInput {
  empresaId: string | null;
  actorId: string;
  actorRol: RolUsuario;
  entidad: AuditEntidad;
  entidadId: string;
  accion: string;
  estadoAnterior?: string | null;
  estadoNuevo?: string | null;
  motivo?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AuditEventRecord {
  empresaId: string | null;
  actorId: string;
  actorRol: RolUsuario;
  entidad: AuditEntidad;
  entidadId: string;
  accion: string;
  estadoAnterior: string | null;
  estadoNuevo: string | null;
  motivo: string | null;
  metadata: Record<string, unknown>;
}

export interface AuditInsertedRow {
  id: string;
  empresaId: string | null;
  actorId: string;
  actorRol: RolUsuario;
  entidad: string;
  entidadId: string;
  accion: string;
  estadoAnterior: string | null;
  estadoNuevo: string | null;
  motivo: string | null;
  metadata: Record<string, unknown>;
}

export interface AuditInsertExecutor {
  insert(table: typeof auditEvents): {
    values(record: AuditEventRecord): {
      returning(): PromiseLike<AuditInsertedRow[]>;
    };
  };
}

export function buildAuditEventRecord(input: AuditEventInput): AuditEventRecord {
  if (!input.actorId.trim()) {
    throw new Error("actorId es obligatorio para registrar un evento de auditoría.");
  }
  if (!input.entidadId.trim()) {
    throw new Error("entidadId es obligatorio para registrar un evento de auditoría.");
  }
  if (!input.accion.trim()) {
    throw new Error("accion es obligatoria para registrar un evento de auditoría.");
  }

  return {
    empresaId: input.empresaId ?? null,
    actorId: input.actorId,
    actorRol: input.actorRol,
    entidad: input.entidad,
    entidadId: input.entidadId,
    accion: input.accion.trim().toUpperCase(),
    estadoAnterior: input.estadoAnterior ?? null,
    estadoNuevo: input.estadoNuevo ?? null,
    motivo: input.motivo?.trim() || null,
    metadata: input.metadata ?? {},
  };
}

/**
 * Inserta un evento inmutable en audit_events (nunca UPDATE ni DELETE).
 * Debe invocarse dentro de la misma transacción SQL de la mutación de negocio.
 */
export async function recordAuditEvent(
  executor: AuditInsertExecutor,
  input: AuditEventInput
) {
  const record = buildAuditEventRecord(input);
  const [inserted] = await executor
    .insert(auditEvents)
    .values(record)
    .returning();
  return inserted;
}
