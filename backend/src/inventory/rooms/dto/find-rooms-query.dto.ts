import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { RoomStatus } from '../../entities/room-status.enum';

export class FindRoomsQueryDto {
  @IsOptional()
  @IsEnum(RoomStatus)
  status?: RoomStatus;

  @IsOptional()
  @IsUUID()
  roomTypeId?: string;
}