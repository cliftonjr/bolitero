import { describe, expect, it } from "vitest";
import { resolveCutoffUtc } from "@/lib/cutoff";
import {
  StateTransitionError,
  validateJugadaTransition,
  validateModalidadForEmpresa,
  validateNumerosByModalidad,
} from "@/lib/state-machine";

describe("máquina de estados de jugadas y reglas de negocio", () => {
  const cutoffAt = resolveCutoffUtc("2026-06-10", "13:30:00", "America/New_York");
  const beforeCutoff = new Date(cutoffAt.getTime() - 60_000);
  const atCutoff = new Date(cutoffAt.getTime());

  it("permite transiciones válidas antes de la hora de corte", () => {
    const approved = validateJugadaTransition({
      currentState: "PENDIENTE",
      action: "APROBAR",
      sorteoEstado: "ABIERTO",
      cutoffAt,
      serverNow: beforeCutoff,
    });
    expect(approved).toEqual({
      from: "PENDIENTE",
      to: "APROBADA",
      motivo: null,
    });

    const rejected = validateJugadaTransition({
      currentState: "PENDIENTE",
      action: "RECHAZAR",
      sorteoEstado: "ABIERTO",
      cutoffAt,
      serverNow: beforeCutoff,
      motivo: "Límite de exposición alcanzado",
    });
    expect(rejected).toEqual({
      from: "PENDIENTE",
      to: "RECHAZADA",
      motivo: "Límite de exposición alcanzado",
    });

    const annulled = validateJugadaTransition({
      currentState: "APROBADA",
      action: "ANULAR",
      sorteoEstado: "ABIERTO",
      cutoffAt,
      serverNow: beforeCutoff,
      motivo: "Error de captura confirmado por el jugador",
    });
    expect(annulled).toEqual({
      from: "APROBADA",
      to: "ANULADA",
      motivo: "Error de captura confirmado por el jugador",
    });
  });

  it("exige motivo obligatorio en rechazos y anulaciones", () => {
    expect(() =>
      validateJugadaTransition({
        currentState: "PENDIENTE",
        action: "RECHAZAR",
        sorteoEstado: "ABIERTO",
        cutoffAt,
        serverNow: beforeCutoff,
        motivo: "  ",
      })
    ).toThrow(StateTransitionError);

    expect(() =>
      validateJugadaTransition({
        currentState: "APROBADA",
        action: "ANULAR",
        sorteoEstado: "ABIERTO",
        cutoffAt,
        serverNow: beforeCutoff,
      })
    ).toThrow(StateTransitionError);
  });

  it("bloquea aprobaciones y anulaciones post-cierre", () => {
    expect(() =>
      validateJugadaTransition({
        currentState: "PENDIENTE",
        action: "APROBAR",
        sorteoEstado: "ABIERTO",
        cutoffAt,
        serverNow: atCutoff,
      })
    ).toThrow(/post-cierre/i);

    expect(() =>
      validateJugadaTransition({
        currentState: "APROBADA",
        action: "ANULAR",
        sorteoEstado: "ABIERTO",
        cutoffAt,
        serverNow: atCutoff,
        motivo: "Intento tardío",
      })
    ).toThrow(/post-cierre/i);

    expect(() =>
      validateJugadaTransition({
        currentState: "APROBADA",
        action: "ANULAR",
        sorteoEstado: "CERRADO",
        cutoffAt,
        serverNow: beforeCutoff,
        motivo: "Intento con sorteo cerrado manualmente",
      })
    ).toThrow(/post-cierre/i);
  });

  it("bloquea transiciones desde estados terminales (RECHAZADA / ANULADA)", () => {
    expect(() =>
      validateJugadaTransition({
        currentState: "RECHAZADA",
        action: "APROBAR",
        sorteoEstado: "ABIERTO",
        cutoffAt,
        serverNow: beforeCutoff,
      })
    ).toThrow(StateTransitionError);

    expect(() =>
      validateJugadaTransition({
        currentState: "ANULADA",
        action: "RECHAZAR",
        sorteoEstado: "ABIERTO",
        cutoffAt,
        serverNow: beforeCutoff,
        motivo: "No permitido",
      })
    ).toThrow(StateTransitionError);
  });

  it("bloquea CENTENA cuando el flag de la empresa está desactivado y valida formatos", () => {
    expect(() => validateModalidadForEmpresa("CENTENA", false)).toThrow(
      StateTransitionError
    );
    expect(() => validateModalidadForEmpresa("CENTENA", true)).not.toThrow();
    expect(() => validateModalidadForEmpresa("FIJO", false)).not.toThrow();
    expect(() => validateModalidadForEmpresa("CORRIDO", false)).not.toThrow();
    expect(() => validateModalidadForEmpresa("PARLET", false)).not.toThrow();

    expect(validateNumerosByModalidad("FIJO", "27")).toBe("27");
    expect(validateNumerosByModalidad("PARLET", "14-27")).toBe("14-27");
    expect(validateNumerosByModalidad("CENTENA", "427")).toBe("427");
    expect(() => validateNumerosByModalidad("PARLET", "1427")).toThrow(
      StateTransitionError
    );
  });
});
