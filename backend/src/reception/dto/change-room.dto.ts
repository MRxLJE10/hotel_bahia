import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class ChangeRoomDto {
  @IsUUID()
  roomId!: string;

  // Motivo del cambio (por ejemplo, "Aire acondicionado dañado").
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}
