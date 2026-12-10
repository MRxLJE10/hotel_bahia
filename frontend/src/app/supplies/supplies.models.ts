export const SUPPLY_CATEGORIES = ['Lencería', 'Aseo', 'Minibar'] as const;

export type SupplyCategory = (typeof SUPPLY_CATEGORIES)[number];

export interface SupplyItem {
  id: string;
  name: string;
  category: SupplyCategory;
  unitPrice: number;
  minStock: number;
}

export type SupplyItemData = Omit<SupplyItem, 'id'>;

// Existencia de un ítem en una habitación; `low` = en el mínimo o por debajo.
export interface RoomStock {
  item: SupplyItem;
  quantity: number;
  low: boolean;
}

export interface StockAlert {
  room: { id: string; number: string };
  item: { id: string; name: string; category: SupplyCategory };
  quantity: number;
  minStock: number;
}

export interface Consumption {
  id: string;
  item: { id: string; name: string };
  quantity: number;
  unitPrice: number;
  total: number;
  createdAt: string;
}

export interface ConsumptionsSummary {
  reservationId: string;
  items: Consumption[];
  total: number;
}

export interface ConsumptionResult {
  consumption: Consumption;
  remaining: number;
  lowStock: boolean;
}
