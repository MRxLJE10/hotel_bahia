import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Room } from '../inventory/entities/room.entity';
import { PG_UNIQUE_VIOLATION, pgErrorCode } from '../inventory/pg-error';
import { Reservation } from '../reservations/entities/reservation.entity';
import { CreateConsumptionDto } from './dto/create-consumption.dto';
import { CreateSupplyItemDto } from './dto/create-supply-item.dto';
import { UpdateSupplyItemDto } from './dto/update-supply-item.dto';
import { Consumption } from './entities/consumption.entity';
import { RoomSupply } from './entities/room-supply.entity';
import { SupplyItem } from './entities/supply-item.entity';
import { assertConsumable, chargeFor, isLowStock } from './supply-rules';
import {
  ConsumptionResult,
  ConsumptionsSummary,
  RoomStockView,
  StockAlertView,
  toConsumptionView,
  toStockView,
} from './supply-views';

@Injectable()
export class SuppliesService {
  constructor(
    @InjectRepository(SupplyItem)
    private readonly items: Repository<SupplyItem>,
    @InjectRepository(RoomSupply)
    private readonly stocks: Repository<RoomSupply>,
    @InjectRepository(Consumption)
    private readonly consumptions: Repository<Consumption>,
    @InjectRepository(Reservation)
    private readonly reservations: Repository<Reservation>,
    @InjectRepository(Room)
    private readonly rooms: Repository<Room>,
  ) {}

  // ----- Ítems de dotación -----

  listItems(): Promise<SupplyItem[]> {
    return this.items.find({ order: { category: 'ASC', name: 'ASC' } });
  }

  async createItem(dto: CreateSupplyItemDto): Promise<SupplyItem> {
    return this.saveItem(this.items.create({ ...dto, name: dto.name.trim() }));
  }

  async updateItem(id: string, dto: UpdateSupplyItemDto): Promise<SupplyItem> {
    const item = await this.findItem(id);
    Object.assign(item, dto);
    if (dto.name !== undefined) {
      item.name = dto.name.trim();
    }
    return this.saveItem(item);
  }

  // ----- Existencias por habitación -----

  // Todos los ítems con su existencia en la habitación (0 si nunca se repuso).
  async roomStock(roomId: string): Promise<RoomStockView[]> {
    await this.findRoom(roomId);
    const [items, stocks] = await Promise.all([
      this.listItems(),
      this.stocks.find({ where: { roomId } }),
    ]);
    const byItem = new Map(stocks.map((s) => [s.itemId, s.quantity]));
    return items.map((item) => toStockView(item, byItem.get(item.id) ?? 0));
  }

  // Reposición: deja el ítem en la cantidad indicada.
  async setStock(
    roomId: string,
    itemId: string,
    quantity: number,
  ): Promise<RoomStockView> {
    await this.findRoom(roomId);
    const item = await this.findItem(itemId);
    await this.stocks.upsert({ roomId, itemId, quantity }, [
      'roomId',
      'itemId',
    ]);
    return toStockView(item, quantity);
  }

  // Habitaciones con algún ítem en el mínimo o por debajo, ordenadas por número.
  async alerts(): Promise<StockAlertView[]> {
    const [rooms, items, stocks] = await Promise.all([
      this.rooms.find({ order: { number: 'ASC' } }),
      this.listItems(),
      this.stocks.find(),
    ]);
    const quantityOf = new Map(
      stocks.map((s) => [`${s.roomId}:${s.itemId}`, s.quantity]),
    );
    const alerts: StockAlertView[] = [];
    for (const room of rooms) {
      for (const item of items) {
        const quantity = quantityOf.get(`${room.id}:${item.id}`) ?? 0;
        if (isLowStock(quantity, item.minStock)) {
          alerts.push({
            room: { id: room.id, number: room.number },
            item: { id: item.id, name: item.name, category: item.category },
            quantity,
            minStock: item.minStock,
          });
        }
      }
    }
    return alerts;
  }

  // ----- Consumos del minibar -----

  async consumptionsOf(reservationId: string): Promise<ConsumptionsSummary> {
    await this.findReservation(reservationId);
    const list = await this.consumptions.find({
      where: { reservationId },
      relations: { item: true },
      order: { createdAt: 'ASC' },
    });
    const items = list.map(toConsumptionView);
    const total = items.reduce((sum, c) => sum + c.total, 0);
    return { reservationId, items, total: chargeFor(total, 1) };
  }

  // Descuenta el producto del minibar de la habitación y lo carga a la cuenta.
  // Todo ocurre en una transacción: si no hay existencias, no se carga nada.
  async addConsumption(
    reservationId: string,
    dto: CreateConsumptionDto,
  ): Promise<ConsumptionResult> {
    return this.consumptions.manager.transaction(async (manager) => {
      const reservation = await manager
        .withRepository(this.reservations)
        .findOne({ where: { id: reservationId } });
      if (!reservation) {
        throw new NotFoundException(`Reserva ${reservationId} no encontrada`);
      }
      const item = await manager
        .withRepository(this.items)
        .findOne({ where: { id: dto.itemId } });
      if (!item) {
        throw new NotFoundException(`Ítem ${dto.itemId} no encontrado`);
      }
      assertConsumable(reservation.status, item.category);

      // Descuento atómico: solo resta si alcanza, así nunca queda negativo
      // aunque dos personas registren consumos a la vez.
      const result = await manager
        .createQueryBuilder()
        .update(RoomSupply)
        .set({ quantity: () => 'quantity - :qty' })
        .where('room_id = :roomId AND item_id = :itemId AND quantity >= :qty', {
          roomId: reservation.roomId,
          itemId: item.id,
          qty: dto.quantity,
        })
        .returning(['quantity'])
        .execute();
      if (!result.affected) {
        throw new ConflictException(
          `No hay existencias suficientes de ${item.name} en la habitación`,
        );
      }
      const remaining = (result.raw as { quantity: number }[])[0].quantity;

      const consumptions = manager.withRepository(this.consumptions);
      const saved = await consumptions.save(
        consumptions.create({
          reservationId,
          roomId: reservation.roomId,
          itemId: item.id,
          quantity: dto.quantity,
          unitPrice: item.unitPrice,
          total: chargeFor(item.unitPrice, dto.quantity),
        }),
      );
      saved.item = item;
      return {
        consumption: toConsumptionView(saved),
        remaining,
        lowStock: isLowStock(remaining, item.minStock),
      };
    });
  }

  // ----- Comunes -----

  private async saveItem(item: SupplyItem): Promise<SupplyItem> {
    try {
      return await this.items.save(item);
    } catch (error) {
      if (pgErrorCode(error) === PG_UNIQUE_VIOLATION) {
        throw new ConflictException(`Ya existe un ítem llamado ${item.name}`);
      }
      throw error;
    }
  }

  private async findItem(id: string): Promise<SupplyItem> {
    const item = await this.items.findOne({ where: { id } });
    if (!item) {
      throw new NotFoundException(`Ítem ${id} no encontrado`);
    }
    return item;
  }

  private async findRoom(id: string): Promise<Room> {
    const room = await this.rooms.findOne({ where: { id } });
    if (!room) {
      throw new NotFoundException(`Habitación ${id} no encontrada`);
    }
    return room;
  }

  private async findReservation(id: string): Promise<Reservation> {
    const reservation = await this.reservations.findOne({ where: { id } });
    if (!reservation) {
      throw new NotFoundException(`Reserva ${id} no encontrada`);
    }
    return reservation;
  }
}
