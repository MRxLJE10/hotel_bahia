import { IsEnum, IsOptional } from 'class-validator';
import { ReservationStatus } from '../reservation-status';

export class FindReservationsQueryDto {
  @IsOptional()
  @IsEnum(ReservationStatus)
  status?: ReservationStatus;
}
