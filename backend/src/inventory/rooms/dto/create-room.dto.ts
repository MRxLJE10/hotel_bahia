import { IsEnum, IsOptional, IsString, IsUUID, Length } from 'class-validator';
import { RoomStatus } from '../../entities/room-status.enum';

export class CreateRoomDto {
  @IsString()
  @Length(1, 10)
  number!: string;

  @IsUUID()
  roomTypeId!: string;

  @IsOptional()
  @IsEnum(RoomStatus)
  status?: RoomStatus;
}