import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class AvailabilityQueryDto {
  @IsDateString({ strict: true })
  checkIn!: string;

  @IsDateString({ strict: true })
  checkOut!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  guests?: number;

  // Nombre del tipo de habitación, sin distinguir mayúsculas.
  @IsOptional()
  @IsString()
  type?: string;
}
