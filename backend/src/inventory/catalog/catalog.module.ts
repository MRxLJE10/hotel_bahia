import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AvailabilityModule } from '../../availability/availability.module';
import { RoomType } from '../entities/room-type.entity';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';

@Module({
  imports: [TypeOrmModule.forFeature([RoomType]), AvailabilityModule],
  controllers: [CatalogController],
  providers: [CatalogService],
})
export class CatalogModule {}