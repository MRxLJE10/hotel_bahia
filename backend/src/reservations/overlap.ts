import { FindOptionsWhere, LessThan, MoreThan } from 'typeorm';
import { Reservation } from './entities/reservation.entity';

// Dos estadías [a, b) y [c, d) se solapan si a < d y c < b.
// Así, el día de salida de una reserva puede ser el de entrada de otra.
export function overlapsStay(
  checkIn: string,
  checkOut: string,
): FindOptionsWhere<Reservation> {
  return { checkIn: LessThan(checkOut), checkOut: MoreThan(checkIn) };
}
