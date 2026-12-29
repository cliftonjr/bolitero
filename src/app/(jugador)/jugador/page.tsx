import { RoleShell } from "@/components/RoleShell";
import { TicketCard } from "@/components/TicketCard";
import { enforcePageRole } from "@/lib/auth";

export default async function JugadorDashboardPage() {
  await enforcePageRole("JUGADOR");
  return (
    <RoleShell
      rol="JUGADOR"
      empresaNombre="Banca Central Piloto"
      titulo="Mis Tickets"
      subtitulo="Historial personal de solicitudes registradas antes de la hora de corte."
    >
      <div className="grid gap-4 md:grid-cols-2">
        <TicketCard
          codigoTicket="BOL-9F2A11C0"
          sorteoNombre="Florida Mediodía"
          modalidad="FIJO"
          numeros="27"
          montoCentavos={2500}
          estado="APROBADA"
          cutoffLocal="13:30:00 EST"
          createdAtLocal="12:41:08 EST"
        />
        <TicketCard
          codigoTicket="BOL-4C8E77D1"
          sorteoNombre="Florida Mediodía"
          modalidad="PARLET"
          numeros="14-27"
          montoCentavos={1000}
          estado="PENDIENTE"
          cutoffLocal="13:30:00 EST"
          createdAtLocal="13:12:44 EST"
        />
        <TicketCard
          codigoTicket="BOL-1A7B90F2"
          sorteoNombre="Florida Mediodía"
          modalidad="CORRIDO"
          numeros="84"
          montoCentavos={1500}
          estado="RECHAZADA"
          cutoffLocal="13:30:00 EST"
          createdAtLocal="13:30:01 EST"
          motivoDecision="Solicitud recibida después de la hora de corte"
        />
      </div>
    </RoleShell>
  );
}
