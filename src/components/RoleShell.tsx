import Link from "next/link";
import type { ReactNode } from "react";
import type { RolUsuario } from "@/db/schema";

interface RoleShellProps {
  rol: RolUsuario;
  titulo: string;
  subtitulo: string;
  empresaNombre?: string;
  children: ReactNode;
}

const ROLE_LINKS: Array<{ href: string; label: string; rol: RolUsuario }> = [
  { href: "/master", label: "Master SaaS", rol: "MASTER" },
  { href: "/empresa", label: "Empresa / Banca", rol: "BANQUERO" },
  { href: "/recogedor", label: "Recogedor", rol: "RECOGEDOR" },
  { href: "/jugador", label: "Jugador", rol: "JUGADOR" },
];

export function RoleShell({
  rol,
  titulo,
  subtitulo,
  empresaNombre,
  children,
}: RoleShellProps) {
  return (
    <div className="min-h-screen bg-[#F6F4EF] text-[#1C1B18]">
      <header className="border-b border-[#D8D2C5] bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-8 w-8 items-center justify-center rounded-sm bg-[#0F5132] font-serif text-base font-bold text-[#F6F4EF]"
            >
              B
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight text-[#1C1B18]">
                  Bolitero
                </span>
                <span className="rounded-sm border border-[#0F5132] bg-[#E7F1EC] px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#0F5132] uppercase">
                  {rol}
                </span>
              </div>
              {empresaNombre ? (
                <p className="text-xs text-[#6F695D]">{empresaNombre}</p>
              ) : null}
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-2 text-xs">
            {ROLE_LINKS.filter((item) => item.rol === rol).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-sm border border-[#0F5132] bg-[#0F5132] px-2.5 py-1.5 font-medium text-[#FFFFFF]"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/login"
              className="rounded-sm border border-[#D8D2C5] bg-[#F6F4EF] px-2.5 py-1.5 font-medium text-[#4E4A41] hover:border-[#9A3412] hover:text-[#9A3412]"
            >
              Cambiar sesión
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6 border-b border-[#D8D2C5] pb-4">
          <h1 className="text-xl font-semibold tracking-tight text-[#1C1B18]">
            {titulo}
          </h1>
          <p className="mt-1 text-sm text-[#6F695D]">{subtitulo}</p>
        </div>
        {children}
      </main>
    </div>
  );
}
