// Reloj inyectable: en las pruebas se reemplaza por una fecha fija.
export const CLOCK = Symbol('CLOCK');
export type Clock = () => Date;
