import type { EstadoJugada, ModalidadJugada } from "@/db/schema";

export interface TicketCardProps {
  codigoTicket: string;
  sorteoNombre: string;
  modalidad: ModalidadJugada;
  numeros: string;
  montoCentavos: number;
  estado: EstadoJugada;
  cutoffLocal: string;
  createdAtLocal: string;
  motivoDecision?: string | null;
}

const ESTADO_STYLES: Record<
  EstadoJugada,
  { label: string; badgeClass: string }
> = {
  PENDIENTE: {
    label: "Pendiente",
    badgeClass:
      "border border-[#D8D2C5] bg-[#EFECE4] text-[#4E4A41]",
  },
  APROBADA: {
    label: "Aprobada",
    badgeClass:
      "border border-[#0F5132] bg-[#E7F1EC] text-[#0F5132]",
  },
  RECHAZADA: {
    label: "Rechazada",
    badgeClass:
      "border border-[#9A3412] bg-[#FAEDE7] text-[#9A3412]",
  },
  ANULADA: {
    label: "Anulada",
    badgeClass:
      "border border-[#9A3412] bg-[#FAEDE7] text-[#9A3412]",
  },
};

export function formatCentavos(montoCentavos: number): string {
  const amount = montoCentavos / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function TicketCard({
  codigoTicket,
  sorteoNombre,
  modalidad,
  numeros,
  montoCentavos,
  estado,
  cutoffLocal,
  createdAtLocal,
  motivoDecision,
}: TicketCardProps) {
  const estadoUi = ESTADO_STYLES[estado];

  return (
    <article className="ledger-card rounded-sm p-4">
      <div className="flex items-start justify-between gap-3 border-b border-[#D8D2C5] pb-3">
        <div>
          <p className="font-ledger text-xs tracking-wider text-[#6F695D] uppercase">
            Ticket #{codigoTicket}
          </p>
          <h3 className="mt-0.5 text-sm font-semibold text-[#1C1B18]">
            {sorteoNombre}
          </h3>
        </div>
        <span
          className={`inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-medium ${estadoUi.badgeClass}`}
        >
          {estadoUi.label}
        </span>
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="text-[11px] uppercase tracking-wide text-[#6F695D]">
            Modalidad
          </dt>
          <dd className="mt-0.5 font-medium text-[#1C1B18]">{modalidad}</dd>
        </div>
        <div>
          <dt className="text-[11px] uppercase tracking-wide text-[#6F695D]">
            Números
          </dt>
          <dd className="font-ledger mt-0.5 text-base font-semibold text-[#0F5132] tabular-nums">
            {numeros}
          </dd>
        </div>
        <div className="text-right">
          <dt className="text-[11px] uppercase tracking-wide text-[#6F695D]">
            Registro
          </dt>
          <dd className="font-ledger mt-0.5 text-base font-semibold text-[#1C1B18] tabular-nums">
            {formatCentavos(montoCentavos)}
          </dd>
        </div>
      </dl>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#D8D2C5] pt-2.5 text-xs text-[#6F695D] tabular-nums">
        <span>Corte: {cutoffLocal}</span>
        <span>Emitido: {createdAtLocal}</span>
      </div>

      {motivoDecision ? (
        <p className="mt-2.5 border-l-2 border-[#9A3412] bg-[#FAEDE7] px-2.5 py-1.5 text-xs text-[#9A3412]">
          Motivo: {motivoDecision}
        </p>
      ) : null}
    </article>
  );
}
