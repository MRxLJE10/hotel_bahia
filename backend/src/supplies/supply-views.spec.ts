import { Consumption } from './entities/consumption.entity';
import { SupplyCategory } from './supply-category';
import { toConsumptionView, toStockView } from './supply-views';

const agua = {
  id: 'i1',
  name: 'Agua 600 ml',
  category: SupplyCategory.Minibar,
  unitPrice: 6000,
  minStock: 2,
};

describe('vistas de dotación', () => {
  it('marca la existencia baja', () => {
    expect(toStockView(agua, 2)).toEqual({
      item: agua,
      quantity: 2,
      low: true,
    });
    expect(toStockView(agua, 5).low).toBe(false);
  });

  it('muestra el consumo con el nombre del ítem', () => {
    const createdAt = new Date('2027-01-01T12:00:00Z');
    const base = {
      id: 'c1',
      itemId: 'i1',
      quantity: 2,
      unitPrice: 6000,
      total: 12000,
      createdAt,
    };
    expect(
      toConsumptionView({ ...base, item: agua } as unknown as Consumption),
    ).toEqual({
      id: 'c1',
      item: { id: 'i1', name: 'Agua 600 ml' },
      quantity: 2,
      unitPrice: 6000,
      total: 12000,
      createdAt,
    });
    expect(toConsumptionView(base as unknown as Consumption).item.name).toBe(
      '',
    );
  });
});
