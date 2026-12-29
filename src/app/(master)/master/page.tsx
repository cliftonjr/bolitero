import { RoleShell } from "@/components/RoleShell";
import { enforcePageRole } from "@/lib/auth";

const SAMPLE_TENANTS = [
  {
    id: "banca-central-piloto",
    nombre: "Banca Central Piloto",
    plan: "PILOTO",
    estado: "ACTIVA",
    timezone: "America/New_York",
    centenaHabilitada: false,
  },
];

export default async function MasterDashboardPage() {
  await enforcePageRole("MASTER");
  return (
    <RoleShell
      rol="MASTER"
      titulo="Administración SaaS B2B"
      subtitulo="Gestión de empresas suscritas, estado de licencia y bandera de modalidad CENTENA. Sin acceso a cuadernos operativos internos."
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="ledger-card rounded-sm p-4">
          <p className="text-xs tracking-wide text-[#6F695D] uppercase">
            Empresas activas
          </p>
          <p className="font-ledger mt-1 text-2xl font-semibold text-[#0F5132] tabular-nums">
            {SAMPLE_TENANTS.length}
          </p>
        </div>
        <div className="ledger-card rounded-sm p-4">
          <p className="text-xs tracking-wide text-[#6F695D] uppercase">
            Modelo operativo
          </p>
          <p className="mt-1 text-sm font-semibold text-[#1C1B18]">
            Suscripción SaaS B2B
          </p>
          <p className="text-xs text-[#6F695D]">
            Sin custodia · Sin liquidación automática
          </p>
        </div>
        <div className="ledger-card rounded-sm p-4">
          <p className="text-xs tracking-wide text-[#6F695D] uppercase">
            Política de borrado
          </p>
          <p className="mt-1 text-sm font-semibold text-[#9A3412]">
            Cero DELETE físico
          </p>
          <p className="text-xs text-[#6F695D]">
            Auditoría inmutable en audit_events
          </p>
        </div>
      </div>

      <section className="ledger-card mt-6 rounded-sm">
        <header className="border-b border-[#D8D2C5] px-4 py-3">
          <h2 className="text-sm font-semibold text-[#1C1B18]">
            Empresas suscritas
          </h2>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#D8D2C5] bg-[#F6F4EF] text-[11px] uppercase tracking-wider text-[#6F695D]">
                <th className="px-4 py-2 font-medium">Empresa</th>
                <th className="px-4 py-2 font-medium">Plan</th>
                <th className="px-4 py-2 font-medium">Zona horaria</th>
                <th className="px-4 py-2 font-medium">Flag CENTENA</th>
                <th className="px-4 py-2 font-medium">Suscripción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8D2C5]">
              {SAMPLE_TENANTS.map((tenant) => (
                <tr key={tenant.id}>
                  <td className="px-4 py-2.5 font-medium text-[#1C1B18]">
                    {tenant.nombre}
                  </td>
                  <td className="font-ledger px-4 py-2.5 text-xs text-[#4E4A41]">
                    {tenant.plan}
                  </td>
                  <td className="font-ledger px-4 py-2.5 text-xs text-[#4E4A41]">
                    {tenant.timezone}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-[#6F695D]">
                    {tenant.centenaHabilitada ? "Habilitada" : "Desactivada"}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="inline-flex rounded-sm border border-[#0F5132] bg-[#E7F1EC] px-2 py-0.5 text-xs font-medium text-[#0F5132]">
                      {tenant.estado}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </RoleShell>
  );
}
