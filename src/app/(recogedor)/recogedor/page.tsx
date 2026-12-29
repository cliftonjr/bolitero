import { LedgerTable, type LedgerRow } from "@/components/LedgerTable";
import { RoleShell } from "@/components/RoleShell";
import { enforcePageRole } from "@/lib/auth";

const RECOGEDOR_ROWS: LedgerRow[] = [
  {
    id: "rec-1",
    codigoTicket: "BOL-4C8E77D1",
    sorteoNombre: "Florida Mediodía",
    jugadorNombre: "Mateo Silva",
    modalidad: "PARLET",
    numeros: "14-27",
    montoCentavos: 1000,
    estado: "PENDIENTE",
    horaRegistro: "13:12:44 EST",
  },
  {
    id: "rec-2",
    codigoTicket: "BOL-1A7B90F2",
    sorteoNombre: "Florida Mediodía",
    jugadorNombre: "Mateo Silva",
    modalidad: "CORRIDO",
    numeros: "84",
    montoCentavos: 1500,
    estado: "RECHAZADA",
    horaRegistro: "13:30:01 EST",
    motivoDecision: "Solicitud recibida después de la hora de corte",
  },
];

export default async function RecogedorDashboardPage() {
  await enforcePageRole("RECOGEDOR");
  return (
    <RoleShell
      rol="RECOGEDOR"
      empresaNombre="Banca Central Piloto"
      titulo="Mesa del Recogedor"
      subtitulo="Revisión y decisión de jugadas únicamente de sus jugadores asignados. Rechazos y anulaciones exigen motivo obligatorio."
    >
      <div className="ledger-card mb-6 rounded-sm p-4">
        <p className="text-xs font-medium tracking-wide text-[#9A3412] uppercase">
          Regla de cierre atómico
        </p>
        <p className="mt-1 text-sm text-[#4E4A41]">
          Las aprobaciones vía{" "}
          <code className="font-ledger text-xs text-[#1C1B18]">
            POST /api/jugadas/[id]/decision
          </code>{" "}
          se verifican dentro de una transacción SQL contra el reloj del
          servidor. Al alcanzarse la hora de corte, la aprobación queda
          bloqueada automáticamente.
        </p>
      </div>

      <LedgerTable
        title="Cola de jugadas asignadas"
        subtitle="Filtrado en servidor por empresa_id y recogedor_id."
        rows={RECOGEDOR_ROWS}
      />
    </RoleShell>
  );
}
