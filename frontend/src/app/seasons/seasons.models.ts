// Temporadas altas (RF-03 usa el recargo al calcular el total de una reserva).
export interface Season {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  surchargePercent: number;
}

export interface SeasonData {
  name: string;
  startDate: string;
  endDate: string;
  surchargePercent: number;
}
