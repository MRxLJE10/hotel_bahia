import { Controller, Get, Query } from '@nestjs/common';
import { Role } from '../auth/role.enum';
import { Auth } from '../auth/roles.decorator';
import { DashboardService } from './dashboard.service';
import { OccupancyQueryDto, RevenueQueryDto } from './dto/dashboard-query.dto';

// RF-07: el panel es solo para el Administrador.
@Controller('dashboard')
@Auth(Role.Administrador)
export class DashboardController {
  constructor(private readonly service: DashboardService) {}

  @Get('occupancy')
  occupancy(@Query() query: OccupancyQueryDto) {
    return this.service.occupancy(query.month);
  }

  @Get('revenue')
  revenue(@Query() query: RevenueQueryDto) {
    return this.service.revenue(query.year);
  }

  @Get('reservations-by-status')
  byStatus() {
    return this.service.byStatus();
  }
}
