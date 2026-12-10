import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { Role } from '../auth/role.enum';
import { Auth } from '../auth/roles.decorator';
import { CreateSupplyItemDto } from './dto/create-supply-item.dto';
import { SetStockDto } from './dto/set-stock.dto';
import { UpdateSupplyItemDto } from './dto/update-supply-item.dto';
import { SupplyItem } from './entities/supply-item.entity';
import { SuppliesService } from './supplies.service';
import { RoomStockView, StockAlertView } from './supply-views';

// RF-05: el personal consulta y repone existencias; solo el administrador
// crea o edita ítems de dotación.
@Controller('supplies')
@Auth(Role.Recepcionista, Role.Administrador)
export class SuppliesController {
  constructor(private readonly service: SuppliesService) {}

  @Get()
  listItems(): Promise<SupplyItem[]> {
    return this.service.listItems();
  }

  @Post()
  @Auth(Role.Administrador)
  createItem(@Body() dto: CreateSupplyItemDto): Promise<SupplyItem> {
    return this.service.createItem(dto);
  }

  @Patch(':id')
  @Auth(Role.Administrador)
  updateItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSupplyItemDto,
  ): Promise<SupplyItem> {
    return this.service.updateItem(id, dto);
  }

  @Get('alerts')
  alerts(): Promise<StockAlertView[]> {
    return this.service.alerts();
  }

  @Get('rooms/:roomId')
  roomStock(
    @Param('roomId', ParseUUIDPipe) roomId: string,
  ): Promise<RoomStockView[]> {
    return this.service.roomStock(roomId);
  }

  @Put('rooms/:roomId/:itemId')
  setStock(
    @Param('roomId', ParseUUIDPipe) roomId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: SetStockDto,
  ): Promise<RoomStockView> {
    return this.service.setStock(roomId, itemId, dto.quantity);
  }
}
