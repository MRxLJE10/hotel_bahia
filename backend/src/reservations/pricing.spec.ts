import { quoteStay, surchargeFor } from './pricing';

const seasons = [
  { startDate: '2026-12-15', endDate: '2027-01-15', surchargePercent: 30 },
  { startDate: '2027-01-01', endDate: '2027-01-01', surchargePercent: 50 },
];

describe('surchargeFor', () => {
  it('es 0 fuera de temporada', () => {
    expect(surchargeFor('2026-12-14', seasons)).toBe(0);
    expect(surchargeFor('2027-01-16', seasons)).toBe(0);
  });

  it('incluye los días de inicio y fin de la temporada', () => {
    expect(surchargeFor('2026-12-15', seasons)).toBe(30);
    expect(surchargeFor('2027-01-15', seasons)).toBe(30);
  });

  it('si dos temporadas se cruzan, aplica el mayor recargo', () => {
    expect(surchargeFor('2027-01-01', seasons)).toBe(50);
  });
});

describe('quoteStay', () => {
  it('fuera de temporada: noches × tarifa', () => {
    expect(quoteStay(150000, '2027-02-01', '2027-02-04', seasons)).toEqual({
      nights: 3,
      total: 450000,
    });
  });

  it('toda la estadía en temporada: noches × tarifa × (1 + recargo)', () => {
    expect(quoteStay(100000, '2026-12-20', '2026-12-22', seasons)).toEqual({
      nights: 2,
      total: 260000,
    });
  });

  it('estadía mixta: solo las noches de temporada llevan recargo', () => {
    // 14 dic sin recargo, 15 dic +30 %. La noche del 16 (salida) no se cobra.
    expect(quoteStay(100000, '2026-12-14', '2026-12-16', seasons)).toEqual({
      nights: 2,
      total: 230000,
    });
  });

  it('redondea a centavos', () => {
    expect(
      quoteStay(100.005, '2027-03-01', '2027-03-02', [
        {
          startDate: '2027-03-01',
          endDate: '2027-03-01',
          surchargePercent: 10,
        },
      ]).total,
    ).toBe(110.01);
  });
});
