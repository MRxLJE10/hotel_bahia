import { ReservationStatus } from '../reservations/reservation-status';
import { ReservationView } from '../reservations/reservation-view';
import { buildAccount, consumptionLines, lodgingLines } from './account';

const NOW = new Date('2027-02-12T17:00:00Z');

function makeView(overrides: Partial<ReservationView> = {}): ReservationView {
  return {
    id: 'res1',
    code: 'BAH-AAAAAA',
    status: ReservationStatus.EnCurso,
    checkIn: '2027-02-10',
    checkOut: '2027-02-12',
    guests: 2,
    nights: 2,
    total: 250000,
    cancellationFee: 0,
    cancelledAt: null,
    checkedInAt: NOW,
    checkedOutAt: null,
    createdAt: NOW,
    room: { id: 'r1', number: '101', type: 'Doble' },
    guest: { id: 'g1', fullName: 'Ana Pérez', email: 'ana@correo.co' },
    ...overrides,
  };
}

const summary = {
  reservationId: 'res1',
  items: [
    {
      id: 'c1',
      item: { id: 'i1', name: 'Agua 600 ml' },
      quantity: 2,
      unitPrice: 6000,
      total: 12000,
      createdAt: NOW,
    },
  ],
  total: 12000,
};

describe('cuenta de la reserva', () => {
  it('cobra el hospedaje con el total de la reserva', () => {
    expect(lodgingLines(makeView())).toEqual([
      expect.objectContaining({
        concept: 'Hospedaje',
        quantity: 2,
        unitPrice: 125000,
        total: 250000,
      }),
    ]);
  });

  it('una reserva cancelada solo cobra el cargo por cancelación', () => {
    expect(
      lodgingLines(
        makeView({
          status: ReservationStatus.Cancelada,
          cancellationFee: 125000,
        }),
      ),
    ).toEqual([
      expect.objectContaining({
        concept: 'Cargo por cancelación',
        total: 125000,
      }),
    ]);
    expect(
      lodgingLines(makeView({ status: ReservationStatus.Cancelada })),
    ).toEqual([]);
  });

  it('muestra el hospedaje aunque la reserva no tenga habitación cargada', () => {
    const [line] = lodgingLines(makeView({ room: null }));
    expect(line.detail).toContain('2027-02-10 a 2027-02-12');
  });

  it('convierte los consumos en líneas del minibar', () => {
    expect(consumptionLines(summary)).toEqual([
      {
        concept: 'Agua 600 ml',
        detail: 'Minibar',
        quantity: 2,
        unitPrice: 6000,
        total: 12000,
      },
    ]);
  });

  it('suma hospedaje y consumos', () => {
    const account = buildAccount(makeView(), summary, [], NOW);
    expect(account).toMatchObject({
      lodgingTotal: 250000,
      consumptionsTotal: 12000,
      total: 262000,
      issuedAt: NOW,
    });
  });
});
