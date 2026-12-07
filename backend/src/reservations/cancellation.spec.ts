import { cancellationFee } from './cancellation';

// Check-in del 10 de enero a las 15:00 Colombia = 20:00 UTC.
const CHECK_IN = '2027-01-10';
const at = (iso: string) => new Date(iso);

describe('cancellationFee', () => {
  it('es gratis con más de 48 h de anticipación', () => {
    expect(
      cancellationFee(at('2027-01-01T00:00:00Z'), CHECK_IN, 300000, 3),
    ).toBe(0);
  });

  it('es gratis exactamente a las 48 h', () => {
    expect(
      cancellationFee(at('2027-01-08T20:00:00Z'), CHECK_IN, 300000, 3),
    ).toBe(0);
  });

  it('cobra una noche con menos de 48 h', () => {
    expect(
      cancellationFee(at('2027-01-08T20:00:01Z'), CHECK_IN, 300000, 3),
    ).toBe(100000);
  });

  it('cobra el promedio por noche cuando hay recargo parcial', () => {
    expect(
      cancellationFee(at('2027-01-10T10:00:00Z'), CHECK_IN, 230000, 2),
    ).toBe(115000);
  });
});
