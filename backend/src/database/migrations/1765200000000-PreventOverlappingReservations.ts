import { MigrationInterface, QueryRunner } from 'typeorm';

// RF-09: la base de datos impide dos reservas activas de la misma habitación
// con noches en común, aunque lleguen al mismo tiempo. Migración solo aditiva:
// la versión anterior de la API sigue funcionando con esta restricción.
export class PreventOverlappingReservations1765200000000 implements MigrationInterface {
  name = 'PreventOverlappingReservations1765200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // btree_gist permite combinar "=" sobre room_id con "&&" sobre rangos de fechas.
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS btree_gist`);
    // daterange(check_in, check_out) es [entrada, salida): el día de salida
    // de una reserva puede ser el de entrada de otra.
    await queryRunner.query(`
      ALTER TABLE reservations
        ADD CONSTRAINT ex_reservations_room_overlap
        EXCLUDE USING gist (
          room_id WITH =,
          daterange(check_in, check_out) WITH &&
        )
        WHERE (status IN ('Pendiente', 'Confirmada', 'En curso'))
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE reservations DROP CONSTRAINT ex_reservations_room_overlap`,
    );
    // La extensión se deja instalada: no guarda datos y otra parte podría usarla.
  }
}
