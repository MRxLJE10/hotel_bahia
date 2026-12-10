import { buildAccount } from './account';
import {
  formatCop,
  hotelDateTime,
  plural,
  renderAccountPdf,
} from './account-pdf';
import { ReservationStatus } from '../reservations/reservation-status';
import { ReservationView } from '../reservations/reservation-view';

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

function consumptions(count: number) {
  const items = Array.from({ length: count }, (_, i) => ({
    id: `c${i}`,
    item: { id: 'i1', name: 'Agua 600 ml' },
    quantity: 1,
    unitPrice: 6000,
    total: 6000,
    createdAt: NOW,
  }));
  return { reservationId: 'res1', items, total: 6000 * count };
}

describe('cuenta en PDF', () => {
  it('formatea pesos, fechas en hora de Colombia y plurales', () => {
    expect(formatCop(1234567).replace(/\s/g, ' ')).toBe('$ 1.234.567');
    expect(hotelDateTime(NOW)).toContain('2027');
    expect(plural(1, 'noche', 'noches')).toBe('1 noche');
    expect(plural(3, 'noche', 'noches')).toBe('3 noches');
  });

  it('genera un PDF válido con hospedaje, consumos y cambios', async () => {
    const account = buildAccount(
      makeView({ checkedOutAt: NOW }),
      consumptions(2),
      [
        {
          id: 'ch1',
          from: { id: 'r1', number: '101' },
          to: { id: 'r2', number: '202' },
          reason: 'Ruido',
          changedAt: NOW,
        },
        {
          id: 'ch2',
          from: { id: 'r2', number: '202' },
          to: { id: 'r3', number: '303' },
          reason: null,
          changedAt: NOW,
        },
      ],
      NOW,
    );
    const pdf = await renderAccountPdf(account);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(1000);
  });

  it('genera la cuenta sin cargos ni consumos', async () => {
    const view = makeView({
      status: ReservationStatus.Cancelada,
      checkedInAt: null,
      room: null,
      guest: { id: 'g1', fullName: '', email: 'ana@correo.co' },
    });
    const pdf = await renderAccountPdf(
      buildAccount(view, consumptions(0), [], NOW),
    );
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('pasa a otra página cuando hay muchos consumos', async () => {
    const short = await renderAccountPdf(
      buildAccount(makeView(), consumptions(1), [], NOW),
    );
    const long = await renderAccountPdf(
      buildAccount(makeView(), consumptions(60), [], NOW),
    );
    const pages = (pdf: Buffer) =>
      (pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;
    expect(pages(short)).toBe(1);
    expect(pages(long)).toBeGreaterThan(1);
  });
});
