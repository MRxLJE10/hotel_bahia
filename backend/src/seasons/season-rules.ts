// Reglas puras de las temporadas altas (RF-03 y funcionalidad extra de P5).
// Las fechas son 'YYYY-MM-DD' e incluyen ambos extremos: una temporada del
// 1 al 3 de marzo cubre las noches del 1, 2 y 3.

export const MAX_SURCHARGE_PERCENT = 100;

// Valida el rango y el porcentaje. Devuelve el mensaje de error, o null si es válido.
export function seasonError(
  startDate: string,
  endDate: string,
  surchargePercent: number,
): string | null {
  if (endDate < startDate) {
    return 'La fecha de fin no puede ser anterior a la de inicio';
  }
  if (surchargePercent < 0 || surchargePercent > MAX_SURCHARGE_PERCENT) {
    return `El recargo debe estar entre 0 y ${MAX_SURCHARGE_PERCENT} %`;
  }
  return null;
}

// Dos temporadas se solapan si comparten al menos un día (ambos extremos incluidos).
export function seasonsOverlap(
  a: { startDate: string; endDate: string },
  b: { startDate: string; endDate: string },
): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}
