import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import { usuarios, type RolUsuario } from "@/db/schema";
import type { AuthenticatedActor } from "./tenant";

export const SESSION_COOKIE_NAME = "bolitero_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 horas
const SCRYPT_KEY_LENGTH = 64;

interface SessionTokenPayload {
  sub: string;
  iat: number;
  exp: number;
}

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret && secret.length >= 32) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "AUTH_SECRET debe estar definido con al menos 32 caracteres en producción."
    );
  }
  return "bolitero-dev-only-secret-change-in-prod";
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto
    .scryptSync(password, salt, SCRYPT_KEY_LENGTH)
    .toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LENGTH);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}

export function signSessionToken(
  userId: string,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): string {
  const payload: SessionTokenPayload = {
    sub: userId,
    iat: nowSeconds,
    exp: nowSeconds + SESSION_TTL_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
    "base64url"
  );
  const signature = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(
  token: string,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): SessionTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }
  const [encodedPayload, signature] = parts;
  const expectedSignature = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encodedPayload)
    .digest("base64url");

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSignature);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    ) as SessionTokenPayload;
    if (!parsed.sub || typeof parsed.exp !== "number" || parsed.exp <= nowSeconds) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getHomePathForRole(rol: RolUsuario): string {
  switch (rol) {
    case "MASTER":
      return "/master";
    case "BANQUERO":
      return "/empresa";
    case "RECOGEDOR":
      return "/recogedor";
    case "JUGADOR":
      return "/jugador";
  }
}

/**
 * Resuelve la sesión exclusivamente en el servidor leyendo la cookie firmada
 * y re-verificando en la base de datos que el usuario siga activo, obteniendo
 * su rol y empresa_id reales desde PostgreSQL (nunca desde el cliente).
 */
export async function getServerSession(): Promise<AuthenticatedActor | null> {
  if (!isDatabaseConfigured()) {
    return null;
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    return null;
  }

  const db = getDb();
  const [user] = await db
    .select({
      id: usuarios.id,
      email: usuarios.email,
      nombre: usuarios.nombre,
      rol: usuarios.rol,
      empresaId: usuarios.empresaId,
      recogedorId: usuarios.recogedorId,
      activo: usuarios.activo,
    })
    .from(usuarios)
    .where(and(eq(usuarios.id, payload.sub), eq(usuarios.activo, true)))
    .limit(1);

  if (!user) {
    return null;
  }

  return {
    userId: user.id,
    email: user.email,
    nombre: user.nombre,
    rol: user.rol,
    empresaId: user.empresaId,
    recogedorId: user.recogedorId,
  };
}

export async function requireServerSession(
  allowedRoles?: readonly RolUsuario[]
): Promise<AuthenticatedActor> {
  const session = await getServerSession();
  if (!session) {
    throw new AuthError(401, "Sesión requerida.");
  }
  if (allowedRoles && !allowedRoles.includes(session.rol)) {
    throw new AuthError(403, "No tiene permisos para esta operación.");
  }
  return session;
}

/**
 * Guardia de servidor para páginas App Router por rol.
 * Cuando DATABASE_URL está configurada, exige sesión activa y rol exacto.
 */
export async function enforcePageRole(
  expectedRole: RolUsuario
): Promise<AuthenticatedActor | null> {
  if (!isDatabaseConfigured()) {
    return null;
  }
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }
  if (session.rol !== expectedRole) {
    redirect(getHomePathForRole(session.rol));
  }
  return session;
}

export async function setSessionCookie(userId: string): Promise<void> {
  const token = signSessionToken(userId);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export class AuthError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}
