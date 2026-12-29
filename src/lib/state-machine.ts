import type { EstadoJugada, EstadoSorteo, ModalidadJugada } from "@/db/schema";
import { evaluateCutoff } from "./cutoff";

export type AccionDecisionJugada = "APROBAR" | "RECHAZAR" | "ANULAR";

const ALLOWED_TRANSITIONS: Record<EstadoJugada, readonly EstadoJugada[]> = {
  PENDIENTE: ["APROBADA", "RECHAZADA", "ANULADA"],
  APROBADA: ["ANULADA"],
  RECHAZADA: [],
  ANULADA: [],
};

const ACTION_TO_NEXT_STATE: Record<AccionDecisionJugada, EstadoJugada> = {
  APROBAR: "APROBADA",
  RECHAZAR: "RECHAZADA",
  ANULAR: "ANULADA",
};

const MOTIVO_REQUIRED_STATES = new Set<EstadoJugada>(["RECHAZADA", "ANULADA"]);

export class StateTransitionError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "StateTransitionError";
    this.code = code;
  }
}

export interface TransitionInput {
  currentState: EstadoJugada;
  action: AccionDecisionJugada;
  sorteoEstado: EstadoSorteo;
  cutoffAt: Date;
  serverNow?: Date;
  timezone?: string;
  motivo?: string | null;
}

export interface TransitionResult {
  from: EstadoJugada;
  to: EstadoJugada;
  motivo: string | null;
}

export function validateJugadaTransition(
  input: TransitionInput
): TransitionResult {
  const nextState = ACTION_TO_NEXT_STATE[input.action];
  const allowed = ALLOWED_TRANSITIONS[input.currentState];

  if (!allowed.includes(nextState)) {
    throw new StateTransitionError(
      "INVALID_STATE_TRANSITION",
      `Transición no permitida: ${input.currentState} -> ${nextState}.`
    );
  }

  const trimmedMotivo = input.motivo?.trim() || null;
  if (MOTIVO_REQUIRED_STATES.has(nextState) && (!trimmedMotivo || trimmedMotivo.length < 3)) {
    throw new StateTransitionError(
      "MOTIVO_REQUIRED",
      `El motivo es obligatorio (mínimo 3 caracteres) para pasar a ${nextState}.`
    );
  }

  // Bloqueo post-cierre para operaciones sensibles al corte
  if (input.sorteoEstado === "RESULTADO_CONFIRMADO" || input.sorteoEstado === "ANULADO") {
    throw new StateTransitionError(
      "SORTEO_FINALIZED",
      `No se permiten decisiones sobre jugadas cuando el sorteo está en estado ${input.sorteoEstado}.`
    );
  }

  const cutoff = evaluateCutoff(
    input.cutoffAt,
    input.serverNow ?? new Date(),
    input.timezone
  );

  if (nextState === "APROBADA") {
    if (input.sorteoEstado !== "ABIERTO" || !cutoff.isOpen) {
      throw new StateTransitionError(
        "POST_CUTOFF_BLOCKED",
        `Bloqueado post-cierre: no se puede aprobar una jugada después de la hora de corte (${cutoff.cutoffLocalFormatted}).`
      );
    }
  }

  if (nextState === "ANULADA" && (input.sorteoEstado !== "ABIERTO" || !cutoff.isOpen)) {
    throw new StateTransitionError(
      "POST_CUTOFF_BLOCKED",
      `Bloqueado post-cierre: no se puede anular una jugada con el sorteo cerrado o después de la hora de corte (${cutoff.cutoffLocalFormatted}).`
    );
  }

  return {
    from: input.currentState,
    to: nextState,
    motivo: trimmedMotivo,
  };
}

export function validateModalidadForEmpresa(
  modalidad: ModalidadJugada,
  centenaHabilitada: boolean
): void {
  if (modalidad === "CENTENA" && !centenaHabilitada) {
    throw new StateTransitionError(
      "MODALIDAD_DISABLED",
      "La modalidad CENTENA está desactivada para esta empresa."
    );
  }
}

export function validateNumerosByModalidad(
  modalidad: ModalidadJugada,
  numerosRaw: string
): string {
  const numeros = numerosRaw.trim();
  switch (modalidad) {
    case "FIJO":
    case "CORRIDO":
      if (!/^\d{2}$/.test(numeros)) {
        throw new StateTransitionError(
          "INVALID_NUMBERS",
          `${modalidad} requiere exactamente 2 dígitos (00-99).`
        );
      }
      return numeros;
    case "PARLET":
      if (!/^\d{2}-\d{2}$/.test(numeros)) {
        throw new StateTransitionError(
          "INVALID_NUMBERS",
          "PARLET requiere dos pares de 2 dígitos separados por guión (ej. 14-27)."
        );
      }
      return numeros;
    case "CENTENA":
      if (!/^\d{3}$/.test(numeros)) {
        throw new StateTransitionError(
          "INVALID_NUMBERS",
          "CENTENA requiere exactamente 3 dígitos (000-999)."
        );
      }
      return numeros;
  }
}
