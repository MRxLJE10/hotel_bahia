import { randomInt } from 'node:crypto';

// Sin 0/O ni 1/I/L para que el código se pueda dictar sin confusiones.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LENGTH = 6;

// Ej.: BAH-7K2Q9X. La unicidad la garantiza la base (UNIQUE) y el servicio reintenta.
export function generateReservationCode(
  random: (max: number) => number = randomInt,
): string {
  let code = '';
  for (let i = 0; i < LENGTH; i++) {
    code += ALPHABET[random(ALPHABET.length)];
  }
  return `BAH-${code}`;
}
