import { BadRequestException, ConflictException } from '@nestjs/common';
import { ReservationStatus } from '../reservations/reservation-status';
import { SupplyCategory } from './supply-category';

// Alerta de existencias bajas: quedan tantas unidades como el mínimo, o menos.
export function isLowStock(quantity: number, minStock: number): boolean {
  return quantity <= minStock;
}

// Total del consumo en pesos, sin decimales de más.
export function chargeFor(unitPrice: number, quantity: number): number {
  return Math.round(unitPrice * quantity * 100) / 100;
}

// Solo se cargan a la cuenta productos del minibar de huéspedes alojados.
export function assertConsumable(
  status: ReservationStatus,
  category: SupplyCategory,
): void {
  if (category !== SupplyCategory.Minibar) {
    throw new BadRequestException(
      'Solo los productos del minibar se cargan a la cuenta',
    );
  }
  if (status !== ReservationStatus.EnCurso) {
    throw new ConflictException(
      `Solo se registran consumos de reservas En curso (esta está ${status})`,
    );
  }
}
