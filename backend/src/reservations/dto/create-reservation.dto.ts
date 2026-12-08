import {
  IsDateString,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class CreateReservationDto {
  @IsUUID()
  roomId!: string;

  @IsDateString({ strict: true })
  checkIn!: string;

  @IsDateString({ strict: true })
  checkOut!: string;

  @IsInt()
  @Min(1)
  @Max(20)
  guests!: number;

  // Solo para el personal: reservar a nombre de un huésped.
  // Si lo envía un huésped, se ignora y la reserva queda a su nombre.
  @IsOptional()
  @IsUUID()
  guestId?: string;
}
