import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Role } from '../auth/role.enum';
import { Auth } from '../auth/roles.decorator';
import { CreateConsumptionDto } from './dto/create-consumption.dto';
import { SuppliesService } from './supplies.service';
import { ConsumptionResult, ConsumptionsSummary } from './supply-views';

// RF-05: consumos del minibar que se cargan a la cuenta de la reserva.
@Controller('reservations/:reservationId/consumptions')
@Auth(Role.Recepcionista, Role.Administrador)
export class ConsumptionsController {
  constructor(private readonly service: SuppliesService) {}

  @Get()
  list(
    @Param('reservationId', ParseUUIDPipe) reservationId: string,
  ): Promise<ConsumptionsSummary> {
    return this.service.consumptionsOf(reservationId);
  }

  @Post()
  add(
    @Param('reservationId', ParseUUIDPipe) reservationId: string,
    @Body() dto: CreateConsumptionDto,
  ): Promise<ConsumptionResult> {
    return this.service.addConsumption(reservationId, dto);
  }
}
