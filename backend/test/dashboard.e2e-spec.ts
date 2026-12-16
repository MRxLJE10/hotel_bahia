import type { Server } from 'http';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { Role } from '../src/auth/role.enum';
import { Reservation } from '../src/reservations/entities/reservation.entity';
import { Room } from '../src/inventory/entities/room.entity';
import { RoomType } from '../src/inventory/entities/room-type.entity';
import { createTestUser, deleteTestUsers, TestUser } from './auth-helper';

// Mes y año lejanos: ninguna otra prueba reserva ahí, así que medimos el cambio.
const MONTH = '2095-03';
const YEAR = 2095;
const RATE = 100000;

interface OccupancyBody {
  month: string;
  days: { date: string; occupiedRooms: number }[];
}
interface RevenueBody {
  year: number;
  months: { month: string; amount: number }[];
}
type StatusBody = { status: string; count: number }[];

describe('Panel administrativo RF-07 (e2e)', () => {
  let app: INestApplication;
  let server: Server;
  let admin: TestUser;
  let reception: TestUser;
  let guest: TestUser;
  const tag = Date.now().toString(36).slice(-5);
  let typeId = '';
  let roomId = '';
  let reservationId = '';
  let baselineOccupancy: OccupancyBody;
  let baselineRevenue: RevenueBody;
  let baselineStatus: StatusBody;

  const auth = (user: TestUser) => ({ Authorization: `Bearer ${user.token}` });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    server = app.getHttpServer() as Server;
    [admin, reception, guest] = await Promise.all([
      createTestUser(app, Role.Administrador),
      createTestUser(app, Role.Recepcionista),
      createTestUser(app, Role.Huesped),
    ]);

    // Medidas de partida, antes de crear la reserva.
    baselineOccupancy = (
      await request(server)
        .get(`/dashboard/occupancy?month=${MONTH}`)
        .set(auth(admin))
        .expect(200)
    ).body as OccupancyBody;
    baselineRevenue = (
      await request(server)
        .get(`/dashboard/revenue?year=${YEAR}`)
        .set(auth(admin))
        .expect(200)
    ).body as RevenueBody;
    baselineStatus = (
      await request(server)
        .get('/dashboard/reservations-by-status')
        .set(auth(admin))
        .expect(200)
    ).body as StatusBody;

    // Tipo y habitación propios, para no depender de la semilla.
    const type = await request(server)
      .post('/room-types')
      .set(auth(admin))
      .send({ name: `Panel E2E ${tag}`, capacity: 2, rate: RATE })
      .expect(201);
    typeId = (type.body as { id: string }).id;
    const room = await request(server)
      .post('/rooms')
      .set(auth(admin))
      .send({ number: `p${tag}`, roomTypeId: typeId })
      .expect(201);
    roomId = (room.body as { id: string }).id;

    // Dos noches (10 y 11 de marzo de 2095), confirmadas por recepción.
    const booked = await request(server)
      .post('/reservations')
      .set(auth(guest))
      .send({
        roomId,
        checkIn: `${MONTH}-10`,
        checkOut: `${MONTH}-12`,
        guests: 1,
      })
      .expect(201);
    reservationId = (booked.body as { id: string }).id;
    await request(server)
      .patch(`/reservations/${reservationId}/confirm`)
      .set(auth(reception))
      .expect(200);
  });

  afterAll(async () => {
    if (app) {
      const data = app.get(DataSource);
      await data.getRepository(Reservation).delete({ id: reservationId });
      await data.getRepository(Room).delete({ id: roomId });
      await data.getRepository(RoomType).delete({ id: typeId });
      await deleteTestUsers(app, [admin, reception, guest]);
      await app.close();
    }
  });

  it('solo el Administrador ve el panel', async () => {
    await request(server).get('/dashboard/occupancy').expect(401);
    await request(server)
      .get('/dashboard/occupancy')
      .set(auth(guest))
      .expect(403);
    await request(server)
      .get('/dashboard/revenue')
      .set(auth(reception))
      .expect(403);
    await request(server)
      .get('/dashboard/reservations-by-status')
      .set(auth(reception))
      .expect(403);
  });

  it('rechaza un mes con formato incorrecto', async () => {
    await request(server)
      .get('/dashboard/occupancy?month=2095-13')
      .set(auth(admin))
      .expect(400);
  });

  it('suma la reserva confirmada en cada noche de su estadía', async () => {
    const res = await request(server)
      .get(`/dashboard/occupancy?month=${MONTH}`)
      .set(auth(admin))
      .expect(200);
    const after = res.body as OccupancyBody;
    const delta = (date: string) =>
      after.days.find((d) => d.date === date)!.occupiedRooms -
      baselineOccupancy.days.find((d) => d.date === date)!.occupiedRooms;
    expect(delta(`${MONTH}-10`)).toBe(1);
    expect(delta(`${MONTH}-11`)).toBe(1);
    // La noche de salida no se cobra ni se ocupa.
    expect(delta(`${MONTH}-12`)).toBe(0);
  });

  it('suma el total de la estadía en su mes de check-in', async () => {
    const res = await request(server)
      .get(`/dashboard/revenue?year=${YEAR}`)
      .set(auth(admin))
      .expect(200);
    const after = res.body as RevenueBody;
    const amount = (body: RevenueBody) =>
      body.months.find((m) => m.month === `${YEAR}-03`)!.amount;
    // Dos noches a la tarifa de la habitación, sin temporada alta en esas fechas.
    expect(amount(after) - amount(baselineRevenue)).toBe(2 * RATE);
  });

  it('cuenta la reserva en su estado', async () => {
    const res = await request(server)
      .get('/dashboard/reservations-by-status')
      .set(auth(admin))
      .expect(200);
    const after = res.body as StatusBody;
    const count = (body: StatusBody, status: string) =>
      body.find((s) => s.status === status)!.count;
    expect(after).toHaveLength(5);
    expect(
      count(after, 'Confirmada') - count(baselineStatus, 'Confirmada'),
    ).toBe(1);
  });
});
