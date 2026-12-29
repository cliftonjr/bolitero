export const DEFAULT_SORTEO_TIMEZONE =
  process.env.DEFAULT_SORTEO_TIMEZONE?.trim() || "America/New_York";

export class CutoffValidationError extends Error {
  readonly code = "CUTOFF_VALIDATION_ERROR";

  constructor(message: string) {
    super(message);
    this.name = "CutoffValidationError";
  }
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export interface CutoffEvaluation {
  isOpen: boolean;
  cutoffAt: Date;
  serverNow: Date;
  timezone: string;
  remainingMs: number;
  cutoffLocalFormatted: string;
  serverNowLocalFormatted: string;
}

export function normalizeTimezone(timezone?: string | null): string {
  const candidate = timezone?.trim() || DEFAULT_SORTEO_TIMEZONE;
  try {
    Intl.DateTimeFormat("en-US", { timeZone: candidate }).format(new Date(0));
    return candidate;
  } catch {
    throw new CutoffValidationError(`Zona horaria inválida: ${candidate}`);
  }
}

function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes): number => {
    const found = parts.find((p) => p.type === type)?.value;
    if (!found) {
      throw new Error(`No se pudo extraer la parte horaria '${type}'`);
    }
    return Number(found);
  };

  const rawHour = read("hour");
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: read("minute"),
    second: read("second"),
  };
}

function getTimezoneOffsetMs(instant: Date, timeZone: string): number {
  const zoned = getZonedParts(instant, timeZone);
  const asUtcMs = Date.UTC(
    zoned.year,
    zoned.month - 1,
    zoned.day,
    zoned.hour,
    zoned.minute,
    zoned.second
  );
  // Truncate sub-second precision so offset is exact in whole milliseconds
  const truncatedInstantMs = Math.floor(instant.getTime() / 1000) * 1000;
  return asUtcMs - truncatedInstantMs;
}

/**
 * Convierte una fecha (YYYY-MM-DD) y hora local (HH:MM o HH:MM:SS) en la zona horaria
 * del sorteo (por defecto America/New_York) al instante UTC exacto, respetando DST.
 */
export function resolveCutoffUtc(
  fechaSorteo: string,
  horaCorteLocal: string,
  timezone?: string | null
): Date {
  const tz = normalizeTimezone(timezone);
  const dateMatch = DATE_PATTERN.exec(fechaSorteo.trim());
  if (!dateMatch) {
    throw new CutoffValidationError("fechaSorteo debe tener formato YYYY-MM-DD.");
  }

  const timeMatch = TIME_PATTERN.exec(horaCorteLocal.trim());
  if (!timeMatch) {
    throw new CutoffValidationError(
      "horaCorteLocal debe tener formato HH:MM o HH:MM:SS."
    );
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const second = timeMatch[3] ? Number(timeMatch[3]) : 0;

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    throw new CutoffValidationError(
      "Fecha u hora de corte fuera de rango válido."
    );
  }

  const nominalUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  const checkDate = new Date(nominalUtc);
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    throw new CutoffValidationError(
      "fechaSorteo no corresponde a una fecha calendario real."
    );
  }

  // Dos pasadas para converger con exactitud alrededor de transiciones DST.
  const firstOffset = getTimezoneOffsetMs(new Date(nominalUtc), tz);
  let resolvedMs = nominalUtc - firstOffset;
  const secondOffset = getTimezoneOffsetMs(new Date(resolvedMs), tz);
  resolvedMs = nominalUtc - secondOffset;

  return new Date(resolvedMs);
}

export function formatInSorteoTimezone(
  date: Date,
  timezone?: string | null
): string {
  const tz = normalizeTimezone(timezone);
  return new Intl.DateTimeFormat("es-ES", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZoneName: "short",
  }).format(date);
}

/**
 * Evalúa si el sorteo sigue abierto para recibir/aprobar jugadas.
 * Regla estricta: abierto únicamente cuando serverNow < cutoffAt.
 * En serverNow === cutoffAt o serverNow > cutoffAt queda cerrado.
 */
export function evaluateCutoff(
  cutoffAt: Date,
  serverNow: Date = new Date(),
  timezone?: string | null
): CutoffEvaluation {
  const tz = normalizeTimezone(timezone);
  const remainingMs = cutoffAt.getTime() - serverNow.getTime();
  return {
    isOpen: remainingMs > 0,
    cutoffAt,
    serverNow,
    timezone: tz,
    remainingMs: Math.max(0, remainingMs),
    cutoffLocalFormatted: formatInSorteoTimezone(cutoffAt, tz),
    serverNowLocalFormatted: formatInSorteoTimezone(serverNow, tz),
  };
}

export function assertBeforeCutoff(
  cutoffAt: Date,
  serverNow: Date = new Date(),
  timezone?: string | null
): CutoffEvaluation {
  const evaluation = evaluateCutoff(cutoffAt, serverNow, timezone);
  if (!evaluation.isOpen) {
    throw new CutoffClosedError(
      `Sorteo cerrado: hora de corte alcanzada (${evaluation.cutoffLocalFormatted}).`,
      evaluation
    );
  }
  return evaluation;
}

export class CutoffClosedError extends Error {
  readonly code = "CUTOFF_CLOSED";
  readonly evaluation: CutoffEvaluation;

  constructor(message: string, evaluation: CutoffEvaluation) {
    super(message);
    this.name = "CutoffClosedError";
    this.evaluation = evaluation;
  }
}
