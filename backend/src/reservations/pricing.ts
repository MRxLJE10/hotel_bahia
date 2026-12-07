import { nightsOf } from './stay';

export interface SeasonRange {
  startDate: string;
  endDate: string;
  surchargePercent: number;
}

export interface Quote {
  nights: number;
  total: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

// Recargo de una noche: el mayor de las temporadas que la incluyen (0 si ninguna).
export function surchargeFor(night: string, seasons: SeasonRange[]): number {
  return seasons
    .filter((s) => s.startDate <= night && night <= s.endDate)
    .reduce((max, s) => Math.max(max, s.surchargePercent), 0);
}

/**
 * RF-03: total = noches × tarifa, con recargo de temporada alta.
 * Se calcula noche a noche: solo las noches que caen en temporada llevan recargo.
 */
export function quoteStay(
  rate: number,
  checkIn: string,
  checkOut: string,
  seasons: SeasonRange[],
): Quote {
  const nights = nightsOf(checkIn, checkOut);
  const total = nights.reduce(
    (sum, night) => sum + rate * (1 + surchargeFor(night, seasons) / 100),
    0,
  );
  return { nights: nights.length, total: round2(total) };
}
