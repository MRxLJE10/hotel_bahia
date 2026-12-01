import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CatalogQueryDto } from './catalog-query.dto';

async function invalidFields(plain: object): Promise<string[]> {
  const errors = await validate(plainToInstance(CatalogQueryDto, plain));
  return errors.map((error) => error.property).sort();
}

describe('CatalogQueryDto', () => {
  it('acepta una consulta sin filtros', async () => {
    await expect(invalidFields({})).resolves.toEqual([]);
  });

  it('convierte a número los valores de la URL', async () => {
    await expect(
      invalidFields({
        guests: '2',
        type: 'Doble',
        minPrice: '100000',
        maxPrice: '300000',
        checkIn: '2026-12-10',
        checkOut: '2026-12-12',
      }),
    ).resolves.toEqual([]);
  });

  it('rechaza huéspedes y precio inválidos', async () => {
    await expect(
      invalidFields({ guests: '0', minPrice: '-1' }),
    ).resolves.toEqual(['guests', 'minPrice']);
  });

  it('rechaza huéspedes que no son un número', async () => {
    await expect(invalidFields({ guests: 'abc' })).resolves.toEqual(['guests']);
  });

  it('rechaza fechas que no son fechas', async () => {
    await expect(invalidFields({ checkIn: 'ayer' })).resolves.toEqual([
      'checkIn',
    ]);
  });
});