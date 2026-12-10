import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReceptionModule } from '../reception/reception.module';
import { CLOCK } from '../reservations/clock';
import { Reservation } from '../reservations/entities/reservation.entity';
import { SuppliesModule } from '../supplies/supplies.module';
import { AccountController } from './account.controller';
import { AccountService } from './account.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Reservation]),
    SuppliesModule,
    ReceptionModule,
  ],
  controllers: [AccountController],
  providers: [AccountService, { provide: CLOCK, useValue: () => new Date() }],
})
export class AccountModule {}
