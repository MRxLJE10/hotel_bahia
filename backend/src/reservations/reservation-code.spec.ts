import { generateReservationCode } from './reservation-code';

describe('generateReservationCode', () => {
  it('tiene el formato BAH-XXXXXX sin caracteres ambiguos', () => {
    for (let i = 0; i < 200; i++) {
      expect(generateReservationCode()).toMatch(
        /^BAH-[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/,
      );
    }
  });

  it('usa la fuente de aleatoriedad indicada', () => {
    expect(generateReservationCode(() => 0)).toBe('BAH-AAAAAA');
  });
});
