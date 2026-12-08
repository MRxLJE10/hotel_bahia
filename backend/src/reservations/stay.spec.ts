import {
  addDays,
  checkInInstant,
  hotelToday,
  nightsBetween,
  nightsOf,
  stayError,
} from './stay';

describe('stay', () => {
  it('suma días cruzando meses y años', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  });

  it('cuenta las noches de la estadía', () => {
    expect(nightsBetween('2027-01-10', '2027-01-13')).toBe(3);
    expect(nightsBetween('2027-01-10', '2027-01-10')).toBe(0);
    expect(nightsBetween('2027-01-10', '2027-01-08')).toBe(-2);
  });

  it('lista cada noche por la fecha en que empieza', () => {
    expect(nightsOf('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
    ]);
    expect(nightsOf('2027-01-02', '2027-01-01')).toEqual([]);
  });

  it('usa la fecha de Colombia, no la del servidor', () => {
    // 03:00 UTC del 8 de dic = 22:00 del 7 de dic en Colombia.
    expect(hotelToday(new Date('2026-12-08T03:00:00Z'))).toBe('2026-12-07');
    expect(hotelToday(new Date('2026-12-08T06:00:00Z'))).toBe('2026-12-08');
  });

  it('el check-in es a las 15:00 hora de Colombia (20:00 UTC)', () => {
    expect(checkInInstant('2027-01-10').toISOString()).toBe(
      '2027-01-10T20:00:00.000Z',
    );
  });

  describe('stayError', () => {
    const today = '2027-01-10';

    it('acepta una estadía válida desde hoy', () => {
      expect(stayError('2027-01-10', '2027-01-12', today)).toBeNull();
    });

    it.each([
      ['2027-01-09', '2027-01-12', /pasada/],
      ['2027-01-12', '2027-01-12', /posterior/],
      ['2027-01-12', '2027-01-11', /posterior/],
      ['2027-01-10', '2027-02-10', /máxima/],
    ])('rechaza %s → %s', (checkIn, checkOut, message) => {
      expect(stayError(checkIn, checkOut, today)).toMatch(message);
    });
  });
});
