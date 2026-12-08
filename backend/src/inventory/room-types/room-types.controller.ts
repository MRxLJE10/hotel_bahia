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
import { Role } from '../../auth/role.enum';
import { Auth } from '../../auth/roles.decorator';
import { RoomType } from '../entities/room-type.entity';
import { CreateRoomTypeDto } from './dto/create-room-type.dto';
import { UpdateRoomTypeDto } from './dto/update-room-type.dto';
import { RoomTypesService } from './room-types.service';

// Lectura pública; cambios solo para el administrador (RF-08).
@Controller('room-types')
export class RoomTypesController {
  constructor(private readonly service: RoomTypesService) {}

  @Get()
  findAll(): Promise<RoomType[]> {
    return this.service.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<RoomType> {
    return this.service.findOne(id);
  }

  @Post()
  @Auth(Role.Administrador)
  create(@Body() dto: CreateRoomTypeDto): Promise<RoomType> {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Auth(Role.Administrador)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoomTypeDto,
  ): Promise<RoomType> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Auth(Role.Administrador)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.service.remove(id);
  }
}
