import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Room } from '../inventory/entities/room.entity';
import { CLOCK } from '../reservations/clock';
import { Reservation } from '../reservations/entities/reservation.entity';
import { AvailabilityController } from './availability.controller';
import { AvailabilityService } from './availability.service';

@Module({
  imports: [TypeOrmModule.forFeature([Room, Reservation])],
  controllers: [AvailabilityController],
  providers: [
    AvailabilityService,
    { provide: CLOCK, useValue: () => new Date() },
  ],
  exports: [AvailabilityService],
})
export class AvailabilityModule {}
