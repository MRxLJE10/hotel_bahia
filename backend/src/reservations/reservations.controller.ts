import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../auth/jwt-payload';
import { Role } from '../auth/role.enum';
import { Auth } from '../auth/roles.decorator';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { FindReservationsQueryDto } from './dto/find-reservations-query.dto';
import { ReservationView } from './reservation-view';
import { ReservationsService } from './reservations.service';

// Todas las rutas exigen sesión; el servicio decide qué reservas ve cada rol.
@Controller('reservations')
@Auth()
export class ReservationsController {
  constructor(private readonly service: ReservationsService) {}

  @Post()
  create(
    @Body() dto: CreateReservationDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ReservationView> {
    return this.service.create(dto, user);
  }

  @Get()
  findAll(
    @Query() query: FindReservationsQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ReservationView[]> {
    return this.service.findAll(query, user);
  }

  @Get('code/:code')
  findByCode(
    @Param('code') code: string,
    @CurrentUser() user: AuthUser,
  ): Promise<ReservationView> {
    return this.service.findByCode(code, user);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<ReservationView> {
    return this.service.findOne(id, user);
  }

  @Patch(':id/confirm')
  @Auth(Role.Recepcionista, Role.Administrador)
  confirm(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<ReservationView> {
    return this.service.confirm(id, user);
  }

  @Patch(':id/cancel')
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<ReservationView> {
    return this.service.cancel(id, user);
  }
}
