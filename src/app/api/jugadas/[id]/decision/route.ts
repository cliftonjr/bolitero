import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { empresas, jugadas, sorteos } from "@/db/schema";
import { AuthError, requireServerSession } from "@/lib/auth";
import { recordAuditEvent } from "@/lib/audit";
import {
  StateTransitionError,
  validateJugadaTransition,
} from "@/lib/state-machine";
import {
  assertCanDecideJugada,
  requireTenantEmpresaId,
  TenantIsolationError,
} from "@/lib/tenant";

const paramsSchema = z.object({
  id: z.string().uuid(),
});

const decisionSchema = z
  .object({
    accion: z.enum(["APROBAR", "RECHAZAR", "ANULAR"]),
    motivo: z.string().trim().max(500).optional(),
  })
  .strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireServerSession(["BANQUERO", "RECOGEDOR"]);
    const empresaId = requireTenantEmpresaId(session);

    const resolvedParams = await context.params;
    const parsedParams = paramsSchema.safeParse(resolvedParams);
    if (!parsedParams.success) {
      return NextResponse.json(
        { error: "Identificador de jugada inválido." },
        { status: 400 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
    }

    const parsedBody = decisionSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          error: "Payload de decisión inválido o campos no permitidos.",
          details: parsedBody.error.flatten(),
        },
        { status: 400 }
      );
    }

    const db = getDb();
    const updated = await db.transaction(async (tx) => {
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

      // Bloqueo de fila y filtrado estricto por empresa_id de la sesión
      const [jugada] = await tx
        .select()
        .from(jugadas)
        .where(
          and(
            eq(jugadas.id, parsedParams.data.id),
            eq(jugadas.empresaId, empresaId)
          )
        )
        .for("update")
        .limit(1);

      if (!jugada) {
        throw new AuthError(404, "Jugada no encontrada.");
      }

      assertCanDecideJugada(session, jugada);

      const [sorteo] = await tx
        .select()
        .from(sorteos)
        .where(
          and(
            eq(sorteos.id, jugada.sorteoId),
            eq(sorteos.empresaId, empresaId)
          )
        )
        .for("update")
        .limit(1);

      if (!sorteo) {
        throw new AuthError(404, "Sorteo asociado no encontrado.");
      }

      const serverNow = new Date();
      const transition = validateJugadaTransition({
        currentState: jugada.estado,
        action: parsedBody.data.accion,
        sorteoEstado: sorteo.estado,
        cutoffAt: sorteo.cutoffAt,
        serverNow,
        timezone: sorteo.timezone,
        motivo: parsedBody.data.motivo,
      });

      const [saved] = await tx
        .update(jugadas)
        .set({
          estado: transition.to,
          motivoDecision: transition.motivo,
          decididoPorId: session.userId,
          decididoAt: serverNow,
          updatedAt: serverNow,
        })
        .where(
          and(
            eq(jugadas.id, jugada.id),
            eq(jugadas.empresaId, empresaId),
            eq(jugadas.estado, transition.from)
          )
        )
        .returning();

      if (!saved) {
        throw new StateTransitionError(
          "CONCURRENT_MODIFICATION",
          "La jugada fue modificada concurrentemente; vuelva a intentar."
        );
      }

      await recordAuditEvent(tx, {
        empresaId,
        actorId: session.userId,
        actorRol: session.rol,
        entidad: "JUGADA",
        entidadId: saved.id,
        accion: `JUGADA_${transition.to}`,
        estadoAnterior: transition.from,
        estadoNuevo: transition.to,
        motivo: transition.motivo,
        metadata: {
          codigoTicket: saved.codigoTicket,
          sorteoId: saved.sorteoId,
          serverNow: serverNow.toISOString(),
        },
      });

      return saved;
    });

    return NextResponse.json({ jugada: updated }, { status: 200 });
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
      const status =
        error.code === "POST_CUTOFF_BLOCKED" ||
        error.code === "CONCURRENT_MODIFICATION"
          ? 409
          : 422;
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status }
      );
    }
    return NextResponse.json(
      { error: "Error interno al registrar decisión de jugada." },
      { status: 500 }
    );
  }
}
