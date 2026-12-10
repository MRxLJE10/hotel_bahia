import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  StreamableFile,
} from '@nestjs/common';
import { Role } from '../auth/role.enum';
import { Auth } from '../auth/roles.decorator';
import { Account } from './account';
import { AccountService } from './account.service';

// RF-06: cuenta de la reserva (hospedaje + consumos) en JSON y en PDF.
@Controller('reservations')
@Auth(Role.Recepcionista, Role.Administrador)
export class AccountController {
  constructor(private readonly service: AccountService) {}

  @Get(':id/account')
  account(@Param('id', ParseUUIDPipe) id: string): Promise<Account> {
    return this.service.account(id);
  }

  @Get(':id/account/pdf')
  async pdf(@Param('id', ParseUUIDPipe) id: string): Promise<StreamableFile> {
    const { code, file } = await this.service.pdf(id);
    return new StreamableFile(file, {
      type: 'application/pdf',
      disposition: `attachment; filename="cuenta-${code}.pdf"`,
      length: file.length,
    });
  }
}
