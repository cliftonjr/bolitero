import Link from "next/link";
import { LoginForm } from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F6F4EF] px-4 py-12">
      <div className="ledger-card w-full max-w-md rounded-sm p-6">
        <div className="border-b border-[#D8D2C5] pb-4">
          <p className="font-ledger text-xs tracking-wider text-[#0F5132] uppercase">
            Bolitero · Acceso autenticado
          </p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-[#1C1B18]">
            Cuaderno de Banca
          </h1>
          <p className="mt-1 text-xs text-[#6F695D]">
            La sesión resuelve rol y empresa exclusivamente en el servidor.
          </p>
        </div>

        <div className="mt-5">
          <LoginForm />
        </div>

        <div className="mt-5 border-t border-dashed border-[#D8D2C5] pt-4 text-xs text-[#6F695D]">
          <p>
            Plataforma SaaS B2B por suscripción. No realiza custodia de apuestas
            ni liquidación automática.
          </p>
          <Link
            href="/"
            className="mt-2 inline-block font-medium text-[#0F5132] hover:underline"
          >
            ← Volver al inicio
          </Link>
        </div>
      </div>
    </div>
  );
}
