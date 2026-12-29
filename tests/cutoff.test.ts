import { describe, expect, it } from "vitest";
import {
  assertBeforeCutoff,
  CutoffClosedError,
  DEFAULT_SORTEO_TIMEZONE,
  evaluateCutoff,
  resolveCutoffUtc,
} from "@/lib/cutoff";

describe("cutoff en servidor (America/New_York y DST)", () => {
  it("permite operar 1 segundo antes de la hora de corte", () => {
    // Invierno EST (UTC-5): 2026-01-15 13:30:00 EST -> 2026-01-15T18:30:00.000Z
    const cutoffAt = resolveCutoffUtc(
      "2026-01-15",
      "13:30:00",
      DEFAULT_SORTEO_TIMEZONE
    );
    expect(cutoffAt.toISOString()).toBe("2026-01-15T18:30:00.000Z");

    const oneSecondBefore = new Date(cutoffAt.getTime() - 1000);
    const evaluation = evaluateCutoff(
      cutoffAt,
      oneSecondBefore,
      DEFAULT_SORTEO_TIMEZONE
    );

    expect(evaluation.isOpen).toBe(true);
    expect(evaluation.remainingMs).toBe(1000);
    expect(() =>
      assertBeforeCutoff(cutoffAt, oneSecondBefore, DEFAULT_SORTEO_TIMEZONE)
    ).not.toThrow();
  });

  it("bloquea en el instante exacto de corte y 1 segundo después", () => {
    const cutoffAt = resolveCutoffUtc(
      "2026-01-15",
      "13:30:00",
      DEFAULT_SORTEO_TIMEZONE
    );

    const exactCutoff = new Date(cutoffAt.getTime());
    const oneSecondAfter = new Date(cutoffAt.getTime() + 1000);

    expect(
      evaluateCutoff(cutoffAt, exactCutoff, DEFAULT_SORTEO_TIMEZONE).isOpen
    ).toBe(false);
    expect(
      evaluateCutoff(cutoffAt, oneSecondAfter, DEFAULT_SORTEO_TIMEZONE).isOpen
    ).toBe(false);

    expect(() =>
      assertBeforeCutoff(cutoffAt, exactCutoff, DEFAULT_SORTEO_TIMEZONE)
    ).toThrow(CutoffClosedError);
    expect(() =>
      assertBeforeCutoff(cutoffAt, oneSecondAfter, DEFAULT_SORTEO_TIMEZONE)
    ).toThrow(CutoffClosedError);
  });

  it("respeta cambio de horario de verano (DST) en America/New_York", () => {
    // 2026-03-08 02:00 EST salta a 03:00 EDT (UTC-4)
    const beforeSpringForward = resolveCutoffUtc(
      "2026-03-07",
      "13:30:00",
      "America/New_York"
    );
    const afterSpringForward = resolveCutoffUtc(
      "2026-03-08",
      "13:30:00",
      "America/New_York"
    );

    // 7 marzo es EST (UTC-5 -> 18:30Z), 8 marzo es EDT (UTC-4 -> 17:30Z)
    expect(beforeSpringForward.toISOString()).toBe("2026-03-07T18:30:00.000Z");
    expect(afterSpringForward.toISOString()).toBe("2026-03-08T17:30:00.000Z");

    // 2026-11-01 02:00 EDT regresa a 01:00 EST (UTC-5)
    const beforeFallBack = resolveCutoffUtc(
      "2026-10-31",
      "13:30:00",
      "America/New_York"
    );
    const afterFallBack = resolveCutoffUtc(
      "2026-11-01",
      "13:30:00",
      "America/New_York"
    );

    // 31 oct es EDT (UTC-4 -> 17:30Z), 1 nov es EST (UTC-5 -> 18:30Z)
    expect(beforeFallBack.toISOString()).toBe("2026-10-31T17:30:00.000Z");
    expect(afterFallBack.toISOString()).toBe("2026-11-01T18:30:00.000Z");
  });

  it("rechaza formatos de fecha/hora o zonas horarias inválidas", () => {
    expect(() => resolveCutoffUtc("2026-02-30", "13:30:00")).toThrow();
    expect(() => resolveCutoffUtc("2026-01-15", "25:00:00")).toThrow();
    expect(() =>
      resolveCutoffUtc("2026-01-15", "13:30:00", "Invalid/Zone")
    ).toThrow();
  });
});
