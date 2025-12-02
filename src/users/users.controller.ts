import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { GetUserQueryDto } from './dto/get-user-query.dto';
import { PaginationQueryDto } from './dto/pagination-query.dto';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) { }

  @Post()
  @ApiOperation({
    summary: 'Create new user',
    description:
      'Creates a new user with optional address and roles. All database operations use stored procedures.',
  })
  @ApiResponse({
    status: 201,
    description: 'User created successfully',
    schema: {
      example: {
        id: 1,
        full_name: 'John Doe',
        email: 'john@example.com',
        phone: '+62812345678',
        created_at: '2024-01-01T00:00:00.000Z',
        updated_at: '2024-01-01T00:00:00.000Z',
        address: {
          street: 'Jl. Sudirman',
          city: 'Bandung',
          postal_code: '40111',
        },
        roles: ['admin', 'editor'],
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Bad request - Validation error' })
  @ApiResponse({ status: 409, description: 'Conflict - Email already exists' })
  create(@Body() createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  @Get()
  @ApiOperation({
    summary: 'Get paginated users',
    description: 'Retrieves a paginated list of users using stored procedure.',
  })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  @ApiResponse({
    status: 200,
    description: 'Paginated users retrieved successfully',
    schema: {
      example: {
        data: [
          {
            id: 1,
            full_name: 'John Doe',
            email: 'john@example.com',
            phone: '+62812345678',
            created_at: '2024-01-01T00:00:00.000Z',
            updated_at: '2024-01-01T00:00:00.000Z',
          },
        ],
        meta: {
          total: 100,
          page: 1,
          limit: 10,
          total_pages: 10,
        },
      },
    },
  })
  findAll(@Query() query: PaginationQueryDto) {
    return this.usersService.findAll(query.page, query.limit);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get user by ID with dynamic response',
    description:
      'Retrieves user by ID with conditional fields based on query parameters. ' +
      'Response is cached in Redis for 60 seconds.\n\n' +
      '**Cache Key Format**: `USER_DETAIL:{id}:A{includeAddress}:R{includeRoles}`\n\n' +
      '**Examples**:\n' +
      '- `/api/users/1` - Returns basic user info\n' +
      '- `/api/users/1?includeAddress=true` - Includes address\n' +
      '- `/api/users/1?includeRoles=true` - Includes roles\n' +
      '- `/api/users/1?includeAddress=true&includeRoles=true` - Includes both',
  })
  @ApiParam({ name: 'id', description: 'User ID', example: 1 })
  @ApiQuery({
    name: 'includeAddress',
    required: false,
    type: Boolean,
    description: 'Include address in response',
  })
  @ApiQuery({
    name: 'includeRoles',
    required: false,
    type: Boolean,
    description: 'Include roles in response',
  })
  @ApiResponse({
    status: 200,
    description: 'User found',
    schema: {
      oneOf: [
        {
          title: 'Basic Response',
          example: {
            id: 1,
            full_name: 'John Doe',
            email: 'john@example.com',
            phone: '+62812345678',
            created_at: '2024-01-01T00:00:00.000Z',
            updated_at: '2024-01-01T00:00:00.000Z',
          },
        },
        {
          title: 'With Address',
          example: {
            id: 1,
            full_name: 'John Doe',
            email: 'john@example.com',
            phone: '+62812345678',
            created_at: '2024-01-01T00:00:00.000Z',
            updated_at: '2024-01-01T00:00:00.000Z',
            address: {
              street: 'Jl. Sudirman',
              city: 'Bandung',
              postal_code: '40111',
            },
          },
        },
        {
          title: 'With Address and Roles',
          example: {
            id: 1,
            full_name: 'John Doe',
            email: 'john@example.com',
            phone: '+62812345678',
            created_at: '2024-01-01T00:00:00.000Z',
            updated_at: '2024-01-01T00:00:00.000Z',
            address: {
              street: 'Jl. Sudirman',
              city: 'Bandung',
              postal_code: '40111',
            },
            roles: ['admin', 'editor'],
          },
        },
      ],
    },
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: GetUserQueryDto,
  ) {
    return this.usersService.findOne(
      id,
      query.includeAddress || false,
      query.includeRoles || false,
    );
  }

  @Put(':id')
  @ApiOperation({
    summary: 'Update user',
    description:
      'Updates user information. Cache is invalidated after update. All fields are optional.',
  })
  @ApiParam({ name: 'id', description: 'User ID', example: 1 })
  @ApiResponse({
    status: 200,
    description: 'User updated successfully',
    schema: {
      example: {
        id: 1,
        full_name: 'John Doe Updated',
        email: 'john.updated@example.com',
        phone: '+62812345678',
        created_at: '2024-01-01T00:00:00.000Z',
        updated_at: '2024-01-02T00:00:00.000Z',
        address: {
          street: 'Jl. Sudirman',
          city: 'Bandung',
          postal_code: '40111',
        },
        roles: ['admin'],
      },
    },
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  @ApiResponse({ status: 409, description: 'Email already exists' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return this.usersService.update(id, updateUserDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Soft delete user',
    description:
      'Performs soft delete by setting deleted_at timestamp. Cache is invalidated after deletion.',
  })
  @ApiParam({ name: 'id', description: 'User ID', example: 1 })
  @ApiResponse({
    status: 200,
    description: 'User deleted successfully',
    schema: {
      example: {
        message: 'User deleted successfully',
      },
    },
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.remove(id);
  }
}
