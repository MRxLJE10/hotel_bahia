import { MigrationInterface, QueryRunner } from 'typeorm';

// RF-06: recepción. Hora real de check-in y check-out de cada reserva e
// historial de cambios de habitación. Migración solo aditiva: las columnas
// nuevas aceptan NULL, así la versión anterior sigue funcionando.
export class AddReception1765400000000 implements MigrationInterface {
  name = 'AddReception1765400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE reservations
        ADD COLUMN checked_in_at TIMESTAMPTZ,
        ADD COLUMN checked_out_at TIMESTAMPTZ
    `);
    await queryRunner.query(`
      CREATE TABLE room_changes (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        reservation_id UUID NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
        from_room_id UUID NOT NULL REFERENCES rooms(id),
        to_room_id UUID NOT NULL REFERENCES rooms(id),
        reason VARCHAR(200),
        changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CHECK (from_room_id <> to_room_id)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX idx_room_changes_reservation ON room_changes (reservation_id)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE room_changes`);
    await queryRunner.query(`
      ALTER TABLE reservations
        DROP COLUMN checked_out_at,
        DROP COLUMN checked_in_at
    `);
  }
}
