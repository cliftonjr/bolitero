import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { empresas, resultadosSorteo, sorteos } from "@/db/schema";
import { AuthError, requireServerSession } from "@/lib/auth";
import { recordAuditEvent } from "@/lib/audit";
import { evaluateCutoff } from "@/lib/cutoff";
import { StateTransitionError } from "@/lib/state-machine";
import { requireTenantEmpresaId, TenantIsolationError } from "@/lib/tenant";

const confirmarResultadoSchema = z
  .object({
    sorteoId: z.string().uuid(),
    centena: z.string().trim().regex(/^\d{3}$/),
    fijo: z.string().trim().regex(/^\d{2}$/),
    corrido1: z.string().trim().regex(/^\d{2}$/),
    corrido2: z.string().trim().regex(/^\d{2}$/),
    motivo: z.string().trim().max(500).optional(),
  })
  .strict();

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

    const parsed = confirmarResultadoSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Datos de resultado inválidos o campos no permitidos.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    if (parsed.data.centena.slice(1) !== parsed.data.fijo) {
      return NextResponse.json(
        {
          error:
            "Inconsistencia en resultado: los últimos 2 dígitos de la centena deben coincidir con el fijo.",
        },
        { status: 422 }
      );
    }

    const db = getDb();
    const resultado = await db.transaction(async (tx) => {
      const [empresa] = await tx
        .select({ estadoSuscripcion: empresas.estadoSuscripcion })
        .from(empresas)
        .where(eq(empresas.id, empresaId))
        .limit(1);

      if (!empresa || empresa.estadoSuscripcion !== "ACTIVA") {
        throw new AuthError(
          403,
          "La suscripción de la empresa no está activa."
        );
      }

      const [sorteo] = await tx
        .select()
        .from(sorteos)
        .where(
          and(
            eq(sorteos.id, parsed.data.sorteoId),
            eq(sorteos.empresaId, empresaId)
          )
        )
        .for("update")
        .limit(1);

      if (!sorteo) {
        throw new AuthError(404, "Sorteo no encontrado en esta empresa.");
      }

      if (
        sorteo.estado === "RESULTADO_CONFIRMADO" ||
        sorteo.estado === "ANULADO"
      ) {
        throw new StateTransitionError(
          "INVALID_SORTEO_STATE",
          `No se puede confirmar resultado para un sorteo en estado ${sorteo.estado}.`
        );
      }

      const serverNow = new Date();
      const cutoff = evaluateCutoff(sorteo.cutoffAt, serverNow, sorteo.timezone);
      if (cutoff.isOpen) {
        throw new StateTransitionError(
          "BEFORE_CUTOFF",
          `No se puede confirmar resultados antes de la hora de corte (${cutoff.cutoffLocalFormatted}).`
        );
      }

      const [createdResultado] = await tx
        .insert(resultadosSorteo)
        .values({
          empresaId,
          sorteoId: sorteo.id,
          centena: parsed.data.centena,
          fijo: parsed.data.fijo,
          corrido1: parsed.data.corrido1,
          corrido2: parsed.data.corrido2,
          estado: "CONFIRMADO",
          motivo: parsed.data.motivo || "Confirmación oficial de resultado",
          confirmadoPorId: session.userId,
          confirmadoAt: serverNow,
        })
        .returning();

      await tx
        .update(sorteos)
        .set({
          estado: "RESULTADO_CONFIRMADO",
          updatedAt: serverNow,
        })
        .where(
          and(eq(sorteos.id, sorteo.id), eq(sorteos.empresaId, empresaId))
        );

      await recordAuditEvent(tx, {
        empresaId,
        actorId: session.userId,
        actorRol: session.rol,
        entidad: "RESULTADO_SORTEO",
        entidadId: createdResultado.id,
        accion: "RESULTADO_CONFIRMADO",
        estadoAnterior: sorteo.estado,
        estadoNuevo: "RESULTADO_CONFIRMADO",
        motivo: createdResultado.motivo,
        metadata: {
          sorteoId: sorteo.id,
          centena: createdResultado.centena,
          fijo: createdResultado.fijo,
          corrido1: createdResultado.corrido1,
          corrido2: createdResultado.corrido2,
          serverNow: serverNow.toISOString(),
        },
      });

      return createdResultado;
    });

    return NextResponse.json({ resultado }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    if (error instanceof TenantIsolationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    if (error instanceof StateTransitionError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Error interno al confirmar resultado." },
      { status: 500 }
    );
  }
}
