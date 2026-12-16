import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { AvailabilityModule } from './availability/availability.module';
import { DatabaseModule } from './database/database.module';
import { RoomTypesModule } from './inventory/room-types/room-types.module';
import { HealthModule } from './health/health.module';
import { VersionModule } from './version/version.module';
import { MetricsModule } from './metrics/metrics.module';
import { RoomsModule } from './inventory/rooms/rooms.module';
import { CatalogModule } from './inventory/catalog/catalog.module';
import { ReservationsModule } from './reservations/reservations.module';
import { SuppliesModule } from './supplies/supplies.module';
import { ReceptionModule } from './reception/reception.module';
import { AccountModule } from './account/account.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { SeasonsModule } from './seasons/seasons.module';
@Module({
  imports: [
    AuthModule,
    CatalogModule,
    RoomsModule,
    DatabaseModule,
    RoomTypesModule,
    HealthModule,
    VersionModule,
    MetricsModule,
    ReservationsModule,
    AvailabilityModule,
    SuppliesModule,
    ReceptionModule,
    AccountModule,
    DashboardModule,
    SeasonsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
