import type { Server } from 'http';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { Role } from '../src/auth/role.enum';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { createTestUser, deleteTestUsers, TestUser } from './auth-helper';

interface RoomTypeBody {
  id: string;
  name: string;
  capacity: number;
  rate: number;
}

interface RoomBody {
  id: string;
  number: string;
  status: string;
  roomType: RoomTypeBody;
}

interface CatalogBody {
  id: string;
  name: string;
  rate: number;
  availableRooms: number;
}

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

describe('Inventario y catálogo (e2e)', () => {
  let app: INestApplication;
  let server: Server;
  // Agente con el token del administrador: el inventario exige rol (RF-08).
  let api: ReturnType<typeof request.agent>;
  let admin: TestUser;
  const tag = Date.now().toString(36).slice(-5);
  const typeName = `E2E ${tag}`;
  const numberA = `e${tag}a`;
  const numberB = `e${tag}b`;
  let typeId = '';
  let roomAId = '';
  let roomBId = '';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    server = app.getHttpServer() as Server;
    admin = await createTestUser(app, Role.Administrador);
    api = request.agent(server).set('Authorization', `Bearer ${admin.token}`);
  }, 30000);

  afterAll(async () => {
    for (const id of [roomAId, roomBId]) {
      if (id) {
        await api.delete(`/rooms/${id}`);
      }
    }
    if (typeId) {
      await api.delete(`/room-types/${typeId}`);
    }
    await deleteTestUsers(app, [admin]);
    await app.close();
  });

  async function searchCatalog(
    query: Record<string, string | number>,
  ): Promise<CatalogBody[]> {
    const res = await api.get('/catalog').query(query).expect(200);
    return res.body as CatalogBody[];
  }

  async function setStatus(id: string, status: string): Promise<void> {
    await api.patch(`/rooms/${id}`).send({ status }).expect(200);
  }

  describe('tipos de habitación', () => {
    it('lista los tipos del seed', async () => {
      const res = await api.get('/room-types').expect(200);
      const names = (res.body as RoomTypeBody[]).map((type) => type.name);
      expect(names).toEqual(
        expect.arrayContaining(['Sencilla', 'Doble', 'Suite']),
      );
    });

    it('crea un tipo', async () => {
      const res = await api
        .post('/room-types')
        .send({ name: typeName, capacity: 9, rate: 999999 })
        .expect(201);
      const body = res.body as RoomTypeBody;
      expect(body.name).toBe(typeName);
      typeId = body.id;
    });

    it('responde 409 si el nombre ya existe', async () => {
      await api
        .post('/room-types')
        .send({ name: typeName, capacity: 2, rate: 1000 })
        .expect(409);
    });

    it('responde 400 con datos inválidos', async () => {
      await api
        .post('/room-types')
        .send({ name: 'X', capacity: 0, rate: -5 })
        .expect(400);
    });

    it('responde 400 si llega un campo no permitido', async () => {
      await api
        .post('/room-types')
        .send({ name: 'Y', capacity: 2, rate: 1000, foo: 1 })
        .expect(400);
    });

    it('actualiza solo los campos enviados', async () => {
      const res = await api
        .patch(`/room-types/${typeId}`)
        .send({ rate: 1000000 })
        .expect(200);
      const body = res.body as RoomTypeBody;
      expect(body.rate).toBe(1000000);
      expect(body.name).toBe(typeName);
      expect(body.capacity).toBe(9);
    });

    it('responde 400 si el id no es un UUID', async () => {
      await api.get('/room-types/abc').expect(400);
    });

    it('responde 404 si el tipo no existe', async () => {
      await api.get(`/room-types/${UNKNOWN_ID}`).expect(404);
    });
  });

  describe('habitaciones', () => {
    it('crea una habitación disponible con su tipo', async () => {
      const res = await api
        .post('/rooms')
        .send({ number: numberA, roomTypeId: typeId })
        .expect(201);
      const body = res.body as RoomBody;
      expect(body.status).toBe('Disponible');
      expect(body.roomType.name).toBe(typeName);
      roomAId = body.id;
    });

    it('responde 409 si el número ya existe', async () => {
      await api
        .post('/rooms')
        .send({ number: numberA, roomTypeId: typeId })
        .expect(409);
    });

    it('responde 400 si el tipo no existe', async () => {
      await api
        .post('/rooms')
        .send({ number: `e${tag}x`, roomTypeId: UNKNOWN_ID })
        .expect(400);
    });

    it('crea una habitación en mantenimiento', async () => {
      const res = await api
        .post('/rooms')
        .send({
          number: numberB,
          roomTypeId: typeId,
          status: 'En mantenimiento',
        })
        .expect(201);
      const body = res.body as RoomBody;
      expect(body.status).toBe('En mantenimiento');
      roomBId = body.id;
    });

    it('filtra por tipo', async () => {
      const res = await api
        .get('/rooms')
        .query({ roomTypeId: typeId })
        .expect(200);
      const numbers = (res.body as RoomBody[]).map((room) => room.number);
      expect(numbers).toEqual([numberA, numberB]);
    });

    it('filtra por estado', async () => {
      const res = await api
        .get('/rooms')
        .query({ status: 'En mantenimiento', roomTypeId: typeId })
        .expect(200);
      const numbers = (res.body as RoomBody[]).map((room) => room.number);
      expect(numbers).toEqual([numberB]);
    });

    it('responde 400 con un estado desconocido', async () => {
      await api.get('/rooms').query({ status: 'Roto' }).expect(400);
      await api.patch(`/rooms/${roomAId}`).send({ status: 'Roto' }).expect(400);
    });
  });

  describe('catálogo', () => {
    it('cuenta solo las habitaciones reservables', async () => {
      const items = await searchCatalog({ type: typeName });
      expect(items).toHaveLength(1);
      expect(items[0].availableRooms).toBe(1);
      expect(items[0].rate).toBe(1000000);
    });

    it('vuelve a contar una habitación que sale de mantenimiento', async () => {
      await setStatus(roomBId, 'Disponible');
      const items = await searchCatalog({ type: typeName });
      expect(items[0].availableRooms).toBe(2);
    });

    it('filtra por huéspedes', async () => {
      await expect(
        searchCatalog({ type: typeName, guests: 10 }),
      ).resolves.toHaveLength(0);
      await expect(
        searchCatalog({ type: typeName, guests: 9 }),
      ).resolves.toHaveLength(1);
    });

    it('filtra por precio', async () => {
      await expect(
        searchCatalog({
          type: typeName,
          minPrice: 1000000,
          maxPrice: 1000000,
        }),
      ).resolves.toHaveLength(1);
      await expect(
        searchCatalog({ type: typeName, maxPrice: 999999 }),
      ).resolves.toHaveLength(0);
    });

    it('acepta un rango de fechas válido', async () => {
      await expect(
        searchCatalog({
          type: typeName,
          checkIn: '2026-12-10',
          checkOut: '2026-12-12',
        }),
      ).resolves.toHaveLength(1);
    });

    it('responde 400 con filtros inválidos', async () => {
      await api
        .get('/catalog')
        .query({ minPrice: 500, maxPrice: 100 })
        .expect(400);
      await api.get('/catalog').query({ checkIn: '2026-12-10' }).expect(400);
      await api.get('/catalog').query({ guests: 0 }).expect(400);
    });

    it('oculta el tipo si todas sus habitaciones están en mantenimiento', async () => {
      await setStatus(roomAId, 'En mantenimiento');
      await setStatus(roomBId, 'En mantenimiento');
      await expect(searchCatalog({ type: typeName })).resolves.toHaveLength(0);
    });
  });

  describe('eliminación', () => {
    it('no deja eliminar un tipo que tiene habitaciones', async () => {
      await api.delete(`/room-types/${typeId}`).expect(409);
    });

    it('elimina las habitaciones', async () => {
      await api.delete(`/rooms/${roomAId}`).expect(204);
      await api.delete(`/rooms/${roomBId}`).expect(204);
      await api.delete(`/rooms/${roomAId}`).expect(404);
    });

    it('elimina el tipo', async () => {
      await api.delete(`/room-types/${typeId}`).expect(204);
      await api.get(`/room-types/${typeId}`).expect(404);
    });
  });
});
