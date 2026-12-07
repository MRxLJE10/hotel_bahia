import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Room } from '../inventory/entities/room.entity';
import { Season } from '../seasons/season.entity';
import { CLOCK } from './clock';
import { Reservation } from './entities/reservation.entity';
import { ReservationsController } from './reservations.controller';
import { ReservationsService } from './reservations.service';

@Module({
  imports: [TypeOrmModule.forFeature([Reservation, Room, Season])],
  controllers: [ReservationsController],
  providers: [
    ReservationsService,
    { provide: CLOCK, useValue: () => new Date() },
  ],
  exports: [ReservationsService],
})
export class ReservationsModule {}
