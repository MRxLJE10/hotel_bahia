import { MigrationInterface, QueryRunner } from 'typeorm';

// RF-08: usuarios con rol. Migración solo aditiva (compatible hacia atrás).
// No incluye usuarios semilla con contraseña: el personal se crea con
// `npm run seed:staff`, que lee las credenciales de variables de entorno.
export class CreateUsers1765000000000 implements MigrationInterface {
  name = 'CreateUsers1765000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email VARCHAR(120) NOT NULL UNIQUE,
        full_name VARCHAR(120) NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(20) NOT NULL
          CHECK (role IN ('Huesped', 'Recepcionista', 'Administrador')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE users`);
  }
}
