import { Test, TestingModule } from '@nestjs/testing';
import { RedisService } from './redis.service';
import { ConfigService } from '@nestjs/config';

// Mock ioredis
const mockRedisClient = {
  get: jest.fn(),
  set: jest.fn(),
  setex: jest.fn(),
  del: jest.fn(),
  keys: jest.fn(),
  exists: jest.fn(),
  on: jest.fn(),
  disconnect: jest.fn(),
};

jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => mockRedisClient);
});

describe('RedisService', () => {
  let service: RedisService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RedisService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key) => {
              if (key === 'REDIS_HOST') return 'localhost';
              if (key === 'REDIS_PORT') return 6379;
              return null;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<RedisService>(RedisService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('get', () => {
    it('should get a value', async () => {
      mockRedisClient.get.mockResolvedValue('value');
      expect(await service.get('key')).toBe('value');
      expect(mockRedisClient.get).toHaveBeenCalledWith('key');
    });

    it('should handle error', async () => {
      mockRedisClient.get.mockRejectedValue(new Error('error'));
      expect(await service.get('key')).toBeNull();
    });
  });

  describe('set', () => {
    it('should set a value without ttl', async () => {
      await service.set('key', 'value');
      expect(mockRedisClient.set).toHaveBeenCalledWith('key', 'value');
    });

    it('should set a value with ttl', async () => {
      await service.set('key', 'value', 60);
      expect(mockRedisClient.setex).toHaveBeenCalledWith('key', 60, 'value');
    });

    it('should handle error', async () => {
      mockRedisClient.set.mockRejectedValue(new Error('error'));
      await expect(service.set('key', 'value')).resolves.not.toThrow();
    });
  });

  describe('del', () => {
    it('should delete a key', async () => {
      await service.del('key');
      expect(mockRedisClient.del).toHaveBeenCalledWith('key');
    });

    it('should handle error', async () => {
      mockRedisClient.del.mockRejectedValue(new Error('error'));
      await expect(service.del('key')).resolves.not.toThrow();
    });
  });

  describe('deletePattern', () => {
    it('should delete keys matching pattern', async () => {
      mockRedisClient.keys.mockResolvedValue(['key1', 'key2']);
      await service.deletePattern('pattern*');
      expect(mockRedisClient.keys).toHaveBeenCalledWith('pattern*');
      expect(mockRedisClient.del).toHaveBeenCalledWith('key1', 'key2');
    });

    it('should do nothing if no keys match', async () => {
      mockRedisClient.keys.mockResolvedValue([]);
      await service.deletePattern('pattern*');
      expect(mockRedisClient.keys).toHaveBeenCalledWith('pattern*');
      expect(mockRedisClient.del).not.toHaveBeenCalled();
    });

    it('should handle error', async () => {
      mockRedisClient.keys.mockRejectedValue(new Error('error'));
      await expect(service.deletePattern('pattern*')).resolves.not.toThrow();
    });
  });

  describe('exists', () => {
    it('should return true if key exists', async () => {
      mockRedisClient.exists.mockResolvedValue(1);
      expect(await service.exists('key')).toBe(true);
    });

    it('should return false if key does not exist', async () => {
      mockRedisClient.exists.mockResolvedValue(0);
      expect(await service.exists('key')).toBe(false);
    });

    it('should return false on error', async () => {
      mockRedisClient.exists.mockRejectedValue(new Error('error'));
      expect(await service.exists('key')).toBe(false);
    });
  });

  describe('onModuleDestroy', () => {
    it('should disconnect redis client', () => {
      service.onModuleDestroy();
      expect(mockRedisClient.disconnect).toHaveBeenCalled();
    });
  });
});
