import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it('debe responder con status ok', () => {
    const result = controller.check();

    expect(result.status).toBe('ok');
  });

  it('debe devolver una fecha válida en timestamp', () => {
    const result = controller.check();

    expect(Number.isNaN(Date.parse(result.timestamp))).toBe(false);
  });
});