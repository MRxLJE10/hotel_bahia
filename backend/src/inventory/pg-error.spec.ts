import {
  PG_FOREIGN_KEY_VIOLATION,
  PG_UNIQUE_VIOLATION,
  pgErrorCode,
} from './pg-error';

describe('pgErrorCode', () => {
  it('lee el código del driver', () => {
    expect(pgErrorCode({ driverError: { code: PG_UNIQUE_VIOLATION } })).toBe(
      PG_UNIQUE_VIOLATION,
    );
  });

  it('lee el código cuando viene directo', () => {
    expect(pgErrorCode({ code: PG_FOREIGN_KEY_VIOLATION })).toBe(
      PG_FOREIGN_KEY_VIOLATION,
    );
  });

  it('devuelve undefined si el error no es un objeto', () => {
    expect(pgErrorCode('fallo')).toBeUndefined();
    expect(pgErrorCode(null)).toBeUndefined();
  });
});