// RF-07: respuestas de /dashboard. Solo las usa el Administrador.
export interface DailyOccupancy {
  date: string;
  occupiedRooms: number;
  roomsInService: number;
  // null cuando no hay habitaciones en servicio.
  occupancyPercent: number | null;
}

export interface OccupancyPanel {
  month: string;
  days: DailyOccupancy[];
}

export interface MonthlyRevenue {
  month: string;
  amount: number;
}

export interface RevenuePanel {
  year: number;
  months: MonthlyRevenue[];
}

export const RESERVATION_STATUS_ORDER = [
  'Pendiente',
  'Confirmada',
  'En curso',
  'Finalizada',
  'Cancelada',
] as const;

export interface StatusCount {
  status: string;
  count: number;
}
