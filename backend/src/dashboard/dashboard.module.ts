import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Room } from '../inventory/entities/room.entity';
import { CLOCK } from '../reservations/clock';
import { Reservation } from '../reservations/entities/reservation.entity';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [TypeOrmModule.forFeature([Room, Reservation])],
  controllers: [DashboardController],
  providers: [DashboardService, { provide: CLOCK, useValue: () => new Date() }],
})
export class DashboardModule {}
