import { MigrationInterface, QueryRunner } from 'typeorm';

// RF-03: temporadas altas y reservas. Migración solo aditiva.
export class CreateReservations1765100000000 implements MigrationInterface {
  name = 'CreateReservations1765100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE seasons (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(60) NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        surcharge_percent NUMERIC(5, 2) NOT NULL
          CHECK (surcharge_percent >= 0 AND surcharge_percent <= 300),
        CHECK (end_date >= start_date)
      )
    `);

    // Datos semilla de temporadas altas (el CRUD lo agrega P5).
    await queryRunner.query(`
      INSERT INTO seasons (name, start_date, end_date, surcharge_percent) VALUES
        ('Fin de año 2026', '2026-12-15', '2027-01-15', 30),
        ('Semana Santa 2027', '2027-03-21', '2027-03-28', 20),
        ('Mitad de año 2027', '2027-06-15', '2027-07-15', 20)
    `);

    await queryRunner.query(`
      CREATE TABLE reservations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        code VARCHAR(12) NOT NULL,
        room_id UUID NOT NULL REFERENCES rooms(id),
        guest_id UUID NOT NULL REFERENCES users(id),
        check_in DATE NOT NULL,
        check_out DATE NOT NULL,
        guests INTEGER NOT NULL CHECK (guests > 0),
        nights INTEGER NOT NULL CHECK (nights > 0),
        total NUMERIC(12, 2) NOT NULL CHECK (total >= 0),
        status VARCHAR(20) NOT NULL DEFAULT 'Pendiente'
          CHECK (status IN ('Pendiente', 'Confirmada', 'En curso', 'Finalizada', 'Cancelada')),
        cancellation_fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
        cancelled_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT uq_reservations_code UNIQUE (code),
        CHECK (check_out > check_in)
      )
    `);

    // Acelera la búsqueda de reservas que se solapan en una habitación.
    await queryRunner.query(
      `CREATE INDEX idx_reservations_room_dates ON reservations (room_id, check_in, check_out)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_reservations_guest ON reservations (guest_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE reservations`);
    await queryRunner.query(`DROP TABLE seasons`);
  }
}
