import Link from "next/link";
import { redirect } from "next/navigation";
import { getHomePathForRole, getServerSession } from "@/lib/auth";

export default async function HomePage() {
  const session = await getServerSession();
  if (session) {
    redirect(getHomePathForRole(session.rol));
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F4EF] px-4 py-12">
      <div className="ledger-card w-full max-w-xl rounded-sm p-8">
        <div className="flex items-center gap-3 border-b border-[#D8D2C5] pb-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-sm bg-[#0F5132] font-serif text-xl font-bold text-[#F6F4EF]">
            B
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-[#1C1B18]">
              Bolitero — Cuaderno de Banca
            </h1>
            <p className="text-xs text-[#6F695D]">
              SaaS B2B de registro y auditoría operativa · Sin custodia de fondos
            </p>
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-[#4E4A41]">
          Control estricto por empresa, validación de hora de corte en servidor
          (<span className="font-ledger">America/New_York</span>), bitácora
          inmutable de decisiones y modalidades{" "}
          <span className="font-medium text-[#1C1B18]">
            FIJO, CORRIDO y PARLET
          </span>{" "}
          (con <span className="font-medium text-[#1C1B18]">CENTENA</span>{" "}
          configurable por suscripción).
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/login"
            className="rounded-sm bg-[#0F5132] px-4 py-2 text-sm font-medium text-[#FFFFFF] hover:opacity-95"
          >
            Iniciar sesión
          </Link>
          <Link
            href="/empresa"
            className="rounded-sm border border-[#D8D2C5] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#1C1B18] hover:border-[#0F5132] hover:text-[#0F5132]"
          >
            Vista Empresa
          </Link>
          <Link
            href="/recogedor"
            className="rounded-sm border border-[#D8D2C5] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#1C1B18] hover:border-[#0F5132] hover:text-[#0F5132]"
          >
            Vista Recogedor
          </Link>
          <Link
            href="/jugador"
            className="rounded-sm border border-[#D8D2C5] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#1C1B18] hover:border-[#0F5132] hover:text-[#0F5132]"
          >
            Vista Jugador
          </Link>
        </div>
      </div>
    </div>
  );
}
