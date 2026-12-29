import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { empresas, sorteos } from "@/db/schema";
import { AuthError, requireServerSession } from "@/lib/auth";
import { recordAuditEvent } from "@/lib/audit";
import {
  CutoffValidationError,
  DEFAULT_SORTEO_TIMEZONE,
  evaluateCutoff,
  resolveCutoffUtc,
} from "@/lib/cutoff";
import { requireTenantEmpresaId, TenantIsolationError } from "@/lib/tenant";

const createSorteoSchema = z
  .object({
    nombre: z.string().trim().min(3).max(140),
    fechaSorteo: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
    horaCorteLocal: z.string().trim().regex(/^\d{2}:\d{2}(:\d{2})?$/),
    timezone: z.string().trim().min(3).max(64).optional(),
  })
  .strict();

export async function GET() {
  try {
    const session = await requireServerSession([
      "BANQUERO",
      "RECOGEDOR",
      "JUGADOR",
    ]);
    const empresaId = requireTenantEmpresaId(session);
    const db = getDb();

    const rows = await db
      .select()
      .from(sorteos)
      .where(eq(sorteos.empresaId, empresaId))
      .orderBy(desc(sorteos.cutoffAt))
      .limit(50);

    const serverNow = new Date();
    const items = rows.map((row) => ({
      ...row,
      cutoffStatus: evaluateCutoff(row.cutoffAt, serverNow, row.timezone),
    }));

    return NextResponse.json({
      serverNow: serverNow.toISOString(),
      sorteos: items,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireServerSession(["BANQUERO"]);
    const empresaId = requireTenantEmpresaId(session);

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
    }

    const parsed = createSorteoSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Datos de sorteo inválidos o campos no permitidos.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const db = getDb();
    const created = await db.transaction(async (tx) => {
      const [empresa] = await tx
        .select()
        .from(empresas)
        .where(eq(empresas.id, empresaId))
        .limit(1);

      if (!empresa || empresa.estadoSuscripcion !== "ACTIVA") {
        throw new AuthError(
          403,
          "La suscripción de la empresa no está activa."
        );
      }

      const timezone =
        parsed.data.timezone ?? empresa.timezone ?? DEFAULT_SORTEO_TIMEZONE;
      const cutoffAt = resolveCutoffUtc(
        parsed.data.fechaSorteo,
        parsed.data.horaCorteLocal,
        timezone
      );

      const [sorteo] = await tx
        .insert(sorteos)
        .values({
          empresaId,
          nombre: parsed.data.nombre,
          fechaSorteo: parsed.data.fechaSorteo,
          horaCorteLocal: parsed.data.horaCorteLocal,
          timezone,
          cutoffAt,
          estado: "ABIERTO",
          creadoPorId: session.userId,
        })
        .returning();

      await recordAuditEvent(tx, {
        empresaId,
        actorId: session.userId,
        actorRol: session.rol,
        entidad: "SORTEO",
        entidadId: sorteo.id,
        accion: "SORTEO_CREADO",
        estadoNuevo: "ABIERTO",
        metadata: {
          fechaSorteo: sorteo.fechaSorteo,
          horaCorteLocal: sorteo.horaCorteLocal,
          timezone: sorteo.timezone,
          cutoffAt: sorteo.cutoffAt.toISOString(),
        },
      });

      return sorteo;
    });

    return NextResponse.json({ sorteo: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

function handleApiError(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof TenantIsolationError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof CutoffValidationError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: 400 }
    );
  }
  return NextResponse.json(
    { error: "Error interno al procesar sorteos." },
    { status: 500 }
  );
}
