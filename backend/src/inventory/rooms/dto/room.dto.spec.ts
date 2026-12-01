import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateRoomDto } from './create-room.dto';
import { FindRoomsQueryDto } from './find-rooms-query.dto';
import { UpdateRoomDto } from './update-room.dto';

async function invalidFields<T extends object>(
  cls: new () => T,
  plain: object,
): Promise<string[]> {
  const errors = await validate(plainToInstance(cls, plain));
  return errors.map((error) => error.property).sort();
}

const typeId = '11111111-1111-4111-8111-111111111111';

describe('CreateRoomDto', () => {
  it('acepta datos válidos', async () => {
    await expect(
      invalidFields(CreateRoomDto, {
        number: '401',
        roomTypeId: typeId,
        status: 'En limpieza',
      }),
    ).resolves.toEqual([]);
  });

  it('rechaza número vacío, tipo que no es UUID y estado desconocido', async () => {
    await expect(
      invalidFields(CreateRoomDto, {
        number: '',
        roomTypeId: 'abc',
        status: 'Roto',
      }),
    ).resolves.toEqual(['number', 'roomTypeId', 'status']);
  });
});

describe('UpdateRoomDto', () => {
  it('acepta cambios parciales', async () => {
    await expect(
      invalidFields(UpdateRoomDto, { status: 'En mantenimiento' }),
    ).resolves.toEqual([]);
  });

  it('sigue validando los campos enviados', async () => {
    await expect(
      invalidFields(UpdateRoomDto, { status: 'Roto' }),
    ).resolves.toEqual(['status']);
  });
});

describe('FindRoomsQueryDto', () => {
  it('acepta una consulta sin filtros', async () => {
    await expect(invalidFields(FindRoomsQueryDto, {})).resolves.toEqual([]);
  });

  it('rechaza filtros inválidos', async () => {
    await expect(
      invalidFields(FindRoomsQueryDto, { status: 'Roto', roomTypeId: 'abc' }),
    ).resolves.toEqual(['roomTypeId', 'status']);
  });
});