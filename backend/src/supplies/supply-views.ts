import { SupplyCategory } from './supply-category';
import { Consumption } from './entities/consumption.entity';
import { isLowStock } from './supply-rules';

export interface SupplyItemRef {
  id: string;
  name: string;
  category: SupplyCategory;
  unitPrice: number;
  minStock: number;
}

// Existencias de un ítem en una habitación.
export interface RoomStockView {
  item: SupplyItemRef;
  quantity: number;
  low: boolean;
}

// Una habitación con un ítem en el mínimo o por debajo.
export interface StockAlertView {
  room: { id: string; number: string };
  item: { id: string; name: string; category: SupplyCategory };
  quantity: number;
  minStock: number;
}

export interface ConsumptionView {
  id: string;
  item: { id: string; name: string };
  quantity: number;
  unitPrice: number;
  total: number;
  createdAt: Date;
}

// Lo que el huésped lleva consumido del minibar.
export interface ConsumptionsSummary {
  reservationId: string;
  items: ConsumptionView[];
  total: number;
}

// Respuesta al registrar un consumo: lo cargado y cómo quedó la habitación.
export interface ConsumptionResult {
  consumption: ConsumptionView;
  remaining: number;
  lowStock: boolean;
}

export function toStockView(
  item: SupplyItemRef,
  quantity: number,
): RoomStockView {
  return {
    item: {
      id: item.id,
      name: item.name,
      category: item.category,
      unitPrice: item.unitPrice,
      minStock: item.minStock,
    },
    quantity,
    low: isLowStock(quantity, item.minStock),
  };
}

export function toConsumptionView(c: Consumption): ConsumptionView {
  return {
    id: c.id,
    item: { id: c.itemId, name: c.item?.name ?? '' },
    quantity: c.quantity,
    unitPrice: c.unitPrice,
    total: c.total,
    createdAt: c.createdAt,
  };
}
