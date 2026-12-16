import { Controller, Get, INestApplication, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { OpenAPIObject } from '@nestjs/swagger';
import request from 'supertest';
import { App } from 'supertest/types';
import { setupSwagger } from './swagger';

@Controller('rooms')
class RoomsStubController {
  @Get()
  list(): string[] {
    return [];
  }

  @Post(':id/clean')
  clean(): void {}
}

describe('setupSwagger', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [RoomsStubController],
    }).compile();
    app = moduleRef.createNestApplication();
    setupSwagger(app, '9.9.9');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('publica el documento OpenAPI con versión, rutas y autenticación', async () => {
    const res = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    const body = res.body as OpenAPIObject;
    expect(body.info.version).toBe('9.9.9');
    expect(Object.keys(body.paths)).toEqual(
      expect.arrayContaining(['/rooms', '/rooms/{id}/clean']),
    );
    expect(body.paths['/rooms/{id}/clean'].post).toBeDefined();
    expect(body.components?.securitySchemes).toHaveProperty('bearer');
    expect(body.security).toEqual([{ bearer: [] }]);
  });

  it('sirve la interfaz en /docs', async () => {
    const res = await request(app.getHttpServer()).get('/docs').expect(200);
    expect(res.text.toLowerCase()).toContain('swagger');
  });
});
