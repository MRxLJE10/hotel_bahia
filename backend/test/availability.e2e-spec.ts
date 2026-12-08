import type { Server } from 'http';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { Role } from '../src/auth/role.enum';
import type { OccupancyCalendar } from '../src/availability/calendar';
import type { FreeRoomsView } from '../src/availability/free-room';
import type { CatalogItem } from '../src/inventory/catalog/catalog-item';
import { Reservation } from '../src/reservations/entities/reservation.entity';
import { createTestUser, deleteTestUsers, TestUser } from './auth-helper';

describe('Disponibilidad (e2e)', () => {
  let app: INestApplication;
  let server: Server;
  let admin: TestUser;
  let reception: TestUser;
  let guest: TestUser;
  const tag = Date.now().toString(36).slice(-5);
  const typeName = `Disponibilidad E2E ${tag}`;
  let typeId = '';
  // A: reservada del 10 al 12 de agosto · B: libre (su reserva se cancela) · C: en mantenimiento.
  const roomIds: Record<'A' | 'B' | 'C', string> = { A: '', B: '', C: '' };
  let reservationCode = '';

  const auth = (user: TestUser) => ({ Authorization: `Bearer ${user.token}` });

  async function createRoom(suffix: string, status?: string): Promise<string> {
    const res = await request(server)
      .post('/rooms')
      .set(auth(admin))
      .send({ number: `d${tag}${suffix}`, roomTypeId: typeId, status })
      .expect(201);
    return (res.body as { id: string }).id;
  }

  async function book(roomId: string, checkIn: string, checkOut: string) {
    const res = await request(server)
      .post('/reservations')
      .set(auth(guest))
      .send({ roomId, checkIn, checkOut, guests: 2 })
      .expect(201);
    return res.body as { id: string; code: string };
  }

  function freeRooms(query: object) {
    return request(server)
      .get('/availability')
      .query({ type: typeName, ...query });
  }

  const freeNumbers = async (checkIn: string, checkOut: string) => {
    const res = await freeRooms({ checkIn, checkOut }).expect(200);
    return (res.body as FreeRoomsView).rooms.map((room) => room.number);
  };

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

    const type = await request(server)
      .post('/room-types')
      .set(auth(admin))
      .send({ name: typeName, capacity: 2, rate: 100000 })
      .expect(201);
    typeId = (type.body as { id: string }).id;
    roomIds.A = await createRoom('a');
    roomIds.B = await createRoom('b');
    roomIds.C = await createRoom('c', 'En mantenimiento');

    reservationCode = (await book(roomIds.A, '2027-08-10', '2027-08-12')).code;
    const cancelled = await book(roomIds.B, '2027-08-10', '2027-08-11');
    await request(server)
      .patch(`/reservations/${cancelled.id}/cancel`)
      .set(auth(guest))
      .expect(200);
  }, 30000);

  afterAll(async () => {
    const ids = Object.values(roomIds).filter(Boolean);
    if (ids.length > 0) {
      await app
        .get(DataSource)
        .getRepository(Reservation)
        .delete({ roomId: In(ids) });
    }
    for (const id of ids) {
      await request(server).delete(`/rooms/${id}`).set(auth(admin));
    }
    if (typeId) {
      await request(server).delete(`/room-types/${typeId}`).set(auth(admin));
    }
    await deleteTestUsers(app, [admin, reception, guest]);
    await app.close();
  });

  describe('GET /availability', () => {
    it('es pública y omite reservadas y en mantenimiento', async () => {
      const res = await freeRooms({
        checkIn: '2027-08-10',
        checkOut: '2027-08-12',
      }).expect(200);
      const body = res.body as FreeRoomsView;
      expect(body.nights).toBe(2);
      expect(body.rooms).toEqual([
        {
          id: roomIds.B,
          number: `d${tag}b`,
          status: 'Disponible',
          roomType: { id: typeId, name: typeName, capacity: 2, rate: 100000 },
        },
      ]);
    });

    it('la habitación vuelve a estar libre desde el día de salida', async () => {
      await expect(freeNumbers('2027-08-12', '2027-08-14')).resolves.toEqual([
        `d${tag}a`,
        `d${tag}b`,
      ]);
      await expect(freeNumbers('2027-08-11', '2027-08-13')).resolves.toEqual([
        `d${tag}b`,
      ]);
    });

    it('filtra por número de huéspedes', async () => {
      const res = await freeRooms({
        checkIn: '2027-08-20',
        checkOut: '2027-08-21',
        guests: 3,
      }).expect(200);
      expect((res.body as FreeRoomsView).rooms).toEqual([]);
    });

    it('valida las fechas (400)', async () => {
      await request(server).get('/availability').expect(400);
      await freeRooms({ checkIn: '2020-01-01', checkOut: '2020-01-02' }).expect(
        400,
      );
      await freeRooms({ checkIn: '2027-08-12', checkOut: '2027-08-10' }).expect(
        400,
      );
    });
  });

  describe('GET /catalog con fechas', () => {
    const available = async (query: object) => {
      const res = await request(server)
        .get('/catalog')
        .query({ type: typeName, ...query })
        .expect(200);
      return (res.body as CatalogItem[]).map((item) => item.availableRooms);
    };

    it('descuenta las habitaciones reservadas en esas fechas', async () => {
      await expect(available({})).resolves.toEqual([2]);
      await expect(
        available({ checkIn: '2027-08-10', checkOut: '2027-08-12' }),
      ).resolves.toEqual([1]);
      await expect(
        available({ checkIn: '2027-08-12', checkOut: '2027-08-13' }),
      ).resolves.toEqual([2]);
    });
  });

  describe('GET /availability/calendar', () => {
    const calendar = (user?: TestUser, month = '2027-08') => {
      const req = request(server)
        .get('/availability/calendar')
        .query({ month });
      return user ? req.set(auth(user)) : req;
    };

    it('exige sesión de personal', async () => {
      await calendar().expect(401);
      await calendar(guest).expect(403);
    });

    it('valida el mes (400)', async () => {
      await calendar(reception, '2027-13').expect(400);
    });

    it('muestra la ocupación noche a noche de cada habitación', async () => {
      const res = await calendar(reception).expect(200);
      const body = res.body as OccupancyCalendar;
      expect(body.month).toBe('2027-08');
      expect(body.dates).toHaveLength(31);
      expect(body.dates[9]).toBe('2027-08-10');

      const byNumber = (suffix: string) =>
        body.rooms.find((room) => room.number === `d${tag}${suffix}`)!;
      const a = byNumber('a');
      expect(a.type).toBe(typeName);
      expect(a.nights.slice(8, 13).map((n) => n?.code ?? null)).toEqual([
        null,
        reservationCode,
        reservationCode,
        null,
        null,
      ]);
      expect(a.nights[9]).toMatchObject({
        status: 'Pendiente',
        guest: 'E2E Huesped',
      });
      // La reserva cancelada de B no aparece.
      expect(byNumber('b').nights.every((n) => n === null)).toBe(true);
      expect(byNumber('c').status).toBe('En mantenimiento');
    });

    it('el administrador también puede verlo', async () => {
      await calendar(admin).expect(200);
    });
  });
});
