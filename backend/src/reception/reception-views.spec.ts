import { Room } from '../inventory/entities/room.entity';
import { RoomChange } from './entities/room-change.entity';
import { toRoomChangeView, toRoomOption } from './reception-views';

describe('vistas de recepción', () => {
  it('resume la habitación disponible', () => {
    const room = {
      id: 'r2',
      number: '202',
      roomType: { name: 'Doble', capacity: 2, rate: 220000 },
    } as Room;
    expect(toRoomOption(room)).toEqual({
      id: 'r2',
      number: '202',
      type: 'Doble',
      capacity: 2,
      rate: 220000,
    });
  });

  it('muestra el cambio con los números de habitación', () => {
    const changedAt = new Date('2027-02-10T20:00:00Z');
    const base = {
      id: 'c1',
      fromRoomId: 'r1',
      toRoomId: 'r2',
      reason: 'Aire dañado',
      changedAt,
    };
    expect(
      toRoomChangeView({
        ...base,
        fromRoom: { number: '101' },
        toRoom: { number: '202' },
      } as unknown as RoomChange),
    ).toEqual({
      id: 'c1',
      from: { id: 'r1', number: '101' },
      to: { id: 'r2', number: '202' },
      reason: 'Aire dañado',
      changedAt,
    });
    const bare = toRoomChangeView(base as unknown as RoomChange);
    expect([bare.from.number, bare.to.number]).toEqual(['', '']);
  });
});
