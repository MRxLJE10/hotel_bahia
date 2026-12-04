import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RoomType } from '../entities/room-type.entity';
import {
  PG_FOREIGN_KEY_VIOLATION,
  PG_UNIQUE_VIOLATION,
  pgErrorCode,
} from '../pg-error';
import { CreateRoomTypeDto } from './dto/create-room-type.dto';
import { UpdateRoomTypeDto } from './dto/update-room-type.dto';

@Injectable()
export class RoomTypesService {
  constructor(
    @InjectRepository(RoomType)
    private readonly repository: Repository<RoomType>,
  ) {}

  findAll(): Promise<RoomType[]> {
    return this.repository.find({ order: { name: 'ASC' } });
  }

  async findOne(id: string): Promise<RoomType> {
    const roomType = await this.repository.findOneBy({ id });
    if (!roomType) {
      throw new NotFoundException(`Tipo de habitación ${id} no encontrado`);
    }
    return roomType;
  }

  async create(dto: CreateRoomTypeDto): Promise<RoomType> {
    try {
      return await this.repository.save(this.repository.create(dto));
    } catch (error) {
      throw this.translate(error);
    }
  }

  async update(id: string, dto: UpdateRoomTypeDto): Promise<RoomType> {
    const roomType = await this.findOne(id);
    const changes = Object.entries(dto).filter(
      ([, value]) => value !== undefined,
    );
    Object.assign(roomType, Object.fromEntries(changes));
    try {
      return await this.repository.save(roomType);
    } catch (error) {
      throw this.translate(error);
    }
  }

  async remove(id: string): Promise<void> {
    const roomType = await this.findOne(id);
    try {
      await this.repository.remove(roomType);
    } catch (error) {
      throw this.translate(error);
    }
  }

  private translate(error: unknown): unknown {
    const code = pgErrorCode(error);
    if (code === PG_UNIQUE_VIOLATION) {
      return new ConflictException(
        'Ya existe un tipo de habitación con ese nombre',
      );
    }
    if (code === PG_FOREIGN_KEY_VIOLATION) {
      return new ConflictException(
        'No se puede eliminar: el tipo tiene habitaciones asociadas',
      );
    }
    return error;
  }
}