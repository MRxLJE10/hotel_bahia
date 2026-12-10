import type { Server } from 'http';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { Role } from '../src/auth/role.enum';
import { Reservation } from '../src/reservations/entities/reservation.entity';
import { addDays, hotelToday } from '../src/reservations/stay';
import { SupplyItem } from '../src/supplies/entities/supply-item.entity';
import { createTestUser, deleteTestUsers, TestUser } from './auth-helper';

interface AccountBody {
  lodgingTotal: number;
  consumptionsTotal: number;
  total: number;
  consumptions: { concept: string; total: number }[];
  reservation: { code: string; status: string };
}

// Lee la respuesta binaria del PDF como Buffer.
function binary(
  res: request.Response,
  done: (err: Error | null, body: Buffer) => void,
) {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => done(null, Buffer.concat(chunks)));
}

describe('Cuenta de la reserva (e2e)', () => {
  let app: INestApplication;
  let server: Server;
  let admin: TestUser;
  let reception: TestUser;
  let guest: TestUser;
  const tag = Date.now().toString(36).slice(-5);
  let typeId = '';
  let roomId = '';
  let reservationId = '';
  let code = '';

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

    const type = await request(server)
      .post('/room-types')
      .set(auth(admin))
      .send({ name: `Cuenta E2E ${tag}`, capacity: 2, rate: 100000 })
      .expect(201);
    typeId = (type.body as { id: string }).id;
    const room = await request(server)
      .post('/rooms')
      .set(auth(admin))
      .send({ number: `c${tag}`, roomTypeId: typeId })
      .expect(201);
    roomId = (room.body as { id: string }).id;

    // Reserva de hoy, confirmada y con el huésped alojado.
    const today = hotelToday(new Date());
    const booked = await request(server)
      .post('/reservations')
      .set(auth(guest))
      .send({ roomId, checkIn: today, checkOut: addDays(today, 2), guests: 2 })
      .expect(201);
    reservationId = (booked.body as { id: string }).id;
    code = (booked.body as { code: string }).code;
    await request(server)
      .patch(`/reservations/${reservationId}/confirm`)
      .set(auth(reception))
      .expect(200);
    await request(server)
      .patch(`/reservations/${reservationId}/check-in`)
      .set(auth(reception))
      .expect(200);

    // Consumo del minibar: 2 aguas de 6.000.
    const agua = await app
      .get(DataSource)
      .getRepository(SupplyItem)
      .findOneByOrFail({ name: 'Agua 600 ml' });
    await request(server)
      .put(`/supplies/rooms/${roomId}/${agua.id}`)
      .set(auth(reception))
      .send({ quantity: 4 })
      .expect(200);
    await request(server)
      .post(`/reservations/${reservationId}/consumptions`)
      .set(auth(reception))
      .send({ itemId: agua.id, quantity: 2 })
      .expect(201);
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
    await deleteTestUsers(app, [admin, reception, guest]);
    await app.close();
  });

  it('suma hospedaje y consumos del minibar', async () => {
    const res = await request(server)
      .get(`/reservations/${reservationId}/account`)
      .set(auth(reception))
      .expect(200);
    const body = res.body as AccountBody;
    expect(body.reservation).toMatchObject({ code, status: 'En curso' });
    expect(body.consumptions).toEqual([
      expect.objectContaining({ concept: 'Agua 600 ml', total: 12000 }),
    ]);
    expect(body.consumptionsTotal).toBe(12000);
    expect(body.total).toBe(body.lodgingTotal + 12000);
  });

  it('descarga la cuenta en PDF', async () => {
    const res = await request(server)
      .get(`/reservations/${reservationId}/account/pdf`)
      .set(auth(reception))
      .buffer(true)
      .parse(binary)
      .expect(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toBe(
      `attachment; filename="cuenta-${code}.pdf"`,
    );
    expect((res.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('solo el personal ve la cuenta', async () => {
    await request(server)
      .get(`/reservations/${reservationId}/account`)
      .set(auth(guest))
      .expect(403);
    await request(server)
      .get(`/reservations/${reservationId}/account/pdf`)
      .expect(401);
  });

  it('responde 404 si la reserva no existe', async () => {
    await request(server)
      .get('/reservations/00000000-0000-4000-8000-000000000000/account')
      .set(auth(reception))
      .expect(404);
  });
});
