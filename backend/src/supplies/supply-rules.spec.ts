import { BadRequestException, ConflictException } from '@nestjs/common';
import { ReservationStatus } from '../reservations/reservation-status';
import { SupplyCategory } from './supply-category';
import { assertConsumable, chargeFor, isLowStock } from './supply-rules';

describe('reglas de dotación', () => {
  it('alerta cuando quedan tantas unidades como el mínimo o menos', () => {
    expect(isLowStock(1, 2)).toBe(true);
    expect(isLowStock(2, 2)).toBe(true);
    expect(isLowStock(3, 2)).toBe(false);
  });

  it('calcula el cargo sin errores de redondeo', () => {
    expect(chargeFor(6000, 3)).toBe(18000);
    expect(chargeFor(0.1, 3)).toBe(0.3);
  });

  it('carga a la cuenta productos del minibar de reservas En curso', () => {
    expect(() =>
      assertConsumable(ReservationStatus.EnCurso, SupplyCategory.Minibar),
    ).not.toThrow();
  });

  it('rechaza ítems que no son del minibar', () => {
    expect(() =>
      assertConsumable(ReservationStatus.EnCurso, SupplyCategory.Lenceria),
    ).toThrow(BadRequestException);
  });

  it('rechaza consumos de reservas que no están En curso', () => {
    for (const status of [
      ReservationStatus.Pendiente,
      ReservationStatus.Confirmada,
      ReservationStatus.Finalizada,
      ReservationStatus.Cancelada,
    ]) {
      expect(() => assertConsumable(status, SupplyCategory.Minibar)).toThrow(
        ConflictException,
      );
    }
  });
});
