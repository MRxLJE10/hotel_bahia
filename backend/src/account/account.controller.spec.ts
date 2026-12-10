import { StreamableFile } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AccountController } from './account.controller';
import { AccountService } from './account.service';

describe('AccountController', () => {
  const file = Buffer.from('%PDF-1.3 prueba');
  const service = {
    account: jest.fn().mockResolvedValue({ total: 1 }),
    pdf: jest.fn().mockResolvedValue({ code: 'BAH-AAAAAA', file }),
  };
  let controller: AccountController;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AccountController],
      providers: [{ provide: AccountService, useValue: service }],
    })
      // Los permisos por rol se prueban en e2e.
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = moduleRef.get(AccountController);
  });

  it('devuelve la cuenta en JSON', async () => {
    await expect(controller.account('res1')).resolves.toEqual({ total: 1 });
  });

  it('devuelve el PDF como descarga con el código en el nombre', async () => {
    const result = await controller.pdf('res1');
    expect(result).toBeInstanceOf(StreamableFile);
    expect(result.getHeaders()).toMatchObject({
      type: 'application/pdf',
      disposition: 'attachment; filename="cuenta-BAH-AAAAAA.pdf"',
      length: file.length,
    });
  });
});
