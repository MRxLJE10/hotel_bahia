import { RoomStatus, isBookable } from './room-status.enum';

describe('isBookable', () => {
  it('no permite reservar una habitación en mantenimiento', () => {
    expect(isBookable(RoomStatus.EnMantenimiento)).toBe(false);
  });

  it('permite reservar en cualquier otro estado', () => {
    expect(isBookable(RoomStatus.Disponible)).toBe(true);
    expect(isBookable(RoomStatus.Ocupada)).toBe(true);
    expect(isBookable(RoomStatus.EnLimpieza)).toBe(true);
  });
});