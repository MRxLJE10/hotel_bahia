import type { Server } from 'http';
import { randomBytes } from 'crypto';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { User } from '../src/auth/entities/user.entity';
import { Role } from '../src/auth/role.enum';
import { createTestUser, deleteTestUsers, TestUser } from './auth-helper';

interface AuthBody {
  accessToken: string;
  user: { id: string; email: string; fullName: string; role: string };
}

describe('Autenticación y roles (e2e)', () => {
  let app: INestApplication;
  let server: Server;
  let reception: TestUser;
  let admin: TestUser;
  const email = `e2e-registro-${randomBytes(4).toString('hex')}@test.local`;
  const password = randomBytes(12).toString('hex');

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    server = app.getHttpServer() as Server;
    reception = await createTestUser(app, Role.Recepcionista);
    admin = await createTestUser(app, Role.Administrador);
  }, 30000);

  afterAll(async () => {
    await deleteTestUsers(app, [reception, admin]);
    await app.get(DataSource).getRepository(User).delete({ email });
    await app.close();
  });

  describe('registro e inicio de sesión', () => {
    let guestToken = '';

    it('registra un huésped y devuelve un token', async () => {
      const res = await request(server)
        .post('/auth/register')
        .send({ fullName: 'Huésped E2E', email, password })
        .expect(201);
      const body = res.body as AuthBody;
      expect(body.accessToken).toEqual(expect.any(String));
      expect(body.user).toMatchObject({ email, role: Role.Huesped });
      expect(body.user).not.toHaveProperty('passwordHash');
    });

    it('no permite registrar el mismo correo dos veces', async () => {
      await request(server)
        .post('/auth/register')
        .send({ fullName: 'Otro', email, password })
        .expect(409);
    });

    it('rechaza un rol enviado en el registro', async () => {
      await request(server)
        .post('/auth/register')
        .send({
          fullName: 'Pícaro',
          email: 'x@test.local',
          password,
          role: 'Administrador',
        })
        .expect(400);
    });

    it('inicia sesión con las credenciales correctas', async () => {
      const res = await request(server)
        .post('/auth/login')
        .send({ email: email.toUpperCase(), password })
        .expect(200);
      guestToken = (res.body as AuthBody).accessToken;
    });

    it('rechaza una contraseña incorrecta', async () => {
      await request(server)
        .post('/auth/login')
        .send({ email, password: 'incorrecta' })
        .expect(401);
    });

    it('devuelve el perfil del usuario autenticado', async () => {
      const res = await request(server)
        .get('/auth/me')
        .set('Authorization', `Bearer ${guestToken}`)
        .expect(200);
      expect(res.body).toMatchObject({ email, role: Role.Huesped });
    });

    it('rechaza /auth/me sin token o con un token falso', async () => {
      await request(server).get('/auth/me').expect(401);
      await request(server)
        .get('/auth/me')
        .set('Authorization', 'Bearer no.es.valido')
        .expect(401);
    });

    it('un huésped no puede ver ni modificar el inventario', async () => {
      await request(server)
        .get('/rooms')
        .set('Authorization', `Bearer ${guestToken}`)
        .expect(403);
      await request(server)
        .post('/room-types')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({ name: 'Prohibido', capacity: 1, rate: 1 })
        .expect(403);
    });
  });

  describe('permisos del inventario', () => {
    it('sin token no se puede ver ni modificar el inventario', async () => {
      await request(server).get('/rooms').expect(401);
      await request(server).post('/room-types').send({}).expect(401);
    });

    it('el catálogo y los tipos siguen siendo públicos', async () => {
      await request(server).get('/catalog').expect(200);
      await request(server).get('/room-types').expect(200);
    });

    it('recepción puede listar habitaciones pero no crearlas', async () => {
      await request(server)
        .get('/rooms')
        .set('Authorization', `Bearer ${reception.token}`)
        .expect(200);
      await request(server)
        .post('/rooms')
        .set('Authorization', `Bearer ${reception.token}`)
        .send({
          number: 'x1',
          roomTypeId: '00000000-0000-4000-8000-000000000000',
        })
        .expect(403);
    });

    it('el administrador puede listar habitaciones', async () => {
      await request(server)
        .get('/rooms')
        .set('Authorization', `Bearer ${admin.token}`)
        .expect(200);
    });
  });
});
