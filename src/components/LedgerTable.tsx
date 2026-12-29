import type { EstadoJugada, ModalidadJugada } from "@/db/schema";
import { formatCentavos } from "./TicketCard";

export interface LedgerRow {
  id: string;
  codigoTicket: string;
  sorteoNombre: string;
  jugadorNombre: string;
  modalidad: ModalidadJugada;
  numeros: string;
  montoCentavos: number;
  estado: EstadoJugada;
  horaRegistro: string;
  motivoDecision?: string | null;
}

export interface LedgerTableProps {
  title: string;
  subtitle?: string;
  rows: readonly LedgerRow[];
  emptyMessage?: string;
}

const BADGE_CLASS: Record<EstadoJugada, string> = {
  PENDIENTE: "border border-[#D8D2C5] bg-[#EFECE4] text-[#4E4A41]",
  APROBADA: "border border-[#0F5132] bg-[#E7F1EC] text-[#0F5132]",
  RECHAZADA: "border border-[#9A3412] bg-[#FAEDE7] text-[#9A3412]",
  ANULADA: "border border-[#9A3412] bg-[#FAEDE7] text-[#9A3412]",
};

export function LedgerTable({
  title,
  subtitle,
  rows,
  emptyMessage = "No hay asientos registrados en este cuaderno.",
}: LedgerTableProps) {
  const totalCentavos = rows
    .filter((r) => r.estado === "APROBADA" || r.estado === "PENDIENTE")
    .reduce((acc, r) => acc + r.montoCentavos, 0);

  return (
    <section className="ledger-card rounded-sm">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#D8D2C5] px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-[#1C1B18]">
            {title}
          </h2>
          {subtitle ? (
            <p className="text-xs text-[#6F695D]">{subtitle}</p>
          ) : null}
        </div>
        <div className="text-right text-xs text-[#6F695D] tabular-nums">
          <span>Asientos: {rows.length}</span>
          <span className="mx-2 text-[#D8D2C5]">|</span>
          <span>
            Suma activa:{" "}
            <strong className="font-ledger text-[#0F5132]">
              {formatCentavos(totalCentavos)}
            </strong>
          </span>
        </div>
      </header>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#D8D2C5] bg-[#F6F4EF] text-[11px] uppercase tracking-wider text-[#6F695D]">
              <th className="px-4 py-2 font-medium">Ticket</th>
              <th className="px-4 py-2 font-medium">Sorteo</th>
              <th className="px-4 py-2 font-medium">Jugador</th>
              <th className="px-4 py-2 font-medium">Modalidad</th>
              <th className="px-4 py-2 font-medium">Números</th>
              <th className="px-4 py-2 text-right font-medium">Registro</th>
              <th className="px-4 py-2 font-medium">Hora</th>
              <th className="px-4 py-2 font-medium">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D8D2C5]">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-sm text-[#6F695D]"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="hover:bg-[#F6F4EF]/60">
                  <td className="font-ledger px-4 py-2.5 text-xs text-[#1C1B18] tabular-nums">
                    {row.codigoTicket}
                  </td>
                  <td className="px-4 py-2.5 text-[#1C1B18]">
                    {row.sorteoNombre}
                  </td>
                  <td className="px-4 py-2.5 text-[#4E4A41]">
                    {row.jugadorNombre}
                  </td>
                  <td className="px-4 py-2.5 text-xs font-medium text-[#1C1B18]">
                    {row.modalidad}
                  </td>
                  <td className="font-ledger px-4 py-2.5 font-semibold text-[#0F5132] tabular-nums">
                    {row.numeros}
                  </td>
                  <td className="font-ledger px-4 py-2.5 text-right font-medium text-[#1C1B18] tabular-nums">
                    {formatCentavos(row.montoCentavos)}
                  </td>
                  <td className="font-ledger px-4 py-2.5 text-xs text-[#6F695D] tabular-nums">
                    {row.horaRegistro}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex rounded-sm px-2 py-0.5 text-xs font-medium ${BADGE_CLASS[row.estado]}`}
                    >
                      {row.estado}
                    </span>
                    {row.motivoDecision ? (
                      <p className="mt-1 max-w-[220px] text-[11px] text-[#9A3412]">
                        {row.motivoDecision}
                      </p>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
