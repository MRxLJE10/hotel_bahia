import type { Server } from 'http';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { Role } from '../src/auth/role.enum';
import { Reservation } from '../src/reservations/entities/reservation.entity';
import { ReservationStatus } from '../src/reservations/reservation-status';
import { SupplyItem } from '../src/supplies/entities/supply-item.entity';
import { createTestUser, deleteTestUsers, TestUser } from './auth-helper';

interface StockBody {
  item: { id: string; name: string; category: string; minStock: number };
  quantity: number;
  low: boolean;
}

describe('Dotación y consumos (e2e)', () => {
  let app: INestApplication;
  let server: Server;
  let admin: TestUser;
  let reception: TestUser;
  let guest: TestUser;
  const tag = Date.now().toString(36).slice(-5);
  let typeId = '';
  let roomId = '';
  let itemId = '';
  let aguaId = '';
  let toallasId = '';
  let reservationId = '';

  const auth = (user: TestUser) => ({ Authorization: `Bearer ${user.token}` });

  async function book(checkIn: string, checkOut: string): Promise<string> {
    const res = await request(server)
      .post('/reservations')
      .set(auth(guest))
      .send({ roomId, checkIn, checkOut, guests: 1 })
      .expect(201);
    return (res.body as { id: string }).id;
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

    // Tipo y habitación propios para no tocar las existencias semilla.
    const type = await request(server)
      .post('/room-types')
      .set(auth(admin))
      .send({ name: `Dotación E2E ${tag}`, capacity: 2, rate: 100000 })
      .expect(201);
    typeId = (type.body as { id: string }).id;
    const room = await request(server)
      .post('/rooms')
      .set(auth(admin))
      .send({ number: `d${tag}`, roomTypeId: typeId })
      .expect(201);
    roomId = (room.body as { id: string }).id;

    const items = app.get(DataSource).getRepository(SupplyItem);
    aguaId = (await items.findOneByOrFail({ name: 'Agua 600 ml' })).id;
    toallasId = (await items.findOneByOrFail({ name: 'Toallas' })).id;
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
    if (itemId) {
      await data.getRepository(SupplyItem).delete(itemId);
    }
    await deleteTestUsers(app, [admin, reception, guest]);
    await app.close();
  });

  describe('ítems de dotación', () => {
    it('el personal ve los ítems semilla', async () => {
      const res = await request(server)
        .get('/supplies')
        .set(auth(reception))
        .expect(200);
      const names = (res.body as { name: string }[]).map((i) => i.name);
      expect(names).toEqual(
        expect.arrayContaining(['Toallas', 'Kit de aseo', 'Agua 600 ml']),
      );
    });

    it('exige sesión y rol de personal', async () => {
      await request(server).get('/supplies').expect(401);
      await request(server).get('/supplies').set(auth(guest)).expect(403);
    });

    it('solo el administrador crea y edita ítems', async () => {
      const body = {
        name: `Jugo E2E ${tag}`,
        category: 'Minibar',
        unitPrice: 5000,
        minStock: 1,
      };
      await request(server)
        .post('/supplies')
        .set(auth(reception))
        .send(body)
        .expect(403);
      const created = await request(server)
        .post('/supplies')
        .set(auth(admin))
        .send(body)
        .expect(201);
      itemId = (created.body as { id: string }).id;
      await request(server)
        .post('/supplies')
        .set(auth(admin))
        .send(body)
        .expect(409);
      const updated = await request(server)
        .patch(`/supplies/${itemId}`)
        .set(auth(admin))
        .send({ unitPrice: 5500 })
        .expect(200);
      expect((updated.body as { unitPrice: number }).unitPrice).toBe(5500);
    });

    it('valida los datos del ítem', async () => {
      await request(server)
        .post('/supplies')
        .set(auth(admin))
        .send({ name: 'X', category: 'Comida', unitPrice: -1, minStock: 0 })
        .expect(400);
    });
  });

  describe('existencias por habitación', () => {
    it('una habitación nueva arranca sin existencias y con alertas', async () => {
      const res = await request(server)
        .get(`/supplies/rooms/${roomId}`)
        .set(auth(reception))
        .expect(200);
      const stock = res.body as StockBody[];
      expect(stock.length).toBeGreaterThanOrEqual(6);
      expect(stock.every((s) => s.quantity === 0 && s.low)).toBe(true);

      const alerts = await request(server)
        .get('/supplies/alerts')
        .set(auth(reception))
        .expect(200);
      const forRoom = (alerts.body as { room: { id: string } }[]).filter(
        (a) => a.room.id === roomId,
      );
      expect(forRoom.length).toBe(stock.length);
    });

    it('recepción repone el minibar y las toallas', async () => {
      const res = await request(server)
        .put(`/supplies/rooms/${roomId}/${aguaId}`)
        .set(auth(reception))
        .send({ quantity: 3 })
        .expect(200);
      expect(res.body).toMatchObject({ quantity: 3, low: false });
      await request(server)
        .put(`/supplies/rooms/${roomId}/${toallasId}`)
        .set(auth(reception))
        .send({ quantity: 4 })
        .expect(200);

      const stock = await request(server)
        .get(`/supplies/rooms/${roomId}`)
        .set(auth(reception))
        .expect(200);
      const agua = (stock.body as StockBody[]).find(
        (s) => s.item.id === aguaId,
      );
      expect(agua?.quantity).toBe(3);
    });

    it('responde 404 y 400 con datos inválidos', async () => {
      const missing = '00000000-0000-4000-8000-000000000000';
      await request(server)
        .get(`/supplies/rooms/${missing}`)
        .set(auth(reception))
        .expect(404);
      await request(server)
        .put(`/supplies/rooms/${roomId}/${missing}`)
        .set(auth(reception))
        .send({ quantity: 1 })
        .expect(404);
      await request(server)
        .put(`/supplies/rooms/${roomId}/${aguaId}`)
        .set(auth(reception))
        .send({ quantity: -2 })
        .expect(400);
    });
  });

  describe('consumos del minibar', () => {
    beforeAll(async () => {
      reservationId = await book('2027-02-10', '2027-02-12');
      // El check-in (RF-06) deja la reserva En curso; aquí se simula.
      await app
        .get(DataSource)
        .getRepository(Reservation)
        .update(reservationId, { status: ReservationStatus.EnCurso });
    });

    const consume = (user: TestUser, itemIdToUse: string, quantity: number) =>
      request(server)
        .post(`/reservations/${reservationId}/consumptions`)
        .set(auth(user))
        .send({ itemId: itemIdToUse, quantity });

    it('descuenta de la habitación y carga a la cuenta', async () => {
      const res = await consume(reception, aguaId, 2).expect(201);
      expect(res.body).toMatchObject({
        consumption: {
          item: { id: aguaId, name: 'Agua 600 ml' },
          quantity: 2,
          unitPrice: 6000,
          total: 12000,
        },
        remaining: 1,
        lowStock: true,
      });
    });

    it('no permite consumir más de lo que hay', async () => {
      await consume(reception, aguaId, 2).expect(409);
    });

    it('solo carga productos del minibar', async () => {
      await consume(reception, toallasId, 1).expect(400);
    });

    it('el huésped no registra consumos', async () => {
      await consume(guest, aguaId, 1).expect(403);
    });

    it('suma lo consumido en la cuenta', async () => {
      await consume(admin, aguaId, 1).expect(201);
      const res = await request(server)
        .get(`/reservations/${reservationId}/consumptions`)
        .set(auth(reception))
        .expect(200);
      expect(res.body).toMatchObject({ reservationId, total: 18000 });
      expect((res.body as { items: unknown[] }).items).toHaveLength(2);
    });

    it('rechaza consumos de reservas que no están En curso', async () => {
      const pending = await book('2027-03-01', '2027-03-02');
      await request(server)
        .post(`/reservations/${pending}/consumptions`)
        .set(auth(reception))
        .send({ itemId: aguaId, quantity: 1 })
        .expect(409);
    });

    it('responde 404 si la reserva no existe', async () => {
      const missing = '00000000-0000-4000-8000-000000000000';
      await request(server)
        .get(`/reservations/${missing}/consumptions`)
        .set(auth(reception))
        .expect(404);
    });
  });
});
