import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedRoles1701417000002 implements MigrationInterface {
  name = 'SeedRoles1701417000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO roles (name) VALUES 
          ('admin'),
          ('editor'),
          ('viewer'),
          ('moderator')
      ON CONFLICT (name) DO NOTHING;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM roles WHERE name IN ('admin', 'editor', 'viewer', 'moderator');
    `);
  }
}
