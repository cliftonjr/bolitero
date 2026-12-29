import { LedgerTable, type LedgerRow } from "@/components/LedgerTable";
import { RoleShell } from "@/components/RoleShell";
import { enforcePageRole } from "@/lib/auth";

const DEMO_ROWS: LedgerRow[] = [
  {
    id: "demo-1",
    codigoTicket: "BOL-9F2A11C0",
    sorteoNombre: "Florida Mediodía",
    jugadorNombre: "Mateo Silva",
    modalidad: "FIJO",
    numeros: "27",
    montoCentavos: 2500,
    estado: "APROBADA",
    horaRegistro: "12:41:08 EST",
  },
  {
    id: "demo-2",
    codigoTicket: "BOL-4C8E77D1",
    sorteoNombre: "Florida Mediodía",
    jugadorNombre: "Mateo Silva",
    modalidad: "PARLET",
    numeros: "14-27",
    montoCentavos: 1000,
    estado: "PENDIENTE",
    horaRegistro: "13:12:44 EST",
  },
];

export default async function EmpresaDashboardPage() {
  await enforcePageRole("BANQUERO");
  return (
    <RoleShell
      rol="BANQUERO"
      empresaNombre="Banca Central Piloto"
      titulo="Cuaderno de Empresa"
      subtitulo="Supervisión de sorteos, hora de corte en servidor (America/New_York), confirmación de resultados y control de jugadas."
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="ledger-card rounded-sm p-4">
          <p className="text-xs tracking-wide text-[#6F695D] uppercase">
            Próximo corte oficial
          </p>
          <p className="font-ledger mt-1 text-xl font-semibold text-[#0F5132] tabular-nums">
            13:30:00 EST
          </p>
          <p className="text-xs text-[#6F695D]">Florida Mediodía · ABIERTO</p>
        </div>
        <div className="ledger-card rounded-sm p-4">
          <p className="text-xs tracking-wide text-[#6F695D] uppercase">
            Modalidades activas
          </p>
          <p className="mt-1 text-sm font-semibold text-[#1C1B18]">
            FIJO · CORRIDO · PARLET
          </p>
          <p className="text-xs text-[#6F695D]">CENTENA desactivada por defecto</p>
        </div>
        <div className="ledger-card rounded-sm p-4">
          <p className="text-xs tracking-wide text-[#6F695D] uppercase">
            Endpoints operativos
          </p>
          <p className="font-ledger mt-1 text-xs text-[#4E4A41]">
            /api/sorteos · /api/jugadas · /api/resultados/confirmar
          </p>
        </div>
      </div>

      <div className="mt-6">
        <LedgerTable
          title="Asientos del sorteo actual"
          subtitle="Aislado estrictamente a la empresa autenticada en sesión."
          rows={DEMO_ROWS}
        />
      </div>
    </RoleShell>
  );
}
