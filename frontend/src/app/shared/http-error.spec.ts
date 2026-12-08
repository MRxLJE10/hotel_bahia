import { HttpErrorResponse } from '@angular/common/http';
import { addDays, hotelToday, messageFrom } from './http-error';

describe('messageFrom', () => {
  const error = (status: number, body: unknown) => new HttpErrorResponse({ status, error: body });

  it('usa el mensaje del backend', () => {
    expect(messageFrom(error(409, { message: 'Ya está reservada' }))).toBe('Ya está reservada');
    expect(messageFrom(error(400, { message: ['a', 'b'] }))).toBe('a. b');
  });

  it('explica cuando el backend no responde', () => {
    expect(messageFrom(error(0, null))).toContain('No se pudo conectar');
  });

  it('usa el texto por defecto si no hay mensaje', () => {
    expect(messageFrom(error(500, null), 'Falló')).toBe('Falló');
    expect(messageFrom(new Error('x'), 'Falló')).toBe('Falló');
  });
});

describe('fechas', () => {
  it('usa la fecha de Colombia', () => {
    // 2 a. m. UTC del 10 de enero = 9 p. m. del 9 de enero en Colombia.
    expect(hotelToday(new Date('2027-01-10T02:00:00Z'))).toBe('2027-01-09');
  });

  it('suma días cruzando meses', () => {
    expect(addDays('2027-01-31', 1)).toBe('2027-02-01');
  });
});
