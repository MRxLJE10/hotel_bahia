import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import { Role } from '../auth/role.enum';
import { Auth } from '../auth/roles.decorator';
import { ReservationView } from '../reservations/reservation-view';
import { ChangeRoomDto } from './dto/change-room.dto';
import { ReceptionService } from './reception.service';
import { RoomChangeView, RoomOptionView } from './reception-views';

// RF-06: check-in, check-out y cambio de habitación. Solo para el personal.
@Controller('reservations')
@Auth(Role.Recepcionista, Role.Administrador)
export class ReceptionController {
  constructor(private readonly service: ReceptionService) {}

  @Patch(':id/check-in')
  checkIn(@Param('id', ParseUUIDPipe) id: string): Promise<ReservationView> {
    return this.service.checkIn(id);
  }

  @Patch(':id/check-out')
  checkOut(@Param('id', ParseUUIDPipe) id: string): Promise<ReservationView> {
    return this.service.checkOut(id);
  }

  @Get(':id/room-options')
  roomOptions(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RoomOptionView[]> {
    return this.service.roomOptions(id);
  }

  @Patch(':id/change-room')
  changeRoom(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeRoomDto,
  ): Promise<ReservationView> {
    return this.service.changeRoom(id, dto);
  }

  @Get(':id/room-changes')
  roomChanges(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RoomChangeView[]> {
    return this.service.roomChanges(id);
  }
}
