import { seasonError, seasonsOverlap } from './season-rules';

describe('reglas de temporadas', () => {
  it('rechaza un fin anterior al inicio', () => {
    expect(seasonError('2027-03-10', '2027-03-09', 20)).toMatch(/fin/);
  });

  it('acepta un solo día de temporada', () => {
    expect(seasonError('2027-03-10', '2027-03-10', 20)).toBeNull();
  });

  it('rechaza recargos fuera de 0 a 100', () => {
    expect(seasonError('2027-03-10', '2027-03-12', -1)).toMatch(/recargo/);
    expect(seasonError('2027-03-10', '2027-03-12', 101)).toMatch(/recargo/);
    expect(seasonError('2027-03-10', '2027-03-12', 0)).toBeNull();
    expect(seasonError('2027-03-10', '2027-03-12', 100)).toBeNull();
  });

  it('detecta solape cuando comparten al menos un día', () => {
    const march = { startDate: '2027-03-10', endDate: '2027-03-20' };
    expect(
      seasonsOverlap(march, { startDate: '2027-03-20', endDate: '2027-03-25' }),
    ).toBe(true);
    expect(
      seasonsOverlap(march, { startDate: '2027-03-01', endDate: '2027-03-10' }),
    ).toBe(true);
  });

  it('no hay solape si son consecutivas sin días en común', () => {
    const march = { startDate: '2027-03-10', endDate: '2027-03-20' };
    expect(
      seasonsOverlap(march, { startDate: '2027-03-21', endDate: '2027-03-25' }),
    ).toBe(false);
  });
});
