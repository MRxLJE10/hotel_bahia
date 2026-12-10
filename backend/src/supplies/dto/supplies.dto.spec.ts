import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateConsumptionDto } from './create-consumption.dto';
import { CreateSupplyItemDto } from './create-supply-item.dto';
import { SetStockDto } from './set-stock.dto';
import { UpdateSupplyItemDto } from './update-supply-item.dto';

async function errorsOf<T extends object>(
  cls: new () => T,
  body: object,
): Promise<string[]> {
  const errors = await validate(plainToInstance(cls, body));
  return errors.map((e) => e.property).sort();
}

const ITEM = '0b1d5a52-3c6e-4f6a-9f0e-6f2b8f4a1c11';

describe('DTOs de dotación', () => {
  it('acepta un ítem válido y rechaza uno inválido', async () => {
    await expect(
      errorsOf(CreateSupplyItemDto, {
        name: 'Jugo',
        category: 'Minibar',
        unitPrice: 5000,
        minStock: 2,
      }),
    ).resolves.toEqual([]);
    await expect(
      errorsOf(CreateSupplyItemDto, {
        name: '',
        category: 'Comida',
        unitPrice: -1,
        minStock: 1.5,
      }),
    ).resolves.toEqual(['category', 'minStock', 'name', 'unitPrice']);
  });

  it('permite editar solo algunos campos', async () => {
    await expect(
      errorsOf(UpdateSupplyItemDto, { unitPrice: 7000 }),
    ).resolves.toEqual([]);
  });

  it('valida la reposición', async () => {
    await expect(errorsOf(SetStockDto, { quantity: 0 })).resolves.toEqual([]);
    await expect(errorsOf(SetStockDto, { quantity: -1 })).resolves.toEqual([
      'quantity',
    ]);
    await expect(errorsOf(SetStockDto, { quantity: 1000 })).resolves.toEqual([
      'quantity',
    ]);
  });

  it('valida el consumo', async () => {
    await expect(
      errorsOf(CreateConsumptionDto, { itemId: ITEM, quantity: 2 }),
    ).resolves.toEqual([]);
    await expect(
      errorsOf(CreateConsumptionDto, { itemId: 'x', quantity: 0 }),
    ).resolves.toEqual(['itemId', 'quantity']);
  });
});
