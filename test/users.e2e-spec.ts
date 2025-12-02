import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';

describe('UsersController (e2e)', () => {
  let app: INestApplication;
  let createdUserId: number;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('/api/users (POST)', () => {
    it('should create a new user', () => {
      return request(app.getHttpServer())
        .post('/api/users')
        .send({
          full_name: 'E2E Test User',
          email: `e2e.test.${Date.now()}@example.com`,
          phone: '+628123456789',
          address: {
            street: 'Jl. Test No. 123',
            city: 'Jakarta',
            postal_code: '12345',
          },
          roles: ['admin'],
        })
        .expect(201)
        .then((response) => {
          expect(response.body).toHaveProperty('id');
          expect(response.body.full_name).toBe('E2E Test User');
          createdUserId = response.body.id;
        });
    });

    it('should return 400 for invalid email', () => {
      return request(app.getHttpServer())
        .post('/api/users')
        .send({
          full_name: 'Test User',
          email: 'invalid-email',
        })
        .expect(400);
    });

    it('should return 400 for missing required fields', () => {
      return request(app.getHttpServer())
        .post('/api/users')
        .send({
          phone: '+628123456789',
        })
        .expect(400);
    });
  });

  describe('/api/users (GET)', () => {
    it('should return paginated users', () => {
      return request(app.getHttpServer())
        .get('/api/users')
        .query({ page: 1, limit: 10 })
        .expect(200)
        .then((response) => {
          expect(response.body).toHaveProperty('data');
          expect(response.body).toHaveProperty('meta');
          expect(response.body.meta).toHaveProperty('total');
          expect(response.body.meta).toHaveProperty('page');
          expect(response.body.meta).toHaveProperty('limit');
        });
    });
  });

  describe('/api/users/:id (GET)', () => {
    it('should return user without optional fields', () => {
      return request(app.getHttpServer())
        .get(`/api/users/${createdUserId || 1}`)
        .expect(200)
        .then((response) => {
          expect(response.body).toHaveProperty('id');
          expect(response.body).toHaveProperty('full_name');
          expect(response.body).toHaveProperty('email');
        });
    });

    it('should return user with address when includeAddress=true', () => {
      return request(app.getHttpServer())
        .get(`/api/users/${createdUserId || 1}`)
        .query({ includeAddress: true })
        .expect(200)
        .then((response) => {
          expect(response.body).toHaveProperty('id');
          expect(response.body).toHaveProperty('address');
        });
    });

    it('should return user with roles when includeRoles=true', () => {
      return request(app.getHttpServer())
        .get(`/api/users/${createdUserId || 1}`)
        .query({ includeRoles: true })
        .expect(200)
        .then((response) => {
          expect(response.body).toHaveProperty('id');
          expect(response.body).toHaveProperty('roles');
        });
    });

    it('should return user with both address and roles', () => {
      return request(app.getHttpServer())
        .get(`/api/users/${createdUserId || 1}`)
        .query({ includeAddress: true, includeRoles: true })
        .expect(200)
        .then((response) => {
          expect(response.body).toHaveProperty('id');
          expect(response.body).toHaveProperty('address');
          expect(response.body).toHaveProperty('roles');
        });
    });

    it('should return 404 for non-existent user', () => {
      return request(app.getHttpServer())
        .get('/api/users/999999')
        .expect(404);
    });
  });

  describe('/api/users/:id (PUT)', () => {
    it('should update user successfully', () => {
      return request(app.getHttpServer())
        .put(`/api/users/${createdUserId || 1}`)
        .send({
          full_name: 'Updated Name',
        })
        .expect(200)
        .then((response) => {
          expect(response.body).toHaveProperty('id');
          expect(response.body.full_name).toBe('Updated Name');
        });
    });

    it('should return 404 for non-existent user', () => {
      return request(app.getHttpServer())
        .put('/api/users/999999')
        .send({
          full_name: 'Test',
        })
        .expect(404);
    });
  });

  describe('/api/users/:id (DELETE)', () => {
    it('should soft delete user successfully', () => {
      if (createdUserId) {
        return request(app.getHttpServer())
          .delete(`/api/users/${createdUserId}`)
          .expect(200)
          .then((response) => {
            expect(response.body).toHaveProperty('message');
            expect(response.body.message).toBe('User deleted successfully');
          });
      }
    });

    it('should return 404 for non-existent user', () => {
      return request(app.getHttpServer())
        .delete('/api/users/999999')
        .expect(404);
    });
  });
});
