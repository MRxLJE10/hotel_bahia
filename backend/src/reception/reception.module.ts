import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Room } from '../inventory/entities/room.entity';
import { CLOCK } from '../reservations/clock';
import { Reservation } from '../reservations/entities/reservation.entity';
import { RoomChange } from './entities/room-change.entity';
import { ReceptionController } from './reception.controller';
import { ReceptionService } from './reception.service';

@Module({
  imports: [TypeOrmModule.forFeature([Reservation, Room, RoomChange])],
  controllers: [ReceptionController],
  providers: [ReceptionService, { provide: CLOCK, useValue: () => new Date() }],
  // La cuenta en PDF usa el historial de cambios de habitación.
  exports: [ReceptionService],
})
export class ReceptionModule {}
