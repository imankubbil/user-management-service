import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { RedisService } from '../redis/redis.service';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { getDataSourceToken } from '@nestjs/typeorm';
import {
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

describe('UsersService', () => {
  let service: UsersService;
  let dataSource: DataSource;
  let redisService: RedisService;

  const mockDataSource = {
    query: jest.fn(),
  };

  const mockRedisService = {
    get: jest.fn(),
    set: jest.fn(),
    deletePattern: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string, defaultValue?: any) => {
      if (key === 'REDIS_CACHE_TTL') return 60;
      return defaultValue;
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getDataSourceToken(),
          useValue: mockDataSource,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    dataSource = module.get<DataSource>(getDataSourceToken());
    redisService = module.get<RedisService>(RedisService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findOne', () => {
    it('should return cached user if exists', async () => {
      const userId = 1;
      const cachedUser = {
        id: 1,
        full_name: 'John Doe',
        email: 'john@example.com',
      };

      mockRedisService.get.mockResolvedValue(JSON.stringify(cachedUser));

      const result = await service.findOne(userId, false, false);

      expect(result).toEqual(cachedUser);
      expect(mockRedisService.get).toHaveBeenCalledWith(
        'USER_DETAIL:1:A0:R0',
      );
      expect(mockDataSource.query).not.toHaveBeenCalled();
    });

    it('should fetch from database and cache if not in cache', async () => {
      const userId = 1;
      const dbUser = {
        sp_get_user_by_id: {
          id: 1,
          full_name: 'John Doe',
          email: 'john@example.com',
        },
      };

      mockRedisService.get.mockResolvedValue(null);
      mockDataSource.query.mockResolvedValue([dbUser]);

      const result = await service.findOne(userId, false, false);

      expect(result).toEqual(dbUser.sp_get_user_by_id);
      expect(mockRedisService.set).toHaveBeenCalledWith(
        'USER_DETAIL:1:A0:R0',
        JSON.stringify(dbUser.sp_get_user_by_id),
        60,
      );
    });

    it('should throw NotFoundException if user not found', async () => {
      mockRedisService.get.mockResolvedValue(null);
      mockDataSource.query.mockResolvedValue([]);

      await expect(service.findOne(999, false, false)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should use correct cache key with includeAddress and includeRoles', async () => {
      const userId = 1;
      const cachedUser = {
        id: 1,
        full_name: 'John Doe',
        email: 'john@example.com',
        address: { city: 'Bandung' },
        roles: ['admin'],
      };

      mockRedisService.get.mockResolvedValue(JSON.stringify(cachedUser));

      await service.findOne(userId, true, true);

      expect(mockRedisService.get).toHaveBeenCalledWith(
        'USER_DETAIL:1:A1:R1',
      );
    });
  });

  describe('findAll', () => {
    it('should return paginated users', async () => {
      const paginatedResult = {
        sp_get_users_paginated: {
          data: [
            { id: 1, full_name: 'John Doe', email: 'john@example.com' },
          ],
          meta: {
            total: 1,
            page: 1,
            limit: 10,
            total_pages: 1,
          },
        },
      };

      mockDataSource.query.mockResolvedValue([paginatedResult]);

      const result = await service.findAll(1, 10);

      expect(result).toEqual(paginatedResult.sp_get_users_paginated);
      expect(mockDataSource.query).toHaveBeenCalledWith(
        expect.any(String),
        [1, 10],
      );
    });
  });

  describe('create', () => {
    it('should create a user successfully', async () => {
      const createDto = {
        full_name: 'John Doe',
        email: 'john@example.com',
        phone: '+62812345678',
      };

      const createdUser = {
        id: 1,
        ...createDto,
        created_at: new Date(),
        updated_at: new Date(),
      };

      mockDataSource.query
        .mockResolvedValueOnce([{ user_id: 1 }])
        .mockResolvedValueOnce([createdUser]);

      const result = await service.create(createDto);

      expect(result).toBeDefined();
      expect(mockDataSource.query).toHaveBeenCalled();
    });

    it('should throw ConflictException if email exists', async () => {
      const createDto = {
        full_name: 'John Doe',
        email: 'existing@example.com',
      };

      mockDataSource.query.mockRejectedValue(
        new Error('Email already exists'),
      );

      await expect(service.create(createDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('update', () => {
    it('should update user and invalidate cache', async () => {
      const userId = 1;
      const updateDto = {
        full_name: 'John Updated',
      };

      const updatedUser = {
        sp_get_user_by_id: {
          id: userId,
          full_name: 'John Updated',
          email: 'john@example.com',
        },
      };

      mockDataSource.query.mockResolvedValueOnce([]).mockResolvedValueOnce([updatedUser]);
      mockRedisService.get.mockResolvedValue(null);

      const result = await service.update(userId, updateDto);

      expect(mockRedisService.deletePattern).toHaveBeenCalledWith(
        'USER_DETAIL:1:*',
      );
      expect(result).toBeDefined();
    });
  });

  describe('remove', () => {
    it('should soft delete user and invalidate cache', async () => {
      const userId = 1;

      mockDataSource.query.mockResolvedValue([]);

      const result = await service.remove(userId);

      expect(result).toEqual({ message: 'User deleted successfully' });
      expect(mockRedisService.deletePattern).toHaveBeenCalledWith(
        'USER_DETAIL:1:*',
      );
    });

    it('should throw NotFoundException if user not found', async () => {
      mockDataSource.query.mockRejectedValue(new Error('User not found'));

      await expect(service.remove(999)).rejects.toThrow(NotFoundException);
    });
  });
});
