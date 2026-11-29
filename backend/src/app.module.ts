import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HealthModule } from './health/health.module';
import { VersionModule } from './version/version.module';
import { MetricsModule } from './metrics/metrics.module';
import { DatabaseModule } from './database/database.module';
@Module({
  imports: [DatabaseModule,HealthModule, VersionModule, MetricsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}