import 'dotenv/config';
import { join } from 'path';
import { DataSource } from 'typeorm';
import { User } from '../auth/entities/user.entity';
import { Reservation } from '../reservations/entities/reservation.entity';
import { Season } from '../seasons/season.entity';
import { Room } from '../inventory/entities/room.entity';
import { RoomType } from '../inventory/entities/room-type.entity';
import { RoomChange } from '../reception/entities/room-change.entity';
import { Consumption } from '../supplies/entities/consumption.entity';
import { RoomSupply } from '../supplies/entities/room-supply.entity';
import { SupplyItem } from '../supplies/entities/supply-item.entity';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  entities: [
    RoomType,
    Room,
    User,
    Season,
    Reservation,
    SupplyItem,
    RoomSupply,
    Consumption,
    RoomChange,
  ],
  migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
  synchronize: false,
});
