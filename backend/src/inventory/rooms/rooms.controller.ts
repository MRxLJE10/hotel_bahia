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
  Query,
} from '@nestjs/common';
import { Role } from '../../auth/role.enum';
import { Auth } from '../../auth/roles.decorator';
import { Room } from '../entities/room.entity';
import { CreateRoomDto } from './dto/create-room.dto';
import { FindRoomsQueryDto } from './dto/find-rooms-query.dto';
import { UpdateRoomDto } from './dto/update-room.dto';
import { RoomsService } from './rooms.service';

// Lectura para el personal; cambios solo para el administrador (RF-08).
@Controller('rooms')
@Auth(Role.Recepcionista, Role.Administrador)
export class RoomsController {
  constructor(private readonly service: RoomsService) {}

  @Get()
  findAll(@Query() query: FindRoomsQueryDto): Promise<Room[]> {
    return this.service.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Room> {
    return this.service.findOne(id);
  }

  @Post()
  @Auth(Role.Administrador)
  create(@Body() dto: CreateRoomDto): Promise<Room> {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Auth(Role.Administrador)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoomDto,
  ): Promise<Room> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Auth(Role.Administrador)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.service.remove(id);
  }
}
