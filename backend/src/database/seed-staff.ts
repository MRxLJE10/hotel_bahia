import { AppDataSource } from './data-source';
import { User } from '../auth/entities/user.entity';
import { hashPassword } from '../auth/password';
import { Role } from '../auth/role.enum';

// Crea (o actualiza) las cuentas del personal a partir de variables de entorno.
// Uso: npm run seed:staff  (con ADMIN_EMAIL, ADMIN_PASSWORD,
// RECEPTION_EMAIL y RECEPTION_PASSWORD definidas en .env o en la plataforma).
const accounts = [
  {
    role: Role.Administrador,
    fullName: 'Administrador',
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  },
  {
    role: Role.Recepcionista,
    fullName: 'Recepción',
    email: process.env.RECEPTION_EMAIL,
    password: process.env.RECEPTION_PASSWORD,
  },
];

async function main(): Promise<void> {
  await AppDataSource.initialize();
  const users = AppDataSource.getRepository(User);
  for (const account of accounts) {
    if (!account.email || !account.password) {
      console.warn(`Se omite ${account.role}: faltan correo o contraseña`);
      continue;
    }
    const email = account.email.toLowerCase();
    const existing = await users.findOneBy({ email });
    await users.save({
      ...existing,
      email,
      fullName: existing?.fullName ?? account.fullName,
      role: account.role,
      passwordHash: await hashPassword(account.password),
    });
    console.log(`${account.role} listo: ${email}`);
  }
  await AppDataSource.destroy();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
