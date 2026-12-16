import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Role } from '../auth/role.enum';
import { Auth } from '../auth/roles.decorator';
import { CreateSeasonDto } from './dto/create-season.dto';
import { UpdateSeasonDto } from './dto/update-season.dto';
import { Season } from './season.entity';
import { SeasonsService } from './seasons.service';

// Temporadas: lectura y cambios solo para el Administrador.
@Controller('seasons')
@Auth(Role.Administrador)
export class SeasonsController {
  constructor(private readonly service: SeasonsService) {}

  @Get()
  findAll(): Promise<Season[]> {
    return this.service.findAll();
  }

  @Post()
  create(@Body() dto: CreateSeasonDto): Promise<Season> {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSeasonDto,
  ): Promise<Season> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.service.remove(id);
  }
}
