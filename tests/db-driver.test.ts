import { describe, expect, it } from "vitest";
import {
  extractDatabaseHostname,
  isDatabaseConfigured,
  isLocalDatabaseUrl,
  resolveDbDriver,
} from "@/db";

describe("selección de driver de base de datos (pg local vs Neon)", () => {
  it("detecta hosts locales (localhost, 127.0.0.1, ::1) y selecciona driver pg", () => {
    const localUrls = [
      "postgresql://postgres:postgres@localhost:5432/bolitero",
      "postgres://user:pass@127.0.0.1:5432/bolitero",
      "postgresql://user:pass@[::1]:5432/bolitero",
    ];

    for (const url of localUrls) {
      expect(isLocalDatabaseUrl(url)).toBe(true);
      expect(resolveDbDriver(url, undefined)).toBe("pg");
    }

    expect(extractDatabaseHostname("postgresql://u:p@[::1]:5432/db")).toBe(
      "::1"
    );
  });

  it("selecciona driver neon para cadenas de Neon / hosts remotos", () => {
    const neonUrl =
      "postgresql://neondb_owner:pass@ep-cool-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require";

    expect(isLocalDatabaseUrl(neonUrl)).toBe(false);
    expect(resolveDbDriver(neonUrl, undefined)).toBe("neon");
  });

  it("respeta override explícito DB_DRIVER=pg o DB_DRIVER=neon y rechaza valores inválidos", () => {
    const neonUrl =
      "postgresql://neondb_owner:pass@ep-cool-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require";
    const localUrl = "postgresql://postgres:postgres@localhost:5432/bolitero";

    expect(resolveDbDriver(neonUrl, "pg")).toBe("pg");
    expect(resolveDbDriver(localUrl, "neon")).toBe("neon");
    expect(() => resolveDbDriver(localUrl, "sqlite")).toThrow(/DB_DRIVER/i);
  });

  it("evalúa correctamente isDatabaseConfigured sin requerir red", () => {
    expect(isDatabaseConfigured("")).toBe(false);
    expect(isDatabaseConfigured("   ")).toBe(false);
    expect(isDatabaseConfigured(undefined)).toBe(false);
    expect(
      isDatabaseConfigured("postgresql://postgres:postgres@localhost:5432/bolitero")
    ).toBe(true);
  });
});
