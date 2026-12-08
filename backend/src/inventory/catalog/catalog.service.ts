import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AvailabilityService } from '../../availability/availability.service';
import { isBookable } from '../entities/room-status.enum';
import { RoomType } from '../entities/room-type.entity';
import { CatalogItem } from './catalog-item';
import { CatalogQueryDto } from './dto/catalog-query.dto';

@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(RoomType)
    private readonly repository: Repository<RoomType>,
    private readonly availability: AvailabilityService,
  ) {}

  async search(query: CatalogQueryDto): Promise<CatalogItem[]> {
    this.assertValid(query);
    // El hotel tiene pocos tipos, así que se filtra en memoria.
    const roomTypes = await this.repository.find({
      relations: { rooms: true },
      order: { rate: 'ASC' },
    });
    // Con fechas, no cuentan las habitaciones ya reservadas en ese rango (RF-02).
    const reserved =
      query.checkIn !== undefined && query.checkOut !== undefined
        ? await this.availability.reservedRoomIds(query.checkIn, query.checkOut)
        : new Set<string>();
    return roomTypes
      .filter((roomType) => this.matches(roomType, query))
      .map((roomType) => this.toItem(roomType, reserved))
      .filter((item) => item.availableRooms > 0);
  }

  private assertValid(query: CatalogQueryDto): void {
    const { minPrice, maxPrice, checkIn, checkOut } = query;
    if (
      minPrice !== undefined &&
      maxPrice !== undefined &&
      minPrice > maxPrice
    ) {
      throw new BadRequestException('minPrice no puede ser mayor que maxPrice');
    }
    if ((checkIn === undefined) !== (checkOut === undefined)) {
      throw new BadRequestException('Indica checkIn y checkOut juntos');
    }
    if (
      checkIn !== undefined &&
      checkOut !== undefined &&
      new Date(checkIn) >= new Date(checkOut)
    ) {
      throw new BadRequestException('checkOut debe ser posterior a checkIn');
    }
  }

  private matches(roomType: RoomType, query: CatalogQueryDto): boolean {
    return (
      (query.guests === undefined || roomType.capacity >= query.guests) &&
      (query.type === undefined ||
        roomType.name.toLowerCase() === query.type.toLowerCase()) &&
      (query.minPrice === undefined || roomType.rate >= query.minPrice) &&
      (query.maxPrice === undefined || roomType.rate <= query.maxPrice)
    );
  }

  private toItem(roomType: RoomType, reserved: Set<string>): CatalogItem {
    return {
      id: roomType.id,
      name: roomType.name,
      capacity: roomType.capacity,
      rate: roomType.rate,
      amenities: roomType.amenities,
      imageUrls: roomType.imageUrls,
      availableRooms: roomType.rooms.filter(
        (room) => isBookable(room.status) && !reserved.has(room.id),
      ).length,
    };
  }
}