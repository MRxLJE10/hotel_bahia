import { Controller, Get, Query } from '@nestjs/common';
import { Role } from '../auth/role.enum';
import { Auth } from '../auth/roles.decorator';
import { AvailabilityService } from './availability.service';
import { OccupancyCalendar } from './calendar';
import { AvailabilityQueryDto } from './dto/availability-query.dto';
import { CalendarQueryDto } from './dto/calendar-query.dto';
import { FreeRoomsView } from './free-room';

@Controller('availability')
export class AvailabilityController {
  constructor(private readonly service: AvailabilityService) {}

  // Pública: el huésped la usa para elegir habitación antes de reservar.
  @Get()
  freeRooms(@Query() query: AvailabilityQueryDto): Promise<FreeRoomsView> {
    return this.service.freeRooms(query);
  }

  // Solo personal: muestra quién ocupa cada habitación.
  @Get('calendar')
  @Auth(Role.Recepcionista, Role.Administrador)
  calendar(@Query() query: CalendarQueryDto): Promise<OccupancyCalendar> {
    return this.service.monthlyCalendar(query.month);
  }
}
