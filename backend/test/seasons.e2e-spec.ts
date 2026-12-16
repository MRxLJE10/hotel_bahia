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
import { Season } from '../src/seasons/season.entity';
import { createTestUser, deleteTestUsers, TestUser } from './auth-helper';

// Años lejanos: ninguna otra prueba usa estas fechas.
const START = '2097-07-01';
const END = '2097-07-03';
const RATE = 100000;

describe('Temporadas altas (e2e)', () => {
  let app: INestApplication;
  let server: Server;
  let admin: TestUser;
  let guest: TestUser;
  const tag = Date.now().toString(36).slice(-5);
  let seasonId = '';
  let typeId = '';
  let roomId = '';
  let reservationId = '';

  const auth = (user: TestUser) => ({ Authorization: `Bearer ${user.token}` });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    server = app.getHttpServer() as Server;
    [admin, guest] = await Promise.all([
      createTestUser(app, Role.Administrador),
      createTestUser(app, Role.Huesped),
    ]);
  });

  afterAll(async () => {
    if (app) {
      const data = app.get(DataSource);
      await data.getRepository(Reservation).delete({ id: reservationId });
      await data.getRepository(Room).delete({ id: roomId });
      await data.getRepository(RoomType).delete({ id: typeId });
      await data.getRepository(Season).delete({ id: seasonId });
      await deleteTestUsers(app, [admin, guest]);
      await app.close();
    }
  });

  it('solo el Administrador gestiona temporadas', async () => {
    await request(server).get('/seasons').expect(401);
    await request(server).get('/seasons').set(auth(guest)).expect(403);
    await request(server)
      .post('/seasons')
      .set(auth(guest))
      .send({ name: 'X', startDate: START, endDate: END, surchargePercent: 10 })
      .expect(403);
  });

  it('valida fechas y porcentaje', async () => {
    await request(server)
      .post('/seasons')
      .set(auth(admin))
      .send({
        name: 'Mal',
        startDate: END,
        endDate: START,
        surchargePercent: 10,
      })
      .expect(400);
    await request(server)
      .post('/seasons')
      .set(auth(admin))
      .send({
        name: 'Mal',
        startDate: START,
        endDate: END,
        surchargePercent: 150,
      })
      .expect(400);
  });

  it('crea una temporada y rechaza una que se solapa', async () => {
    const created = await request(server)
      .post('/seasons')
      .set(auth(admin))
      .send({
        name: `Julio E2E ${tag}`,
        startDate: START,
        endDate: END,
        surchargePercent: 50,
      })
      .expect(201);
    seasonId = (created.body as { id: string }).id;

    await request(server)
      .post('/seasons')
      .set(auth(admin))
      .send({
        name: 'Solapada',
        startDate: '2097-07-03',
        endDate: '2097-07-10',
        surchargePercent: 20,
      })
      .expect(409);
  });

  it('el recargo nuevo se aplica a las reservas que se crean después', async () => {
    const type = await request(server)
      .post('/room-types')
      .set(auth(admin))
      .send({ name: `Temporada E2E ${tag}`, capacity: 2, rate: RATE })
      .expect(201);
    typeId = (type.body as { id: string }).id;
    const room = await request(server)
      .post('/rooms')
      .set(auth(admin))
      .send({ number: `s${tag}`, roomTypeId: typeId })
      .expect(201);
    roomId = (room.body as { id: string }).id;

    // Dos noches, ambas dentro de la temporada del 50 %.
    const booked = await request(server)
      .post('/reservations')
      .set(auth(guest))
      .send({ roomId, checkIn: START, checkOut: '2097-07-03', guests: 1 })
      .expect(201);
    reservationId = (booked.body as { id: string }).id;
    expect((booked.body as { total: number }).total).toBe(2 * RATE * 1.5);
  });

  it('actualiza el porcentaje y rechaza fechas inválidas al editar', async () => {
    await request(server)
      .patch(`/seasons/${seasonId}`)
      .set(auth(admin))
      .send({ surchargePercent: 30 })
      .expect(200);
    await request(server)
      .patch(`/seasons/${seasonId}`)
      .set(auth(admin))
      .send({ endDate: '2097-06-30' })
      .expect(400);
  });
});
