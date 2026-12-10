import { ReservationStatus } from '../reservations/reservation-status';
import { canChangeRoom, checkInError } from './reception-rules';

describe('reglas de recepción', () => {
  it('permite el check-in desde el día de llegada hasta antes de la salida', () => {
    expect(checkInError('2027-02-10', '2027-02-10', '2027-02-12')).toBeNull();
    expect(checkInError('2027-02-11', '2027-02-10', '2027-02-12')).toBeNull();
  });

  it('rechaza el check-in antes de la fecha de llegada', () => {
    expect(checkInError('2027-02-09', '2027-02-10', '2027-02-12')).toContain(
      'desde el 2027-02-10',
    );
  });

  it('rechaza el check-in el día de salida o después', () => {
    expect(checkInError('2027-02-12', '2027-02-10', '2027-02-12')).toContain(
      'terminó',
    );
  });

  it('solo cambia de habitación reservas confirmadas o en curso', () => {
    expect(canChangeRoom(ReservationStatus.Confirmada)).toBe(true);
    expect(canChangeRoom(ReservationStatus.EnCurso)).toBe(true);
    expect(canChangeRoom(ReservationStatus.Pendiente)).toBe(false);
    expect(canChangeRoom(ReservationStatus.Finalizada)).toBe(false);
    expect(canChangeRoom(ReservationStatus.Cancelada)).toBe(false);
  });
});
