import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';
import { GetUserQueryDto } from './dto/get-user-query.dto';

describe('UsersController', () => {
  let controller: UsersController;
  let service: UsersService;

  const mockUsersService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
      ],
    }).compile();

    controller = module.get<UsersController>(UsersController);
    service = module.get<UsersService>(UsersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create a user', async () => {
      const dto: CreateUserDto = {
        full_name: 'John Doe',
        email: 'john@example.com',
        phone: '1234567890',
      };
      const result = { id: 1, ...dto };
      mockUsersService.create.mockResolvedValue(result);

      expect(await controller.create(dto)).toEqual(result);
      expect(mockUsersService.create).toHaveBeenCalledWith(dto);
    });
  });

  describe('findAll', () => {
    it('should return paginated users', async () => {
      const query: PaginationQueryDto = { page: 1, limit: 10 };
      const result = {
        data: [],
        meta: { total: 0, page: 1, limit: 10, total_pages: 0 },
      };
      mockUsersService.findAll.mockResolvedValue(result);

      expect(await controller.findAll(query)).toEqual(result);
      expect(mockUsersService.findAll).toHaveBeenCalledWith(1, 10);
    });
  });

  describe('findOne', () => {
    it('should return a user', async () => {
      const id = 1;
      const query: GetUserQueryDto = {
        includeAddress: true,
        includeRoles: false,
      };
      const result = { id, full_name: 'John Doe' };
      mockUsersService.findOne.mockResolvedValue(result);

      expect(await controller.findOne(id, query)).toEqual(result);
      expect(mockUsersService.findOne).toHaveBeenCalledWith(id, true, false);
    });
  });

  describe('update', () => {
    it('should update a user', async () => {
      const id = 1;
      const dto: UpdateUserDto = { full_name: 'Jane Doe' };
      const result = { id, ...dto };
      mockUsersService.update.mockResolvedValue(result);

      expect(await controller.update(id, dto)).toEqual(result);
      expect(mockUsersService.update).toHaveBeenCalledWith(id, dto);
    });
  });

  describe('remove', () => {
    it('should remove a user', async () => {
      const id = 1;
      const result = { message: 'User deleted successfully' };
      mockUsersService.remove.mockResolvedValue(result);

      expect(await controller.remove(id)).toEqual(result);
      expect(mockUsersService.remove).toHaveBeenCalledWith(id);
    });
  });
});
