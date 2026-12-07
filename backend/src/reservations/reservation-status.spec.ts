import { ConflictException } from '@nestjs/common';
import {
  assertTransition,
  canTransition,
  ReservationStatus as S,
} from './reservation-status';

describe('transiciones de estado', () => {
  it.each([
    [S.Pendiente, S.Confirmada],
    [S.Pendiente, S.Cancelada],
    [S.Confirmada, S.EnCurso],
    [S.Confirmada, S.Cancelada],
    [S.EnCurso, S.Finalizada],
  ])('permite %s → %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
    expect(() => assertTransition(from, to)).not.toThrow();
  });

  it.each([
    [S.Pendiente, S.EnCurso],
    [S.Pendiente, S.Finalizada],
    [S.EnCurso, S.Cancelada],
    [S.Finalizada, S.Cancelada],
    [S.Cancelada, S.Confirmada],
  ])('prohíbe %s → %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
    expect(() => assertTransition(from, to)).toThrow(ConflictException);
  });
});
