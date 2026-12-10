import { MigrationInterface, QueryRunner } from 'typeorm';

// RF-05: dotación por habitación (lencería, aseo y minibar) y consumos del
// minibar que se cargan a la cuenta de la reserva. Migración solo aditiva.
export class CreateSupplies1765300000000 implements MigrationInterface {
  name = 'CreateSupplies1765300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE supply_items (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(60) NOT NULL,
        category VARCHAR(20) NOT NULL
          CHECK (category IN ('Lencería', 'Aseo', 'Minibar')),
        unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
        min_stock INTEGER NOT NULL DEFAULT 1 CHECK (min_stock >= 0),
        CONSTRAINT uq_supply_items_name UNIQUE (name)
      )
    `);

    // Existencias de cada ítem en cada habitación. Nunca negativas.
    await queryRunner.query(`
      CREATE TABLE room_supplies (
        room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
        item_id UUID NOT NULL REFERENCES supply_items(id) ON DELETE CASCADE,
        quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
        PRIMARY KEY (room_id, item_id)
      )
    `);

    // Consumos cargados a la cuenta. Guardan el precio del momento, por si
    // luego cambia el precio del ítem.
    await queryRunner.query(`
      CREATE TABLE consumptions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        reservation_id UUID NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
        room_id UUID NOT NULL REFERENCES rooms(id),
        item_id UUID NOT NULL REFERENCES supply_items(id),
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
        total NUMERIC(12, 2) NOT NULL CHECK (total >= 0),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX idx_consumptions_reservation ON consumptions (reservation_id)`,
    );

    // Datos semilla: ítems de dotación y existencias iniciales en cada habitación.
    await queryRunner.query(`
      INSERT INTO supply_items (name, category, unit_price, min_stock) VALUES
        ('Toallas', 'Lencería', 0, 2),
        ('Kit de aseo', 'Aseo', 0, 1),
        ('Agua 600 ml', 'Minibar', 6000, 2),
        ('Gaseosa', 'Minibar', 7000, 2),
        ('Cerveza', 'Minibar', 9000, 2),
        ('Snack', 'Minibar', 8000, 2)
    `);
    await queryRunner.query(`
      INSERT INTO room_supplies (room_id, item_id, quantity)
      SELECT r.id, i.id, CASE i.category WHEN 'Minibar' THEN 4 ELSE 3 END
      FROM rooms r CROSS JOIN supply_items i
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE consumptions`);
    await queryRunner.query(`DROP TABLE room_supplies`);
    await queryRunner.query(`DROP TABLE supply_items`);
  }
}
