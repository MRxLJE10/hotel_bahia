import type { Server } from 'http';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource, In, Repository } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { Role } from '../src/auth/role.enum';
import { pgErrorCode } from '../src/inventory/pg-error';
import { Reservation } from '../src/reservations/entities/reservation.entity';
import {
  ACTIVE_STATUSES,
  ReservationStatus,
} from '../src/reservations/reservation-status';
import { createTestUser, deleteTestUsers, TestUser } from './auth-helper';

// RF-09: dos (o más) reservas simultáneas de la misma habitación y fechas:
// solo una se crea, las demás reciben 409 Conflict.
describe('Concurrencia de reservas (e2e)', () => {
  let app: INestApplication;
  let server: Server;
  let repo: Repository<Reservation>;
  let admin: TestUser;
  let guests: TestUser[];
  const tag = Date.now().toString(36).slice(-5);
  let typeId = '';
  const roomIds: string[] = [];

  const auth = (user: TestUser) => ({ Authorization: `Bearer ${user.token}` });

  // Lanza todas las peticiones a la vez y devuelve los códigos HTTP.
  async function bookAtOnce(
    bodies: { roomId: string; checkIn: string; checkOut: string }[],
  ): Promise<number[]> {
    const responses = await Promise.all(
      bodies.map((body, i) =>
        request(server)
          .post('/reservations')
          .set(auth(guests[i % guests.length]))
          .send({ ...body, guests: 1 }),
      ),
    );
    return responses.map((res) => res.status);
  }

  const activeIn = (roomId: string) =>
    repo.count({ where: { roomId, status: In([...ACTIVE_STATUSES]) } });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    server = app.getHttpServer() as Server;
    repo = app.get(DataSource).getRepository(Reservation);

    admin = await createTestUser(app, Role.Administrador);
    guests = await Promise.all(
      Array.from({ length: 5 }, () => createTestUser(app, Role.Huesped)),
    );

    const type = await request(server)
      .post('/room-types')
      .set(auth(admin))
      .send({ name: `Concurrencia E2E ${tag}`, capacity: 2, rate: 100000 })
      .expect(201);
    typeId = (type.body as { id: string }).id;
    for (const suffix of ['a', 'b', 'c', 'd']) {
      const room = await request(server)
        .post('/rooms')
        .set(auth(admin))
        .send({ number: `c${tag}${suffix}`, roomTypeId: typeId })
        .expect(201);
      roomIds.push((room.body as { id: string }).id);
    }
  }, 30000);

  afterAll(async () => {
    if (roomIds.length > 0) {
      await repo.delete({ roomId: In(roomIds) });
    }
    for (const id of roomIds) {
      await request(server).delete(`/rooms/${id}`).set(auth(admin));
    }
    if (typeId) {
      await request(server).delete(`/room-types/${typeId}`).set(auth(admin));
    }
    await deleteTestUsers(app, [admin, ...guests]);
    await app.close();
  });

  it('dos reservas simultáneas de la misma habitación y fechas: solo una se confirma', async () => {
    const roomId = roomIds[0];
    const body = { roomId, checkIn: '2027-09-06', checkOut: '2027-09-08' };
    const statuses = await bookAtOnce([body, body]);

    expect(statuses.sort()).toEqual([201, 409]);
    await expect(activeIn(roomId)).resolves.toBe(1);

    // La que se creó puede confirmarse; no hay una segunda que confirmar.
    const [created] = await repo.find({ where: { roomId } });
    await request(server)
      .patch(`/reservations/${created.id}/confirm`)
      .set(auth(admin))
      .expect(200);
  });

  it('con 10 peticiones simultáneas también se crea una sola', async () => {
    const roomId = roomIds[1];
    const body = { roomId, checkIn: '2027-09-13', checkOut: '2027-09-16' };
    const statuses = await bookAtOnce(Array.from({ length: 10 }, () => body));

    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(9);
    await expect(activeIn(roomId)).resolves.toBe(1);
  });

  it('rangos distintos pero cruzados: solo uno gana', async () => {
    const roomId = roomIds[2];
    // Los tres comparten la noche del 22, así que cada par se cruza y gane
    // el que gane, los otros dos deben recibir 409.
    const statuses = await bookAtOnce([
      { roomId, checkIn: '2027-09-20', checkOut: '2027-09-23' },
      { roomId, checkIn: '2027-09-22', checkOut: '2027-09-25' },
      { roomId, checkIn: '2027-09-21', checkOut: '2027-09-24' },
    ]);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    await expect(activeIn(roomId)).resolves.toBe(1);
  });

  it('el bloqueo no rechaza reservas que no se cruzan', async () => {
    const roomId = roomIds[3];
    // Mismas fechas en otras habitaciones y noches seguidas en la misma.
    const statuses = await bookAtOnce([
      { roomId, checkIn: '2027-10-01', checkOut: '2027-10-03' },
      { roomId, checkIn: '2027-10-03', checkOut: '2027-10-05' },
      { roomId, checkIn: '2027-10-05', checkOut: '2027-10-06' },
      { roomId: roomIds[0], checkIn: '2027-10-01', checkOut: '2027-10-03' },
      { roomId: roomIds[1], checkIn: '2027-10-01', checkOut: '2027-10-03' },
    ]);
    expect(statuses).toEqual([201, 201, 201, 201, 201]);
  });

  describe('restricción en la base de datos', () => {
    // Inserta sin pasar por la API, como lo haría cualquier otro código.
    const insert = (
      roomId: string,
      checkIn: string,
      checkOut: string,
      status = ReservationStatus.Confirmada,
    ) =>
      repo.insert({
        code: `T${tag}${Math.random().toString(36).slice(2, 6)}`.toUpperCase(),
        roomId,
        guestId: guests[0].id,
        checkIn,
        checkOut,
        guests: 1,
        nights: 1,
        total: 100000,
        status,
      });

    it('rechaza una reserva activa que se cruza aunque se salte el servicio', async () => {
      const roomId = roomIds[3];
      await insert(roomId, '2027-11-01', '2027-11-03');
      const error = await insert(roomId, '2027-11-02', '2027-11-04').catch(
        (e: unknown) => e,
      );
      // 23P01 = exclusion_violation
      expect(pgErrorCode(error)).toBe('23P01');
    });

    it('permite cruces con reservas canceladas o finalizadas', async () => {
      const roomId = roomIds[3];
      await insert(
        roomId,
        '2027-11-10',
        '2027-11-12',
        ReservationStatus.Cancelada,
      );
      await insert(
        roomId,
        '2027-11-10',
        '2027-11-12',
        ReservationStatus.Finalizada,
      );
      await expect(
        insert(roomId, '2027-11-10', '2027-11-12'),
      ).resolves.toBeDefined();
    });
  });
});
