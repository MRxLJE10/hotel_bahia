import { randomBytes } from 'crypto';
import { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { User } from '../src/auth/entities/user.entity';
import { hashPassword } from '../src/auth/password';
import { Role } from '../src/auth/role.enum';
import { AuthService } from '../src/auth/auth.service';

export interface TestUser {
  id: string;
  email: string;
  token: string;
}

/**
 * Crea un usuario de prueba con contraseña aleatoria (nada queda en el repo)
 * y devuelve un token válido para él.
 */
export async function createTestUser(
  app: INestApplication,
  role: Role,
): Promise<TestUser> {
  const users = app.get(DataSource).getRepository(User);
  const password = randomBytes(12).toString('hex');
  const email = `e2e-${role.toLowerCase()}-${randomBytes(4).toString('hex')}@test.local`;
  const user = await users.save(
    users.create({
      email,
      fullName: `E2E ${role}`,
      role,
      passwordHash: await hashPassword(password),
    }),
  );
  const { accessToken } = await app.get(AuthService).login({ email, password });
  return { id: user.id, email, token: accessToken };
}

export async function deleteTestUsers(
  app: INestApplication,
  users: TestUser[],
): Promise<void> {
  const ids = users.map((user) => user.id);
  if (ids.length > 0) {
    await app.get(DataSource).getRepository(User).delete(ids);
  }
}
