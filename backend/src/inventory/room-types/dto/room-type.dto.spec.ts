import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateRoomTypeDto } from './create-room-type.dto';
import { UpdateRoomTypeDto } from './update-room-type.dto';

async function invalidFields<T extends object>(
  cls: new () => T,
  plain: object,
): Promise<string[]> {
  const errors = await validate(plainToInstance(cls, plain));
  return errors.map((error) => error.property).sort();
}

describe('CreateRoomTypeDto', () => {
  it('acepta datos válidos', async () => {
    await expect(
      invalidFields(CreateRoomTypeDto, {
        name: 'Familiar',
        capacity: 5,
        rate: 450000,
        amenities: ['Wi-Fi'],
        imageUrls: ['https://example.com/foto.jpg'],
      }),
    ).resolves.toEqual([]);
  });

  it('rechaza nombre vacío, capacidad 0 y tarifa negativa', async () => {
    await expect(
      invalidFields(CreateRoomTypeDto, { name: '', capacity: 0, rate: -5 }),
    ).resolves.toEqual(['capacity', 'name', 'rate']);
  });

  it('rechaza tarifas con más de dos decimales', async () => {
    await expect(
      invalidFields(CreateRoomTypeDto, {
        name: 'X',
        capacity: 1,
        rate: 100.123,
      }),
    ).resolves.toEqual(['rate']);
  });

  it('rechaza imágenes que no son URL', async () => {
    await expect(
      invalidFields(CreateRoomTypeDto, {
        name: 'X',
        capacity: 1,
        rate: 100,
        imageUrls: ['esto no es una url'],
      }),
    ).resolves.toEqual(['imageUrls']);
  });
});

describe('UpdateRoomTypeDto', () => {
  it('acepta cambios parciales', async () => {
    await expect(
      invalidFields(UpdateRoomTypeDto, { rate: 500000 }),
    ).resolves.toEqual([]);
  });

  it('sigue validando los campos enviados', async () => {
    await expect(
      invalidFields(UpdateRoomTypeDto, { capacity: 0 }),
    ).resolves.toEqual(['capacity']);
  });
});