import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildAuditEventRecord,
  recordAuditEvent,
  type AuditEventRecord,
  type AuditInsertExecutor,
} from "@/lib/audit";

function collectSourceFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

describe("auditoría inmutable en audit_events y cero DELETE físico", () => {
  it("registra eventos estructurados en audit_events sin borrar registros", async () => {
    const stored: Array<{ id: string } & AuditEventRecord> = [];

    const fakeTx: AuditInsertExecutor = {
      insert() {
        return {
          values(record: AuditEventRecord) {
            return {
              async returning() {
                const row = { id: `evt-${stored.length + 1}`, ...record };
                stored.push(row);
                return [row];
              },
            };
          },
        };
      },
    };

    const event = await recordAuditEvent(fakeTx, {
      empresaId: "11111111-1111-4111-8111-111111111111",
      actorId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
      actorRol: "RECOGEDOR",
      entidad: "JUGADA",
      entidadId: "99999999-9999-4999-8999-999999999991",
      accion: "jugada_rechazada",
      estadoAnterior: "PENDIENTE",
      estadoNuevo: "RECHAZADA",
      motivo: "Fuera de límite operativo",
      metadata: { codigoTicket: "BOL-TEST0001" },
    });

    expect(stored).toHaveLength(1);
    expect(event.accion).toBe("JUGADA_RECHAZADA");
    expect(event.estadoAnterior).toBe("PENDIENTE");
    expect(event.estadoNuevo).toBe("RECHAZADA");
    expect(event.motivo).toBe("Fuera de límite operativo");
  });

  it("rechaza eventos sin actorId, entidadId o accion", () => {
    expect(() =>
      buildAuditEventRecord({
        empresaId: null,
        actorId: "",
        actorRol: "MASTER",
        entidad: "EMPRESA",
        entidadId: "11111111-1111-4111-8111-111111111111",
        accion: "EMPRESA_CREADA",
      })
    ).toThrow();
  });

  it("garantiza que el código fuente en src/ no contiene DELETE físico ni TRUNCATE", () => {
    const srcDir = path.resolve(process.cwd(), "src");
    const files = collectSourceFiles(srcDir);
    expect(files.length).toBeGreaterThan(0);

    const forbiddenPatterns = [
      /\.delete\s*\(/,
      /\bDELETE\s+FROM\b/i,
      /\bTRUNCATE\s+TABLE\b/i,
    ];

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, "utf8");
      for (const pattern of forbiddenPatterns) {
        expect(
          pattern.test(content),
          `Patrón prohibido (${pattern}) encontrado en ${filePath}`
        ).toBe(false);
      }
    }
  });
});
