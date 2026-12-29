import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import { usuarios } from "@/db/schema";
import {
  getHomePathForRole,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";

const loginSchema = z
  .object({
    email: z.string().trim().email().max(190),
    password: z.string().min(1).max(128),
  })
  .strict();

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Base de datos no configurada." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Credenciales con formato inválido." },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const db = getDb();
  const [user] = await db
    .select()
    .from(usuarios)
    .where(and(eq(usuarios.email, email), eq(usuarios.activo, true)))
    .limit(1);

  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return NextResponse.json(
      { error: "Correo o contraseña incorrectos." },
      { status: 401 }
    );
  }

  await setSessionCookie(user.id);

  return NextResponse.json({
    ok: true,
    user: {
      id: user.id,
      nombre: user.nombre,
      rol: user.rol,
    },
    redirectTo: getHomePathForRole(user.rol),
  });
}
