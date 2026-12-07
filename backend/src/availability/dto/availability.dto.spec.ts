import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AvailabilityQueryDto } from './availability-query.dto';
import { CalendarQueryDto } from './calendar-query.dto';

async function errorsOf<T extends object>(
  cls: new () => T,
  query: object,
): Promise<string[]> {
  const errors = await validate(plainToInstance(cls, query));
  return errors.map((e) => e.property).sort();
}

describe('DTOs de disponibilidad', () => {
  it('acepta una consulta con fechas, huéspedes y tipo', async () => {
    await expect(
      errorsOf(AvailabilityQueryDto, {
        checkIn: '2027-02-01',
        checkOut: '2027-02-03',
        guests: '2',
        type: 'Doble',
      }),
    ).resolves.toEqual([]);
  });

  it('exige las dos fechas y huéspedes válidos', async () => {
    await expect(errorsOf(AvailabilityQueryDto, {})).resolves.toEqual([
      'checkIn',
      'checkOut',
    ]);
    await expect(
      errorsOf(AvailabilityQueryDto, {
        checkIn: '2027-02-30',
        checkOut: '2027-03-01',
        guests: '0',
      }),
    ).resolves.toEqual(['checkIn', 'guests']);
  });

  it.each(['2027-06', '2027-12', '2028-01'])(
    'acepta el mes %s',
    async (month) => {
      await expect(errorsOf(CalendarQueryDto, { month })).resolves.toEqual([]);
    },
  );

  it.each([undefined, '2027-13', '2027-00', '2027-6', 'junio'])(
    'rechaza el mes %p',
    async (month) => {
      await expect(errorsOf(CalendarQueryDto, { month })).resolves.toEqual([
        'month',
      ]);
    },
  );
});
