import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HealthModule } from './health/health.module';
import { VersionModule } from './version/version.module';

@Module({
  imports: [HealthModule, VersionModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}