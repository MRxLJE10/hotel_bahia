import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ChangeRoomDto } from './change-room.dto';

async function errorsOf(body: object): Promise<string[]> {
  const errors = await validate(plainToInstance(ChangeRoomDto, body));
  return errors.map((e) => e.property).sort();
}

const ROOM = '0b1d5a52-3c6e-4f6a-9f0e-6f2b8f4a1c11';

describe('ChangeRoomDto', () => {
  it('acepta la habitación con y sin motivo', async () => {
    await expect(errorsOf({ roomId: ROOM })).resolves.toEqual([]);
    await expect(
      errorsOf({ roomId: ROOM, reason: 'Aire dañado' }),
    ).resolves.toEqual([]);
  });

  it('rechaza ids inválidos y motivos muy largos', async () => {
    await expect(
      errorsOf({ roomId: 'x', reason: 'a'.repeat(201) }),
    ).resolves.toEqual(['reason', 'roomId']);
  });
});
