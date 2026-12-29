import { describe, expect, it } from "vitest";
import {
  assertCanDecideJugada,
  assertCanReadJugada,
  assertSameEmpresa,
  buildJugadasScopeFilter,
  canDecideJugada,
  canReadJugada,
  TenantIsolationError,
  type AuthenticatedActor,
  type TenantScopedJugada,
} from "@/lib/tenant";

const EMPRESA_A = "11111111-1111-4111-8111-111111111111";
const EMPRESA_B = "22222222-2222-4222-8222-222222222222";

const banqueroA: AuthenticatedActor = {
  userId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  email: "banquero@a.test",
  nombre: "Banquero A",
  rol: "BANQUERO",
  empresaId: EMPRESA_A,
  recogedorId: null,
};

const banqueroB: AuthenticatedActor = {
  userId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
  email: "banquero@b.test",
  nombre: "Banquero B",
  rol: "BANQUERO",
  empresaId: EMPRESA_B,
  recogedorId: null,
};

const recogedorA1: AuthenticatedActor = {
  userId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
  email: "recogedor1@a.test",
  nombre: "Recogedor A1",
  rol: "RECOGEDOR",
  empresaId: EMPRESA_A,
  recogedorId: null,
};

const recogedorA2: AuthenticatedActor = {
  userId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
  email: "recogedor2@a.test",
  nombre: "Recogedor A2",
  rol: "RECOGEDOR",
  empresaId: EMPRESA_A,
  recogedorId: null,
};

const jugadorA1: AuthenticatedActor = {
  userId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4",
  email: "jugador1@a.test",
  nombre: "Jugador A1",
  rol: "JUGADOR",
  empresaId: EMPRESA_A,
  recogedorId: recogedorA1.userId,
};

const master: AuthenticatedActor = {
  userId: "00000000-0000-4000-8000-000000000001",
  email: "master@bolitero.local",
  nombre: "Master",
  rol: "MASTER",
  empresaId: null,
  recogedorId: null,
};

const jugadaEmpresaA: TenantScopedJugada = {
  id: "99999999-9999-4999-8999-999999999991",
  empresaId: EMPRESA_A,
  jugadorId: jugadorA1.userId,
  recogedorId: recogedorA1.userId,
};

describe("aislamiento multi-tenant por empresa_id y recogedor_id", () => {
  it("impide acceso cruzado entre empresas", () => {
    expect(() => assertSameEmpresa(banqueroA, EMPRESA_A)).not.toThrow();
    expect(() => assertSameEmpresa(banqueroB, EMPRESA_A)).toThrow(
      TenantIsolationError
    );
    expect(canReadJugada(banqueroB, jugadaEmpresaA)).toBe(false);
    expect(canDecideJugada(banqueroB, jugadaEmpresaA)).toBe(false);
    expect(() => assertCanReadJugada(banqueroB, jugadaEmpresaA)).toThrow(
      TenantIsolationError
    );
  });

  it("restringe RECOGEDOR únicamente a jugadas asignadas a su recogedor_id", () => {
    expect(canReadJugada(recogedorA1, jugadaEmpresaA)).toBe(true);
    expect(canDecideJugada(recogedorA1, jugadaEmpresaA)).toBe(true);

    expect(canReadJugada(recogedorA2, jugadaEmpresaA)).toBe(false);
    expect(canDecideJugada(recogedorA2, jugadaEmpresaA)).toBe(false);
    expect(() => assertCanDecideJugada(recogedorA2, jugadaEmpresaA)).toThrow(
      TenantIsolationError
    );

    expect(buildJugadasScopeFilter(recogedorA1)).toEqual({
      empresaId: EMPRESA_A,
      recogedorId: recogedorA1.userId,
    });
  });

  it("restringe JUGADOR únicamente a lectura de sus propias jugadas y sin facultad de decisión", () => {
    expect(canReadJugada(jugadorA1, jugadaEmpresaA)).toBe(true);
    expect(canDecideJugada(jugadorA1, jugadaEmpresaA)).toBe(false);
    expect(buildJugadasScopeFilter(jugadorA1)).toEqual({
      empresaId: EMPRESA_A,
      jugadorId: jugadorA1.userId,
    });
  });

  it("evita que MASTER mezcle cuadernos operativos de empresas", () => {
    expect(canReadJugada(master, jugadaEmpresaA)).toBe(false);
    expect(() => buildJugadasScopeFilter(master)).toThrow(TenantIsolationError);
  });
});
