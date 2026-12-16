import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

export class OccupancyQueryDto {
  // Mes en formato YYYY-MM. Si se omite, se usa el mes actual del hotel.
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'month debe ser YYYY-MM' })
  month?: string;
}

export class RevenueQueryDto {
  // Año de los ingresos. Si se omite, se usa el año actual del hotel.
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year?: number;
}
