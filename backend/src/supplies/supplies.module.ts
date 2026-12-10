import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Room } from '../inventory/entities/room.entity';
import { Reservation } from '../reservations/entities/reservation.entity';
import { ConsumptionsController } from './consumptions.controller';
import { Consumption } from './entities/consumption.entity';
import { RoomSupply } from './entities/room-supply.entity';
import { SupplyItem } from './entities/supply-item.entity';
import { SuppliesController } from './supplies.controller';
import { SuppliesService } from './supplies.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SupplyItem,
      RoomSupply,
      Consumption,
      Reservation,
      Room,
    ]),
  ],
  controllers: [SuppliesController, ConsumptionsController],
  providers: [SuppliesService],
  // RF-06 usa los consumos para armar la cuenta.
  exports: [SuppliesService],
})
export class SuppliesModule {}
