import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "./index";
import { empresas, sorteos, usuarios } from "./schema";
import { hashPassword } from "../lib/auth";
import { DEFAULT_SORTEO_TIMEZONE, resolveCutoffUtc } from "../lib/cutoff";
import { recordAuditEvent } from "../lib/audit";

if (typeof process.loadEnvFile === "function") {
  for (const filename of [".env.local", ".env"]) {
    const fullPath = path.resolve(process.cwd(), filename);
    if (fs.existsSync(fullPath)) {
      process.loadEnvFile(fullPath);
    }
  }
}

async function seed() {
  const db = getDb();

  await db.transaction(async (tx) => {
    // 1. Master SaaS
    const masterEmail = "master@bolitero.local";
    let [master] = await tx
      .select()
      .from(usuarios)
      .where(eq(usuarios.email, masterEmail))
      .limit(1);

    if (!master) {
      [master] = await tx
        .insert(usuarios)
        .values({
          email: masterEmail,
          nombre: "Administrador Master",
          passwordHash: hashPassword("Master1234!"),
          rol: "MASTER",
          empresaId: null,
          recogedorId: null,
          activo: true,
        })
        .returning();
    }

    // 2. Empresa piloto (CENTENA desactivada por defecto)
    const empresaSlug = "banca-central-piloto";
    let [empresa] = await tx
      .select()
      .from(empresas)
      .where(eq(empresas.slug, empresaSlug))
      .limit(1);

    if (!empresa) {
      [empresa] = await tx
        .insert(empresas)
        .values({
          nombre: "Banca Central Piloto",
          slug: empresaSlug,
          planSuscripcion: "PILOTO",
          estadoSuscripcion: "ACTIVA",
          timezone: DEFAULT_SORTEO_TIMEZONE,
          centenaHabilitada: false,
        })
        .returning();

      await recordAuditEvent(tx, {
        empresaId: empresa.id,
        actorId: master.id,
        actorRol: "MASTER",
        entidad: "EMPRESA",
        entidadId: empresa.id,
        accion: "EMPRESA_CREADA",
        estadoNuevo: "ACTIVA",
        motivo: "Seed inicial MVP Piloto",
      });
    }

    // 3. Banquero titular de la empresa
    const banqueroEmail = "banquero@bolitero.local";
    let [banquero] = await tx
      .select()
      .from(usuarios)
      .where(eq(usuarios.email, banqueroEmail))
      .limit(1);

    if (!banquero) {
      [banquero] = await tx
        .insert(usuarios)
        .values({
          empresaId: empresa.id,
          recogedorId: null,
          email: banqueroEmail,
          nombre: "Carlos Mendoza (Banquero)",
          passwordHash: hashPassword("Banquero1234!"),
          rol: "BANQUERO",
          activo: true,
        })
        .returning();
    }

    // 4. Recogedor de la empresa
    const recogedorEmail = "recogedor@bolitero.local";
    let [recogedor] = await tx
      .select()
      .from(usuarios)
      .where(eq(usuarios.email, recogedorEmail))
      .limit(1);

    if (!recogedor) {
      [recogedor] = await tx
        .insert(usuarios)
        .values({
          empresaId: empresa.id,
          recogedorId: null,
          email: recogedorEmail,
          nombre: "Lucía Torres (Recogedor)",
          passwordHash: hashPassword("Recogedor1234!"),
          rol: "RECOGEDOR",
          activo: true,
        })
        .returning();
    }

    // 5. Jugador asignado al Recogedor
    const jugadorEmail = "jugador@bolitero.local";
    let [jugador] = await tx
      .select()
      .from(usuarios)
      .where(eq(usuarios.email, jugadorEmail))
      .limit(1);

    if (!jugador) {
      [jugador] = await tx
        .insert(usuarios)
        .values({
          empresaId: empresa.id,
          recogedorId: recogedor.id,
          email: jugadorEmail,
          nombre: "Mateo Silva (Jugador)",
          passwordHash: hashPassword("Jugador1234!"),
          rol: "JUGADOR",
          activo: true,
        })
        .returning();
    }

    // 6. Sorteo inicial de ejemplo (si no existe ninguno para la empresa)
    const existingSorteos = await tx
      .select({ id: sorteos.id })
      .from(sorteos)
      .where(eq(sorteos.empresaId, empresa.id))
      .limit(1);

    if (existingSorteos.length === 0) {
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const fechaSorteo = tomorrow.toISOString().slice(0, 10);
      const horaCorteLocal = "13:30:00";
      const cutoffAt = resolveCutoffUtc(
        fechaSorteo,
        horaCorteLocal,
        empresa.timezone
      );

      const [sorteo] = await tx
        .insert(sorteos)
        .values({
          empresaId: empresa.id,
          nombre: "Florida Mediodía",
          fechaSorteo,
          horaCorteLocal,
          timezone: empresa.timezone,
          cutoffAt,
          estado: "ABIERTO",
          creadoPorId: banquero.id,
        })
        .returning();

      await recordAuditEvent(tx, {
        empresaId: empresa.id,
        actorId: banquero.id,
        actorRol: "BANQUERO",
        entidad: "SORTEO",
        entidadId: sorteo.id,
        accion: "SORTEO_CREADO",
        estadoNuevo: "ABIERTO",
        motivo: "Sorteo inicial de demostración",
      });
    }

    console.log("Seed completado:");
    console.log(`- Master:    ${masterEmail} / Master1234!`);
    console.log(`- Empresa:   ${empresa.nombre} (${empresa.slug})`);
    console.log(`- Banquero:  ${banqueroEmail} / Banquero1234!`);
    console.log(`- Recogedor: ${recogedorEmail} / Recogedor1234!`);
    console.log(`- Jugador:   ${jugadorEmail} / Jugador1234!`);
  });
}

seed()
  .catch((error) => {
    console.error("Error ejecutando seed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
