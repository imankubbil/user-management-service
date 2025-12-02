import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateStoredProcedures1701417000003 implements MigrationInterface {
    name = 'CreateStoredProcedures1701417000003';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // sp_create_user - Changed to FUNCTION returning JSON
        await queryRunner.query(`
      CREATE OR REPLACE FUNCTION sp_create_user(
          p_full_name VARCHAR,
          p_email VARCHAR,
          p_phone VARCHAR DEFAULT NULL,
          p_street VARCHAR DEFAULT NULL,
          p_city VARCHAR DEFAULT NULL,
          p_postal_code VARCHAR DEFAULT NULL,
          p_roles VARCHAR[] DEFAULT NULL
      )
      RETURNS JSONB
      LANGUAGE plpgsql
      AS $$
      DECLARE
          v_user_id BIGINT;
          v_role_name VARCHAR;
          v_role_id BIGINT;
          v_address_id BIGINT;
      BEGIN
          -- Check if email already exists
          IF EXISTS (SELECT 1 FROM users WHERE email = p_email AND deleted_at IS NULL) THEN
              RAISE EXCEPTION 'Email already exists';
          END IF;

          -- Insert user
          INSERT INTO users (full_name, email, phone)
          VALUES (p_full_name, p_email, p_phone)
          RETURNING id INTO v_user_id;

          -- Insert address if provided
          IF p_street IS NOT NULL OR p_city IS NOT NULL OR p_postal_code IS NOT NULL THEN
              INSERT INTO addresses (user_id, street, city, postal_code)
              VALUES (v_user_id, p_street, p_city, p_postal_code)
              RETURNING id INTO v_address_id;
          END IF;

          -- Assign roles if provided
          IF p_roles IS NOT NULL AND array_length(p_roles, 1) > 0 THEN
              FOREACH v_role_name IN ARRAY p_roles
              LOOP
                  SELECT id INTO v_role_id FROM roles WHERE name = v_role_name;
                  
                  IF v_role_id IS NOT NULL THEN
                      INSERT INTO user_roles (user_id, role_id)
                      VALUES (v_user_id, v_role_id)
                      ON CONFLICT DO NOTHING;
                  END IF;
              END LOOP;
          END IF;

          -- Return the created user
          RETURN jsonb_build_object(
              'id', v_user_id,
              'message', 'User created successfully'
          );
      END;
      $$;
    `);

        // sp_get_user_by_id
        await queryRunner.query(`
      CREATE OR REPLACE FUNCTION sp_get_user_by_id(
          p_user_id BIGINT,
          p_include_address BOOLEAN DEFAULT FALSE,
          p_include_roles BOOLEAN DEFAULT FALSE
      )
      RETURNS JSONB
      LANGUAGE plpgsql
      AS $$
      DECLARE
          v_result JSONB;
          v_user_json JSONB;
          v_address_json JSONB;
          v_roles_json JSONB;
      BEGIN
          -- Check if user exists and not soft deleted
          IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id AND deleted_at IS NULL) THEN
              RETURN NULL;
          END IF;

          -- Get user basic info
          SELECT jsonb_build_object(
              'id', u.id,
              'full_name', u.full_name,
              'email', u.email,
              'phone', u.phone,
              'created_at', u.created_at,
              'updated_at', u.updated_at
          ) INTO v_user_json
          FROM users u
          WHERE u.id = p_user_id AND u.deleted_at IS NULL;

          -- Get address if requested
          IF p_include_address THEN
              SELECT jsonb_build_object(
                  'street', a.street,
                  'city', a.city,
                  'postal_code', a.postal_code
              ) INTO v_address_json
              FROM addresses a
              WHERE a.user_id = p_user_id
              LIMIT 1;

              -- Add address to result
              v_user_json := v_user_json || jsonb_build_object('address', v_address_json);
          END IF;

          -- Get roles if requested
          IF p_include_roles THEN
              SELECT json_agg(r.name) INTO v_roles_json
              FROM user_roles ur
              JOIN roles r ON ur.role_id = r.id
              WHERE ur.user_id = p_user_id;

              -- Add roles to result
              v_user_json := v_user_json || jsonb_build_object('roles', COALESCE(v_roles_json, '[]'::jsonb));
          END IF;

          RETURN v_user_json;
      END;
      $$;
    `);

        // sp_get_users_paginated
        await queryRunner.query(`
      CREATE OR REPLACE FUNCTION sp_get_users_paginated(
          p_page INTEGER DEFAULT 1,
          p_limit INTEGER DEFAULT 10
      )
      RETURNS JSONB
      LANGUAGE plpgsql
      AS $$
      DECLARE
          v_offset INTEGER;
          v_total_count BIGINT;
          v_users_json JSONB;
          v_result JSONB;
      BEGIN
          v_offset := (p_page - 1) * p_limit;

          -- Get total count
          SELECT COUNT(*) INTO v_total_count
          FROM users
          WHERE deleted_at IS NULL;

          -- Get paginated users
          SELECT jsonb_agg(
              jsonb_build_object(
                  'id', u.id,
                  'full_name', u.full_name,
                  'email', u.email,
                  'phone', u.phone,
                  'created_at', u.created_at,
                  'updated_at', u.updated_at
              )
          ) INTO v_users_json
          FROM (
              SELECT *
              FROM users
              WHERE deleted_at IS NULL
              ORDER BY created_at DESC
              LIMIT p_limit
              OFFSET v_offset
          ) u;

          -- Build result with metadata
          v_result := jsonb_build_object(
              'data', COALESCE(v_users_json, '[]'::jsonb),
              'meta', jsonb_build_object(
                  'total', v_total_count,
                  'page', p_page,
                  'limit', p_limit,
                  'total_pages', CEIL(v_total_count::DECIMAL / p_limit)
              )
          );

          RETURN v_result;
      END;
      $$;
    `);

        // sp_update_user - Changed to FUNCTION returning JSON
        await queryRunner.query(`
      CREATE OR REPLACE FUNCTION sp_update_user(
          p_user_id BIGINT,
          p_full_name VARCHAR DEFAULT NULL,
          p_email VARCHAR DEFAULT NULL,
          p_phone VARCHAR DEFAULT NULL,
          p_street VARCHAR DEFAULT NULL,
          p_city VARCHAR DEFAULT NULL,
          p_postal_code VARCHAR DEFAULT NULL,
          p_roles VARCHAR[] DEFAULT NULL
      )
      RETURNS JSONB
      LANGUAGE plpgsql
      AS $$
      DECLARE
          v_role_name VARCHAR;
          v_role_id BIGINT;
      BEGIN
          -- Check if user exists
          IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id AND deleted_at IS NULL) THEN
              RAISE EXCEPTION 'User not found';
          END IF;

          -- Check email uniqueness if email is being updated
          IF p_email IS NOT NULL AND EXISTS (
              SELECT 1 FROM users 
              WHERE email = p_email 
              AND id != p_user_id 
              AND deleted_at IS NULL
          ) THEN
              RAISE EXCEPTION 'Email already exists';
          END IF;

          -- Update user
          UPDATE users
          SET 
              full_name = COALESCE(p_full_name, full_name),
              email = COALESCE(p_email, email),
              phone = COALESCE(p_phone, phone),
              updated_at = CURRENT_TIMESTAMP
          WHERE id = p_user_id;

          -- Update address if provided
          IF p_street IS NOT NULL OR p_city IS NOT NULL OR p_postal_code IS NOT NULL THEN
              -- Check if address exists
              IF EXISTS (SELECT 1 FROM addresses WHERE user_id = p_user_id) THEN
                  UPDATE addresses
                  SET 
                      street = COALESCE(p_street, street),
                      city = COALESCE(p_city, city),
                      postal_code = COALESCE(p_postal_code, postal_code),
                      updated_at = CURRENT_TIMESTAMP
                  WHERE user_id = p_user_id;
              ELSE
                  INSERT INTO addresses (user_id, street, city, postal_code)
                  VALUES (p_user_id, p_street, p_city, p_postal_code);
              END IF;
          END IF;

          -- Update roles if provided
          IF p_roles IS NOT NULL THEN
              -- Remove existing roles
              DELETE FROM user_roles WHERE user_id = p_user_id;
              
              -- Add new roles
              IF array_length(p_roles, 1) > 0 THEN
                  FOREACH v_role_name IN ARRAY p_roles
                  LOOP
                      SELECT id INTO v_role_id FROM roles WHERE name = v_role_name;
                      
                      IF v_role_id IS NOT NULL THEN
                          INSERT INTO user_roles (user_id, role_id)
                          VALUES (p_user_id, v_role_id)
                          ON CONFLICT DO NOTHING;
                      END IF;
                  END LOOP;
              END IF;
          END IF;

          -- Return success message
          RETURN jsonb_build_object(
              'id', p_user_id,
              'message', 'User updated successfully'
          );
      END;
      $$;
    `);

        // sp_soft_delete_user - Changed to FUNCTION returning JSON
        await queryRunner.query(`
      CREATE OR REPLACE FUNCTION sp_soft_delete_user(
          p_user_id BIGINT
      )
      RETURNS JSONB
      LANGUAGE plpgsql
      AS $$
      BEGIN
          -- Check if user exists
          IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id AND deleted_at IS NULL) THEN
              RAISE EXCEPTION 'User not found';
          END IF;

          -- Soft delete
          UPDATE users
          SET deleted_at = CURRENT_TIMESTAMP
          WHERE id = p_user_id;

          -- Return success message
          RETURN jsonb_build_object(
              'id', p_user_id,
              'message', 'User deleted successfully'
          );
      END;
      $$;
    `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP FUNCTION IF EXISTS sp_soft_delete_user;`);
        await queryRunner.query(`DROP FUNCTION IF EXISTS sp_update_user;`);
        await queryRunner.query(`DROP FUNCTION IF EXISTS sp_create_user;`);
        await queryRunner.query(`DROP FUNCTION IF EXISTS sp_get_users_paginated;`);
        await queryRunner.query(`DROP FUNCTION IF EXISTS sp_get_user_by_id;`);
    }
}
