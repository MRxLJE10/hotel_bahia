import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitSchema1764288000000 implements MigrationInterface {
  name = 'InitSchema1764288000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE room_types (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(60) NOT NULL UNIQUE,
        capacity INTEGER NOT NULL CHECK (capacity > 0),
        rate NUMERIC(12, 2) NOT NULL CHECK (rate >= 0),
        amenities TEXT[] NOT NULL DEFAULT '{}',
        image_urls TEXT[] NOT NULL DEFAULT '{}'
      )
    `);

    await queryRunner.query(`
      CREATE TABLE rooms (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        number VARCHAR(10) NOT NULL UNIQUE,
        room_type_id UUID NOT NULL REFERENCES room_types(id),
        status VARCHAR(20) NOT NULL DEFAULT 'Disponible'
          CHECK (status IN ('Disponible', 'Ocupada', 'En limpieza', 'En mantenimiento'))
      )
    `);

    // Datos semilla: 3 tipos de habitación y 15 habitaciones
    await queryRunner.query(`
      INSERT INTO room_types (name, capacity, rate, amenities) VALUES
        ('Sencilla', 1, 150000, ARRAY['Wi-Fi', 'TV', 'Baño privado']),
        ('Doble', 2, 220000, ARRAY['Wi-Fi', 'TV', 'Minibar', 'Baño privado']),
        ('Suite', 4, 380000, ARRAY['Wi-Fi', 'TV', 'Minibar', 'Jacuzzi', 'Sala'])
    `);

    await queryRunner.query(`
      INSERT INTO rooms (number, room_type_id)
      SELECT v.number, rt.id
      FROM (VALUES
        ('101', 'Sencilla'), ('102', 'Sencilla'), ('103', 'Sencilla'), ('104', 'Sencilla'), ('105', 'Sencilla'),
        ('201', 'Doble'), ('202', 'Doble'), ('203', 'Doble'), ('204', 'Doble'), ('205', 'Doble'),
        ('301', 'Suite'), ('302', 'Suite'), ('303', 'Suite'), ('304', 'Suite'), ('305', 'Suite')
      ) AS v(number, type_name)
      JOIN room_types rt ON rt.name = v.type_name
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE rooms`);
    await queryRunner.query(`DROP TABLE room_types`);
  }
}