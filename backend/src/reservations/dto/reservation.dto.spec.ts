import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateReservationDto } from './create-reservation.dto';
import { FindReservationsQueryDto } from './find-reservations-query.dto';

async function errorsOf<T extends object>(
  cls: new () => T,
  body: object,
): Promise<string[]> {
  const errors = await validate(plainToInstance(cls, body));
  return errors.map((e) => e.property).sort();
}

const ROOM = '0b1d5a52-3c6e-4f6a-9f0e-6f2b8f4a1c11';

describe('DTOs de reservas', () => {
  it('acepta una reserva válida', async () => {
    await expect(
      errorsOf(CreateReservationDto, {
        roomId: ROOM,
        checkIn: '2027-02-01',
        checkOut: '2027-02-03',
        guests: 2,
      }),
    ).resolves.toEqual([]);
  });

  it('rechaza ids, fechas y huéspedes inválidos', async () => {
    await expect(
      errorsOf(CreateReservationDto, {
        roomId: 'abc',
        checkIn: '2027-02-30',
        checkOut: 'mañana',
        guests: 0,
        guestId: 'x',
      }),
    ).resolves.toEqual(['checkIn', 'checkOut', 'guestId', 'guests', 'roomId']);
  });

  it('valida el filtro de estado', async () => {
    await expect(
      errorsOf(FindReservationsQueryDto, { status: 'Confirmada' }),
    ).resolves.toEqual([]);
    await expect(
      errorsOf(FindReservationsQueryDto, { status: 'Rara' }),
    ).resolves.toEqual(['status']);
  });
});
