import type { Server } from 'http';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { Role } from '../src/auth/role.enum';
import { Reservation } from '../src/reservations/entities/reservation.entity';
import { createTestUser, deleteTestUsers, TestUser } from './auth-helper';

interface ReservationBody {
  id: string;
  code: string;
  status: string;
  nights: number;
  total: number;
  cancellationFee: number;
  room: { number: string; type: string };
  guest: { id: string; email: string };
}

describe('Reservas (e2e)', () => {
  let app: INestApplication;
  let server: Server;
  let admin: TestUser;
  let reception: TestUser;
  let guest: TestUser;
  let otherGuest: TestUser;
  const tag = Date.now().toString(36).slice(-5);
  let typeId = '';
  let roomId = '';

  const auth = (user: TestUser) => ({ Authorization: `Bearer ${user.token}` });

  // Junio de 2027 cae en la temporada semilla "Mitad de año" (15 jun – 15 jul, +20 %).
  const stay = (checkIn: string, checkOut: string, guests = 2) => ({
    roomId,
    checkIn,
    checkOut,
    guests,
  });

  function book(user: TestUser, body: object) {
    return request(server).post('/reservations').set(auth(user)).send(body);
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    server = app.getHttpServer() as Server;
    [admin, reception, guest, otherGuest] = await Promise.all([
      createTestUser(app, Role.Administrador),
      createTestUser(app, Role.Recepcionista),
      createTestUser(app, Role.Huesped),
      createTestUser(app, Role.Huesped),
    ]);

    // Tipo y habitación propios para no interferir con los datos semilla.
    const type = await request(server)
      .post('/room-types')
      .set(auth(admin))
      .send({ name: `Reservas E2E ${tag}`, capacity: 2, rate: 100000 })
      .expect(201);
    typeId = (type.body as { id: string }).id;
    const room = await request(server)
      .post('/rooms')
      .set(auth(admin))
      .send({ number: `r${tag}`, roomTypeId: typeId })
      .expect(201);
    roomId = (room.body as { id: string }).id;
  }, 30000);

  afterAll(async () => {
    const data = app.get(DataSource);
    if (roomId) {
      await data.getRepository(Reservation).delete({ roomId });
      await request(server).delete(`/rooms/${roomId}`).set(auth(admin));
    }
    if (typeId) {
      await request(server).delete(`/room-types/${typeId}`).set(auth(admin));
    }
    await deleteTestUsers(app, [admin, reception, guest, otherGuest]);
    await app.close();
  });

  let reservation: ReservationBody;

  describe('crear', () => {
    it('exige sesión', async () => {
      await request(server)
        .post('/reservations')
        .send(stay('2027-06-14', '2027-06-16'))
        .expect(401);
    });

    it('crea una reserva pendiente con código y recargo de temporada', async () => {
      const res = await book(guest, stay('2027-06-14', '2027-06-16')).expect(
        201,
      );
      reservation = res.body as ReservationBody;
      expect(reservation.code).toMatch(/^BAH-[A-Z2-9]{6}$/);
      expect(reservation.status).toBe('Pendiente');
      // 14 jun sin recargo (100.000) + 15 jun con +20 % (120.000).
      expect(reservation.nights).toBe(2);
      expect(reservation.total).toBe(220000);
      expect(reservation.guest.id).toBe(guest.id);
      expect(reservation.room.number).toBe(`r${tag}`);
    });

    it('rechaza fechas que se solapan (409)', async () => {
      await book(otherGuest, stay('2027-06-15', '2027-06-17')).expect(409);
      await book(otherGuest, stay('2027-06-10', '2027-06-20')).expect(409);
    });

    it('permite entrar el mismo día en que sale otra reserva', async () => {
      await book(otherGuest, stay('2027-06-16', '2027-06-17')).expect(201);
    });

    it('valida capacidad, fechas y datos', async () => {
      await book(guest, stay('2027-08-01', '2027-08-02', 3)).expect(400);
      await book(guest, stay('2020-01-01', '2020-01-02')).expect(400);
      await book(guest, stay('2027-08-05', '2027-08-01')).expect(400);
      await book(guest, {
        ...stay('2027-08-01', '2027-08-02'),
        roomId: 'x',
      }).expect(400);
    });

    it('no reserva una habitación en mantenimiento', async () => {
      await request(server)
        .patch(`/rooms/${roomId}`)
        .set(auth(admin))
        .send({ status: 'En mantenimiento' })
        .expect(200);
      await book(guest, stay('2027-09-01', '2027-09-02')).expect(409);
      await request(server)
        .patch(`/rooms/${roomId}`)
        .set(auth(admin))
        .send({ status: 'Disponible' })
        .expect(200);
    });

    it('recepción reserva a nombre de un huésped', async () => {
      const res = await book(reception, {
        ...stay('2027-10-01', '2027-10-03'),
        guestId: otherGuest.id,
      }).expect(201);
      expect((res.body as ReservationBody).guest.id).toBe(otherGuest.id);
      await book(reception, stay('2027-10-05', '2027-10-06')).expect(400);
    });
  });

  describe('consultar', () => {
    it('el huésped solo ve sus reservas', async () => {
      const res = await request(server)
        .get('/reservations')
        .set(auth(guest))
        .expect(200);
      const list = res.body as ReservationBody[];
      expect(list.map((r) => r.id)).toEqual([reservation.id]);
    });

    it('otro huésped no puede ver la reserva (404)', async () => {
      await request(server)
        .get(`/reservations/${reservation.id}`)
        .set(auth(otherGuest))
        .expect(404);
    });

    it('se consulta por código', async () => {
      const res = await request(server)
        .get(`/reservations/code/${reservation.code.toLowerCase()}`)
        .set(auth(guest))
        .expect(200);
      expect((res.body as ReservationBody).id).toBe(reservation.id);
    });

    it('recepción ve todas y filtra por estado', async () => {
      const res = await request(server)
        .get('/reservations')
        .query({ status: 'Pendiente' })
        .set(auth(reception))
        .expect(200);
      const ids = (res.body as ReservationBody[]).map((r) => r.id);
      expect(ids).toContain(reservation.id);
    });
  });

  describe('estados', () => {
    it('un huésped no puede confirmar (403)', async () => {
      await request(server)
        .patch(`/reservations/${reservation.id}/confirm`)
        .set(auth(guest))
        .expect(403);
    });

    it('recepción confirma una reserva pendiente', async () => {
      const res = await request(server)
        .patch(`/reservations/${reservation.id}/confirm`)
        .set(auth(reception))
        .expect(200);
      expect((res.body as ReservationBody).status).toBe('Confirmada');
      await request(server)
        .patch(`/reservations/${reservation.id}/confirm`)
        .set(auth(reception))
        .expect(409);
    });

    it('el huésped cancela sin cargo con más de 48 h de anticipación', async () => {
      const res = await request(server)
        .patch(`/reservations/${reservation.id}/cancel`)
        .set(auth(guest))
        .expect(200);
      expect(res.body).toMatchObject({
        status: 'Cancelada',
        cancellationFee: 0,
      });
    });

    it('una reserva cancelada libera las fechas', async () => {
      await book(otherGuest, stay('2027-06-14', '2027-06-16')).expect(201);
    });
  });
});
