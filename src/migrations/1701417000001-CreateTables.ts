import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTables1701417000001 implements MigrationInterface {
  name = 'CreateTables1701417000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Users Table
    await queryRunner.query(`
      CREATE TABLE users (
          id BIGSERIAL PRIMARY KEY,
          full_name VARCHAR(150) NOT NULL,
          email VARCHAR(100) NOT NULL UNIQUE,
          phone VARCHAR(20),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          deleted_at TIMESTAMP NULL
      );
    `);
    await queryRunner.query(`CREATE INDEX idx_users_email ON users(email);`);
    await queryRunner.query(`CREATE INDEX idx_users_deleted_at ON users(deleted_at);`);

    // Addresses Table
    await queryRunner.query(`
      CREATE TABLE addresses (
          id BIGSERIAL PRIMARY KEY,
          user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          street VARCHAR(255),
          city VARCHAR(100),
          postal_code VARCHAR(20),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await queryRunner.query(`CREATE INDEX idx_addresses_user_id ON addresses(user_id);`);

    // Roles Table
    await queryRunner.query(`
      CREATE TABLE roles (
          id BIGSERIAL PRIMARY KEY,
          name VARCHAR(50) NOT NULL UNIQUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // User Roles Table
    await queryRunner.query(`
      CREATE TABLE user_roles (
          user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          role_id BIGINT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (user_id, role_id)
      );
    `);
    await queryRunner.query(`CREATE INDEX idx_user_roles_user_id ON user_roles(user_id);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS user_roles CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS roles CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS addresses CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS users CASCADE;`);
  }
}
