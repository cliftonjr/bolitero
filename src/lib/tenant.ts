import type { RolUsuario } from "@/db/schema";

export interface AuthenticatedActor {
  userId: string;
  email: string;
  nombre: string;
  rol: RolUsuario;
  empresaId: string | null;
  recogedorId: string | null;
}

export interface TenantScopedJugada {
  id: string;
  empresaId: string;
  jugadorId: string;
  recogedorId: string | null;
}

export class TenantIsolationError extends Error {
  readonly code = "TENANT_ISOLATION_VIOLATION";
  readonly status = 403;

  constructor(message: string) {
    super(message);
    this.name = "TenantIsolationError";
  }
}

export function requireTenantEmpresaId(actor: AuthenticatedActor): string {
  if (!actor.empresaId) {
    throw new TenantIsolationError(
      "El actor autenticado no pertenece a ninguna empresa operativa."
    );
  }
  return actor.empresaId;
}

export function assertSameEmpresa(
  actor: AuthenticatedActor,
  targetEmpresaId: string
): void {
  const actorEmpresaId = requireTenantEmpresaId(actor);
  if (actorEmpresaId !== targetEmpresaId) {
    throw new TenantIsolationError(
      "Acceso denegado: el recurso pertenece a otra empresa."
    );
  }
}

export function canReadJugada(
  actor: AuthenticatedActor,
  jugada: TenantScopedJugada
): boolean {
  if (!actor.empresaId || actor.empresaId !== jugada.empresaId) {
    return false;
  }

  switch (actor.rol) {
    case "BANQUERO":
      return true;
    case "RECOGEDOR":
      return jugada.recogedorId === actor.userId;
    case "JUGADOR":
      return jugada.jugadorId === actor.userId;
    case "MASTER":
      return false;
  }
}

export function assertCanReadJugada(
  actor: AuthenticatedActor,
  jugada: TenantScopedJugada
): void {
  if (!canReadJugada(actor, jugada)) {
    throw new TenantIsolationError(
      "Acceso denegado: no tiene permisos sobre esta jugada."
    );
  }
}

export function canDecideJugada(
  actor: AuthenticatedActor,
  jugada: TenantScopedJugada
): boolean {
  if (!actor.empresaId || actor.empresaId !== jugada.empresaId) {
    return false;
  }

  if (actor.rol === "BANQUERO") {
    return true;
  }

  if (actor.rol === "RECOGEDOR") {
    return jugada.recogedorId === actor.userId;
  }

  return false;
}

export function assertCanDecideJugada(
  actor: AuthenticatedActor,
  jugada: TenantScopedJugada
): void {
  if (!canDecideJugada(actor, jugada)) {
    throw new TenantIsolationError(
      "Acceso denegado: solo el BANQUERO de la empresa o el RECOGEDOR asignado puede decidir esta jugada."
    );
  }
}

export function buildJugadasScopeFilter(actor: AuthenticatedActor): {
  empresaId: string;
  recogedorId?: string;
  jugadorId?: string;
} {
  const empresaId = requireTenantEmpresaId(actor);

  switch (actor.rol) {
    case "BANQUERO":
      return { empresaId };
    case "RECOGEDOR":
      return { empresaId, recogedorId: actor.userId };
    case "JUGADOR":
      return { empresaId, jugadorId: actor.userId };
    case "MASTER":
      throw new TenantIsolationError(
        "El rol MASTER no consulta cuadernos operativos de jugadas."
      );
  }
}
