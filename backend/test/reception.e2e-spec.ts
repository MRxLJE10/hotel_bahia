import type { Server } from 'http';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { Role } from '../src/auth/role.enum';
import { Reservation } from '../src/reservations/entities/reservation.entity';
import { addDays, hotelToday } from '../src/reservations/stay';
import { createTestUser, deleteTestUsers, TestUser } from './auth-helper';

interface ReservationBody {
  id: string;
  status: string;
  checkedInAt: string | null;
  checkedOutAt: string | null;
  total: number;
  room: { id: string; number: string };
}

describe('Recepción (e2e)', () => {
  let app: INestApplication;
  let server: Server;
  let admin: TestUser;
  let reception: TestUser;
  let guest: TestUser;
  const tag = Date.now().toString(36).slice(-5);
  const typeIds: string[] = [];
  const room: Record<'a' | 'b' | 'c' | 'small' | 'repair', string> = {
    a: '',
    b: '',
    c: '',
    small: '',
    repair: '',
  };
  const today = hotelToday(new Date());

  const auth = (user: TestUser) => ({ Authorization: `Bearer ${user.token}` });
  const patch = (path: string, user: TestUser = reception) =>
    request(server).patch(path).set(auth(user));
  const roomStatus = async (id: string) =>
    (await request(server).get(`/rooms/${id}`).set(auth(reception)).expect(200))
      .body as { status: string };

  async function book(
    roomId: string,
    checkIn: string,
    nights = 2,
    confirm = true,
  ): Promise<string> {
    const res = await request(server)
      .post('/reservations')
      .set(auth(guest))
      .send({ roomId, checkIn, checkOut: addDays(checkIn, nights), guests: 2 })
      .expect(201);
    const id = (res.body as { id: string }).id;
    if (confirm) {
      await patch(`/reservations/${id}/confirm`).expect(200);
    }
    return id;
  }

  async function createType(capacity: number): Promise<string> {
    const res = await request(server)
      .post('/room-types')
      .set(auth(admin))
      .send({
        name: `Recepción E2E ${tag} ${capacity}`,
        capacity,
        rate: 100000,
      })
      .expect(201);
    const id = (res.body as { id: string }).id;
    typeIds.push(id);
    return id;
  }

  async function createRoom(
    key: keyof typeof room,
    typeId: string,
    status = 'Disponible',
  ) {
    const res = await request(server)
      .post('/rooms')
      .set(auth(admin))
      .send({ number: `${key.slice(0, 2)}${tag}`, roomTypeId: typeId, status })
      .expect(201);
    room[key] = (res.body as { id: string }).id;
  }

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
    // Habitaciones propias para no tocar los datos semilla.
    const double = await createType(2);
    const single = await createType(1);
    await createRoom('a', double);
    await createRoom('b', double);
    await createRoom('c', double);
    await createRoom('small', single);
    await createRoom('repair', double, 'En mantenimiento');
  }, 30000);

  afterAll(async () => {
    const data = app.get(DataSource);
    const ids = Object.values(room).filter(Boolean);
    await data.getRepository(Reservation).delete({ roomId: In(ids) });
    for (const id of ids) {
      await request(server).delete(`/rooms/${id}`).set(auth(admin));
    }
    for (const id of typeIds) {
      await request(server).delete(`/room-types/${id}`).set(auth(admin));
    }
    await deleteTestUsers(app, [admin, reception, guest]);
    await app.close();
  });

  let stayId = '';

  describe('check-in', () => {
    it('exige rol de personal', async () => {
      stayId = await book(room.a, today);
      await patch(`/reservations/${stayId}/check-in`, guest).expect(403);
    });

    it('aloja al huésped: reserva En curso y habitación Ocupada', async () => {
      const res = await patch(`/reservations/${stayId}/check-in`).expect(200);
      const body = res.body as ReservationBody;
      expect(body.status).toBe('En curso');
      expect(body.checkedInAt).not.toBeNull();
      expect((await roomStatus(room.a)).status).toBe('Ocupada');
    });

    it('no repite el check-in', async () => {
      await patch(`/reservations/${stayId}/check-in`).expect(409);
    });

    it('rechaza reservas pendientes y llegadas futuras', async () => {
      const pending = await book(room.c, today, 1, false);
      await patch(`/reservations/${pending}/check-in`).expect(409);
      await patch(`/reservations/${pending}/cancel`).expect(200);
      const future = await book(room.c, addDays(today, 5));
      const res = await patch(`/reservations/${future}/check-in`).expect(409);
      expect((res.body as { message: string }).message).toContain('desde el');
    });

    it('responde 404 si la reserva no existe', async () => {
      await patch(
        '/reservations/00000000-0000-4000-8000-000000000000/check-in',
      ).expect(404);
    });
  });

  describe('cambio de habitación', () => {
    it('ofrece solo habitaciones libres, con capacidad y sin mantenimiento', async () => {
      const res = await request(server)
        .get(`/reservations/${stayId}/room-options`)
        .set(auth(reception))
        .expect(200);
      const ids = (res.body as { id: string }[]).map((r) => r.id);
      expect(ids).toContain(room.b);
      expect(ids).not.toContain(room.a);
      expect(ids).not.toContain(room.small);
      expect(ids).not.toContain(room.repair);
    });

    it('valida la habitación destino', async () => {
      const path = `/reservations/${stayId}/change-room`;
      await patch(path).send({ roomId: room.a }).expect(400);
      await patch(path).send({ roomId: room.small }).expect(400);
      await patch(path).send({ roomId: room.repair }).expect(409);
      await patch(path).send({ roomId: 'x' }).expect(400);
    });

    it('rechaza una habitación ya reservada en esas fechas', async () => {
      const other = await book(room.c, today, 1);
      await patch(`/reservations/${stayId}/change-room`)
        .send({ roomId: room.c })
        .expect(409);
      await patch(`/reservations/${other}/cancel`).expect(200);
    });

    it('mueve al huésped alojado y actualiza ambas habitaciones', async () => {
      // El total depende de la temporada de las fechas reservadas (hoy), así
      // que se compara contra el de antes del cambio: debe quedar igual.
      const before = await request(server)
        .get(`/reservations/${stayId}`)
        .set(auth(reception))
        .expect(200);
      const res = await patch(`/reservations/${stayId}/change-room`)
        .send({ roomId: room.b, reason: 'Aire acondicionado dañado' })
        .expect(200);
      const body = res.body as ReservationBody;
      expect(body.room.id).toBe(room.b);
      expect(body.total).toBe((before.body as ReservationBody).total);
      expect((await roomStatus(room.a)).status).toBe('En limpieza');
      expect((await roomStatus(room.b)).status).toBe('Ocupada');

      const history = await request(server)
        .get(`/reservations/${stayId}/room-changes`)
        .set(auth(reception))
        .expect(200);
      expect(history.body).toEqual([
        expect.objectContaining({
          from: expect.objectContaining({ id: room.a }) as unknown,
          to: expect.objectContaining({ id: room.b }) as unknown,
          reason: 'Aire acondicionado dañado',
        }),
      ]);
    });
  });

  describe('check-out', () => {
    it('finaliza la reserva y deja la habitación En limpieza', async () => {
      const res = await patch(`/reservations/${stayId}/check-out`).expect(200);
      const body = res.body as ReservationBody;
      expect(body.status).toBe('Finalizada');
      expect(body.checkedOutAt).not.toBeNull();
      expect((await roomStatus(room.b)).status).toBe('En limpieza');
    });

    it('no repite el check-out ni cambia de habitación una reserva finalizada', async () => {
      await patch(`/reservations/${stayId}/check-out`).expect(409);
      await request(server)
        .get(`/reservations/${stayId}/room-options`)
        .set(auth(reception))
        .expect(409);
    });
  });
});
