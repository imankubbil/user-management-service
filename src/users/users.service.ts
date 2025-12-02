import {
  Injectable,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../redis/redis.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  private readonly cacheTTL: number;

  constructor(
    @InjectDataSource()
    private dataSource: DataSource,
    private redisService: RedisService,
    private configService: ConfigService,
  ) {
    this.cacheTTL = this.configService.get<number>('REDIS_CACHE_TTL', 60);
  }

  /**
   * Generate Redis cache key
   * Format: USER_DETAIL:{id}:A{includeAddress}:R{includeRoles}
   */
  private getCacheKey(
    userId: number,
    includeAddress: boolean,
    includeRoles: boolean,
  ): string {
    return `USER_DETAIL:${userId}:A${includeAddress ? '1' : '0'}:R${includeRoles ? '1' : '0'}`;
  }

  /**
   * Create new user using stored procedure
   */
  async create(createUserDto: CreateUserDto) {
    const { full_name, email, phone, address, roles } = createUserDto;

    try {
      // Call stored function (now returns JSON with id and message)
      const result = await this.dataSource.query(
        `SELECT * FROM sp_create_user($1::VARCHAR, $2::VARCHAR, $3::VARCHAR, $4::VARCHAR, $5::VARCHAR, $6::VARCHAR, $7::VARCHAR[])`,
        [
          full_name,
          email,
          phone || null,
          address?.street || null,
          address?.city || null,
          address?.postal_code || null,
          roles || null,
        ],
      );

      const createdData = result[0]?.sp_create_user;
      if (!createdData || !createdData.id) {
        throw new InternalServerErrorException('Failed to create user');
      }

      // Get the full user data
      return this.findOne(createdData.id, true, true);
    } catch (error) {
      this.logger.error('Error creating user:', error);

      if (error.message?.includes('Email already exists')) {
        throw new ConflictException('Email already exists');
      }

      throw new InternalServerErrorException('Failed to create user');
    }
  }

  /**
   * Get user by ID with conditional fields and caching
   */
  async findOne(
    id: number,
    includeAddress: boolean = false,
    includeRoles: boolean = false,
  ) {
    const cacheKey = this.getCacheKey(id, includeAddress, includeRoles);

    // Check cache first
    const cached = await this.redisService.get(cacheKey);
    if (cached) {
      this.logger.log(`Cache HIT: ${cacheKey}`);
      return JSON.parse(cached);
    }

    this.logger.log(`Cache MISS: ${cacheKey}`);

    // Call stored function
    const result = await this.dataSource.query(
      `SELECT * FROM sp_get_user_by_id($1::BIGINT, $2::BOOLEAN, $3::BOOLEAN)`,
      [id, includeAddress, includeRoles],
    );

    if (!result || result.length === 0 || !result[0].sp_get_user_by_id) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    const userData = result[0].sp_get_user_by_id;

    // Cache the result
    await this.redisService.set(
      cacheKey,
      JSON.stringify(userData),
      this.cacheTTL,
    );

    return userData;
  }

  /**
   * Get paginated users
   */
  async findAll(page: number = 1, limit: number = 10) {
    const result = await this.dataSource.query(
      `SELECT * FROM sp_get_users_paginated($1::INTEGER, $2::INTEGER)`,
      [page, limit],
    );

    if (!result || result.length === 0) {
      return {
        data: [],
        meta: {
          total: 0,
          page,
          limit,
          total_pages: 0,
        },
      };
    }

    return result[0].sp_get_users_paginated;
  }

  /**
   * Update user using stored procedure
   */
  async update(id: number, updateUserDto: UpdateUserDto) {
    const { full_name, email, phone, address, roles } = updateUserDto;

    try {
      // Call stored function (now returns JSON with id and message)
      await this.dataSource.query(
        `SELECT * FROM sp_update_user($1::BIGINT, $2::VARCHAR, $3::VARCHAR, $4::VARCHAR, $5::VARCHAR, $6::VARCHAR, $7::VARCHAR, $8::VARCHAR[])`,
        [
          id,
          full_name || null,
          email || null,
          phone || null,
          address?.street || null,
          address?.city || null,
          address?.postal_code || null,
          roles || null,
        ],
      );

      // Invalidate all cache entries for this user
      await this.redisService.deletePattern(`USER_DETAIL:${id}:*`);

      // Return updated user
      return this.findOne(id, true, true);
    } catch (error) {
      this.logger.error('Error updating user:', error);

      if (error.message?.includes('User not found')) {
        throw new NotFoundException(`User with ID ${id} not found`);
      }

      if (error.message?.includes('Email already exists')) {
        throw new ConflictException('Email already exists');
      }

      throw new InternalServerErrorException('Failed to update user');
    }
  }

  /**
   * Soft delete user using stored procedure
   */
  async remove(id: number) {
    try {
      // Call stored function (now returns JSON with id and message)
      await this.dataSource.query(
        `SELECT * FROM sp_soft_delete_user($1::BIGINT)`,
        [id],
      );

      // Invalidate all cache entries for this user
      await this.redisService.deletePattern(`USER_DETAIL:${id}:*`);

      return { message: 'User deleted successfully' };
    } catch (error) {
      this.logger.error('Error deleting user:', error);

      if (error.message?.includes('User not found')) {
        throw new NotFoundException(`User with ID ${id} not found`);
      }

      throw new InternalServerErrorException('Failed to delete user');
    }
  }
}
