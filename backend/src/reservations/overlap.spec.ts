import { LessThan, MoreThan } from 'typeorm';
import { overlapsStay } from './overlap';

describe('overlapsStay', () => {
  it('busca reservas que entran antes de la salida y salen después de la entrada', () => {
    expect(overlapsStay('2027-03-10', '2027-03-12')).toEqual({
      checkIn: LessThan('2027-03-12'),
      checkOut: MoreThan('2027-03-10'),
    });
  });
});
