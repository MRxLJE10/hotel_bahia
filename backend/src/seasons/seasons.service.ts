import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { PG_EXCLUSION_VIOLATION, pgErrorCode } from '../inventory/pg-error';
import { Season } from './season.entity';
import { seasonError, seasonsOverlap } from './season-rules';
import { CreateSeasonDto } from './dto/create-season.dto';
import { UpdateSeasonDto } from './dto/update-season.dto';

// Temporadas altas (funcionalidad extra de P5): RF-03 las usa para el recargo.
@Injectable()
export class SeasonsService {
  constructor(
    @InjectRepository(Season)
    private readonly repository: Repository<Season>,
  ) {}

  findAll(): Promise<Season[]> {
    return this.repository.find({ order: { startDate: 'ASC' } });
  }

  async findOne(id: string): Promise<Season> {
    const season = await this.repository.findOneBy({ id });
    if (!season) {
      throw new NotFoundException(`Temporada ${id} no encontrada`);
    }
    return season;
  }

  async create(dto: CreateSeasonDto): Promise<Season> {
    this.assertValid(dto.startDate, dto.endDate, dto.surchargePercent);
    await this.assertNoOverlap(dto.startDate, dto.endDate);
    return this.save(this.repository.create(dto));
  }

  async update(id: string, dto: UpdateSeasonDto): Promise<Season> {
    const season = await this.findOne(id);
    const startDate = dto.startDate ?? season.startDate;
    const endDate = dto.endDate ?? season.endDate;
    const surchargePercent = dto.surchargePercent ?? season.surchargePercent;
    this.assertValid(startDate, endDate, surchargePercent);
    await this.assertNoOverlap(startDate, endDate, id);
    Object.assign(season, dto);
    return this.save(season);
  }

  async remove(id: string): Promise<void> {
    const season = await this.findOne(id);
    await this.repository.remove(season);
  }

  private assertValid(start: string, end: string, percent: number): void {
    const error = seasonError(start, end, percent);
    if (error) {
      throw new BadRequestException(error);
    }
  }

  // Revisión en la aplicación para dar un mensaje claro; la base de datos
  // impide el solape de todos modos (ver la migración AddSeasonsNoOverlap).
  private async assertNoOverlap(
    startDate: string,
    endDate: string,
    exceptId?: string,
  ): Promise<void> {
    const others = await this.repository.find({
      where: exceptId ? { id: Not(exceptId) } : {},
    });
    const clash = others.find((other) =>
      seasonsOverlap(other, { startDate, endDate }),
    );
    if (clash) {
      throw new ConflictException(
        `La temporada se solapa con «${clash.name}» (${clash.startDate} a ${clash.endDate})`,
      );
    }
  }

  private async save(season: Season): Promise<Season> {
    try {
      return await this.repository.save(season);
    } catch (error) {
      if (pgErrorCode(error) === PG_EXCLUSION_VIOLATION) {
        throw new ConflictException(
          'La temporada se solapa con otra existente',
        );
      }
      throw error;
    }
  }
}
