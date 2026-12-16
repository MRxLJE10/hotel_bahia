import { MigrationInterface, QueryRunner } from 'typeorm';

// Temporadas altas (P5): dos temporadas no pueden compartir ningún día.
// Migración solo aditiva: la versión anterior de la API sigue funcionando.
export class AddSeasonsNoOverlap1765500000000 implements MigrationInterface {
  name = 'AddSeasonsNoOverlap1765500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // La extensión btree_gist ya la instaló la migración de reservas.
    // [inicio, fin] incluye ambos extremos, igual que en la aplicación.
    await queryRunner.query(`
      ALTER TABLE seasons
        ADD CONSTRAINT ex_seasons_no_overlap
        EXCLUDE USING gist (
          daterange(start_date, end_date, '[]') WITH &&
        )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE seasons DROP CONSTRAINT ex_seasons_no_overlap`,
    );
  }
}
