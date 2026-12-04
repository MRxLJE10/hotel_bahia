import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { Room } from '../entities/room.entity';
import {
  PG_FOREIGN_KEY_VIOLATION,
  PG_UNIQUE_VIOLATION,
  pgErrorCode,
} from '../pg-error';
import { CreateRoomDto } from './dto/create-room.dto';
import { FindRoomsQueryDto } from './dto/find-rooms-query.dto';
import { UpdateRoomDto } from './dto/update-room.dto';

@Injectable()
export class RoomsService {
  constructor(
    @InjectRepository(Room)
    private readonly repository: Repository<Room>,
  ) {}

  findAll(query: FindRoomsQueryDto): Promise<Room[]> {
    const where: FindOptionsWhere<Room> = {};
    if (query.status) {
      where.status = query.status;
    }
    if (query.roomTypeId) {
      where.roomTypeId = query.roomTypeId;
    }
    return this.repository.find({
      where,
      relations: { roomType: true },
      order: { number: 'ASC' },
    });
  }

  async findOne(id: string): Promise<Room> {
    const room = await this.repository.findOne({
      where: { id },
      relations: { roomType: true },
    });
    if (!room) {
      throw this.notFound(id);
    }
    return room;
  }

  async create(dto: CreateRoomDto): Promise<Room> {
    let saved: Room;
    try {
      saved = await this.repository.save(this.repository.create(dto));
    } catch (error) {
      throw this.translate(error, 'save');
    }
    return this.findOne(saved.id);
  }

  async update(id: string, dto: UpdateRoomDto): Promise<Room> {
    const room = await this.findPlain(id);
    const changes = Object.entries(dto).filter(
      ([, value]) => value !== undefined,
    );
    Object.assign(room, Object.fromEntries(changes));
    try {
      await this.repository.save(room);
    } catch (error) {
      throw this.translate(error, 'save');
    }
    return this.findOne(id);
  }

  async remove(id: string): Promise<void> {
    const room = await this.findPlain(id);
    try {
      await this.repository.remove(room);
    } catch (error) {
      throw this.translate(error, 'remove');
    }
  }

  // Sin cargar el tipo: si se cambia roomTypeId, TypeORM no debe usar el tipo viejo.
  private async findPlain(id: string): Promise<Room> {
    const room = await this.repository.findOneBy({ id });
    if (!room) {
      throw this.notFound(id);
    }
    return room;
  }

  private notFound(id: string): NotFoundException {
    return new NotFoundException(`Habitación ${id} no encontrada`);
  }

  private translate(error: unknown, action: 'save' | 'remove'): unknown {
    const code = pgErrorCode(error);
    if (code === PG_UNIQUE_VIOLATION) {
      return new ConflictException('Ya existe una habitación con ese número');
    }
    if (code === PG_FOREIGN_KEY_VIOLATION) {
      return action === 'save'
        ? new BadRequestException('El tipo de habitación indicado no existe')
        : new ConflictException(
            'No se puede eliminar: la habitación tiene reservas asociadas',
          );
    }
    return error;
  }
}