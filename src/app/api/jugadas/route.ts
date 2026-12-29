import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { empresas, jugadas, sorteos, usuarios } from "@/db/schema";
import { AuthError, requireServerSession } from "@/lib/auth";
import { recordAuditEvent } from "@/lib/audit";
import { assertBeforeCutoff, CutoffClosedError } from "@/lib/cutoff";
import {
  StateTransitionError,
  validateModalidadForEmpresa,
  validateNumerosByModalidad,
} from "@/lib/state-machine";
import {
  buildJugadasScopeFilter,
  requireTenantEmpresaId,
  TenantIsolationError,
} from "@/lib/tenant";

const createJugadaSchema = z
  .object({
    sorteoId: z.string().uuid(),
    modalidad: z.enum(["FIJO", "CORRIDO", "PARLET", "CENTENA"]),
    numeros: z.string().trim().min(2).max(16),
    montoCentavos: z.number().int().positive().max(100_000_000),
    jugadorId: z.string().uuid().optional(),
  })
  .strict();

function generateTicketCode(): string {
  const token = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `BOL-${token}`;
}

export async function GET() {
  try {
    const session = await requireServerSession([
      "BANQUERO",
      "RECOGEDOR",
      "JUGADOR",
    ]);
    const scope = buildJugadasScopeFilter(session);
    const db = getDb();

    const conditions = [eq(jugadas.empresaId, scope.empresaId)];
    if (scope.recogedorId) {
      conditions.push(eq(jugadas.recogedorId, scope.recogedorId));
    }
    if (scope.jugadorId) {
      conditions.push(eq(jugadas.jugadorId, scope.jugadorId));
    }

    const rows = await db
      .select()
      .from(jugadas)
      .where(and(...conditions))
      .orderBy(desc(jugadas.createdAt))
      .limit(100);

    return NextResponse.json({ jugadas: rows });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireServerSession([
      "JUGADOR",
      "RECOGEDOR",
      "BANQUERO",
    ]);
    const empresaId = requireTenantEmpresaId(session);

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
    }

    const parsed = createJugadaSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Datos de jugada inválidos o campos no permitidos.",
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

      validateModalidadForEmpresa(
        parsed.data.modalidad,
        empresa.centenaHabilitada
      );
      const numerosNormalizados = validateNumerosByModalidad(
        parsed.data.modalidad,
        parsed.data.numeros
      );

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

      if (sorteo.estado !== "ABIERTO") {
        throw new StateTransitionError(
          "SORTEO_NOT_OPEN",
          `El sorteo no admite jugadas en estado ${sorteo.estado}.`
        );
      }

      // Validación de corte estrictamente en servidor dentro de la transacción SQL
      const serverNow = new Date();
      assertBeforeCutoff(sorteo.cutoffAt, serverNow, sorteo.timezone);

      let jugadorId: string;
      let recogedorId: string | null;

      if (session.rol === "JUGADOR") {
        jugadorId = session.userId;
        recogedorId = session.recogedorId;
      } else {
        if (!parsed.data.jugadorId) {
          throw new StateTransitionError(
            "JUGADOR_REQUIRED",
            "Debe indicar un jugadorId válido perteneciente a la empresa."
          );
        }

        const jugadorConditions = [
          eq(usuarios.id, parsed.data.jugadorId),
          eq(usuarios.empresaId, empresaId),
          eq(usuarios.rol, "JUGADOR"),
          eq(usuarios.activo, true),
        ];

        if (session.rol === "RECOGEDOR") {
          jugadorConditions.push(eq(usuarios.recogedorId, session.userId));
        }

        const [jugador] = await tx
          .select({
            id: usuarios.id,
            recogedorId: usuarios.recogedorId,
          })
          .from(usuarios)
          .where(and(...jugadorConditions))
          .limit(1);

        if (!jugador) {
          throw new TenantIsolationError(
            "El jugador indicado no pertenece a su ámbito operativo."
          );
        }

        jugadorId = jugador.id;
        recogedorId =
          session.rol === "RECOGEDOR" ? session.userId : jugador.recogedorId;
      }

      const [jugada] = await tx
        .insert(jugadas)
        .values({
          empresaId,
          sorteoId: sorteo.id,
          jugadorId,
          recogedorId,
          codigoTicket: generateTicketCode(),
          modalidad: parsed.data.modalidad,
          numeros: numerosNormalizados,
          montoCentavos: parsed.data.montoCentavos,
          estado: "PENDIENTE",
          creadoPorId: session.userId,
        })
        .returning();

      await recordAuditEvent(tx, {
        empresaId,
        actorId: session.userId,
        actorRol: session.rol,
        entidad: "JUGADA",
        entidadId: jugada.id,
        accion: "JUGADA_CREADA",
        estadoNuevo: "PENDIENTE",
        metadata: {
          codigoTicket: jugada.codigoTicket,
          sorteoId: sorteo.id,
          modalidad: jugada.modalidad,
          numeros: jugada.numeros,
          montoCentavos: jugada.montoCentavos,
          serverNow: serverNow.toISOString(),
        },
      });

      return jugada;
    });

    return NextResponse.json({ jugada: created }, { status: 201 });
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
  if (error instanceof CutoffClosedError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: 409 }
    );
  }
  if (error instanceof StateTransitionError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: 422 }
    );
  }
  return NextResponse.json(
    { error: "Error interno al procesar jugadas." },
    { status: 500 }
  );
}
