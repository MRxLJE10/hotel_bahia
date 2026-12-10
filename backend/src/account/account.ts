import { ReservationStatus } from '../reservations/reservation-status';
import { ReservationView } from '../reservations/reservation-view';
import { RoomChangeView } from '../reception/reception-views';
import { ConsumptionsSummary } from '../supplies/supply-views';

export interface AccountLine {
  concept: string;
  detail: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

// Cuenta de la reserva (RF-06): hospedaje + consumos del minibar.
export interface Account {
  reservation: ReservationView;
  issuedAt: Date;
  lodging: AccountLine[];
  consumptions: AccountLine[];
  roomChanges: RoomChangeView[];
  lodgingTotal: number;
  consumptionsTotal: number;
  total: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

// El hospedaje sale del total de la reserva (ya trae el recargo de temporada).
// Una reserva cancelada solo cobra el cargo por cancelación, si lo hubo.
export function lodgingLines(r: ReservationView): AccountLine[] {
  if (r.status === ReservationStatus.Cancelada) {
    return r.cancellationFee > 0
      ? [
          {
            concept: 'Cargo por cancelación',
            detail: 'Cancelada con menos de 48 h de anticipación',
            quantity: 1,
            unitPrice: r.cancellationFee,
            total: r.cancellationFee,
          },
        ]
      : [];
  }
  const room = r.room ? `Habitación ${r.room.number} · ${r.room.type}` : '';
  return [
    {
      concept: 'Hospedaje',
      detail: `${room} · ${r.checkIn} a ${r.checkOut} (incluye recargo de temporada, si aplica)`,
      quantity: r.nights,
      unitPrice: round2(r.total / r.nights),
      total: r.total,
    },
  ];
}

export function consumptionLines(summary: ConsumptionsSummary): AccountLine[] {
  return summary.items.map((c) => ({
    concept: c.item.name,
    detail: 'Minibar',
    quantity: c.quantity,
    unitPrice: c.unitPrice,
    total: c.total,
  }));
}

export function buildAccount(
  reservation: ReservationView,
  summary: ConsumptionsSummary,
  roomChanges: RoomChangeView[],
  issuedAt: Date,
): Account {
  const lodging = lodgingLines(reservation);
  const consumptions = consumptionLines(summary);
  const sum = (lines: AccountLine[]) =>
    round2(lines.reduce((acc, line) => acc + line.total, 0));
  const lodgingTotal = sum(lodging);
  const consumptionsTotal = sum(consumptions);
  return {
    reservation,
    issuedAt,
    lodging,
    consumptions,
    roomChanges,
    lodgingTotal,
    consumptionsTotal,
    total: round2(lodgingTotal + consumptionsTotal),
  };
}
