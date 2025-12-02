# User Management Service - NestJS Backend Assessment

[![NestJS](https://img.shields.io/badge/NestJS-11.x-E0234E?logo=nestjs)](https://nestjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-336791?logo=postgresql)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-7.x-DC382D?logo=redis)](https://redis.io/)

Production-ready User Management Service built with **NestJS**, **TypeORM**, **PostgreSQL Stored Procedures**, **Redis Caching**, and comprehensive **Swagger Documentation**.

---

## 📋 Table of Contents

- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Architecture](#-architecture)
- [Database Schema](#-database-schema)
- [Setup & Installation](#-setup--installation)
  - [Prerequisites](#prerequisites)
  - [Local Development](#local-development)
- [API Documentation](#-api-documentation)
- [Dynamic Response Projection](#-dynamic-response-projection)
- [Redis Caching Strategy](#-redis-caching-strategy)
- [Testing](#-testing)
- [Project Structure](#-project-structure)
- [Scripts](#-scripts)

---

## ✨ Features

- ✅ **CRUD Operations** via PostgreSQL Stored Procedures
- ✅ **Dynamic Response Projection** (includeAddress, includeRoles)
- ✅ **Redis Caching** with smart invalidation (60s TTL)
- ✅ **Soft Delete** functionality
- ✅ **Pagination** support
- ✅ **Swagger/OpenAPI** documentation
- ✅ **Input Validation** with class-validator
- ✅ **Unit & E2E Tests** with Jest
- ✅ **TypeORM Migrations** for database versioning
- ✅ **Production-ready** architecture

---

## 🛠 Tech Stack

| Component | Technology | Version |
|-----------|-----------|---------|
| **Framework** | NestJS | 11.x |
| **Language** | TypeScript | 5.x |
| **Database** | PostgreSQL | 15 |
| **ORM** | TypeORM | 0.3.x |
| **Cache** | Redis (ioredis) | 7.x |
| **Documentation** | Swagger/OpenAPI | 11.x |
| **Testing** | Jest + Supertest | 29.x |
| **Validation** | class-validator | 0.14.x |

---

## 🏗 Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     NestJS Application                       │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │              │    │              │    │              │  │
│  │  Controller  │───▶│   Service    │───▶│    Redis     │  │
│  │   (REST)     │    │   (Logic)    │    │   (Cache)    │  │
│  │              │    │              │    │              │  │
│  └──────────────┘    └──────────────┘    └──────────────┘  │
│         │                    │                               │
│         │                    ▼                               │
│         │           ┌──────────────┐                        │
│         │           │              │                        │
│         └──────────▶│  PostgreSQL  │                        │
│                     │   Stored     │                        │
│                     │  Procedures  │                        │
│                     │              │                        │
│                     └──────────────┘                        │
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

### Design Principles

1. **Stored Procedures First**: All database operations use stored procedures for:
   - Better performance
   - Centralized business logic
   - Enhanced security
   - Database-level validation

2. **Caching Strategy**: 
   - Read-through cache pattern
   - Automatic cache invalidation on updates/deletes
   - Per-query cache keys for dynamic responses

3. **Clean Architecture**:
   - Separation of concerns (Controller → Service → Repository)
   - DTOs for validation
   - Entity-based data modeling

---

## 🗄 Database Schema

### Tables

#### **users**
| Column | Type | Constraints |
|--------|------|-------------|
| id | BIGSERIAL | PRIMARY KEY |
| full_name | VARCHAR(150) | NOT NULL |
| email | VARCHAR(100) | NOT NULL, UNIQUE |
| phone | VARCHAR(20) | NULLABLE |
| created_at | TIMESTAMP | AUTO |
| updated_at | TIMESTAMP | AUTO |
| deleted_at | TIMESTAMP | NULLABLE (Soft Delete) |

#### **addresses**
| Column | Type | Constraints |
|--------|------|-------------|
| id | BIGSERIAL | PRIMARY KEY |
| user_id | BIGINT | FOREIGN KEY → users(id) |
| street | VARCHAR(255) | NULLABLE |
| city | VARCHAR(100) | NULLABLE |
| postal_code | VARCHAR(20) | NULLABLE |

#### **roles**
| Column | Type | Constraints |
|--------|------|-------------|
| id | BIGSERIAL | PRIMARY KEY |
| name | VARCHAR(50) | NOT NULL, UNIQUE |

#### **user_roles** (Many-to-Many)
| Column | Type | Constraints |
|--------|------|-------------|
| user_id | BIGINT | FOREIGN KEY → users(id) |
| role_id | BIGINT | FOREIGN KEY → roles(id) |

### Stored Procedures

| Procedure/Function | Purpose |
|-------------------|---------|
| `sp_create_user()` | Create new user with address and roles |
| `sp_get_user_by_id()` | Get user with conditional fields |
| `sp_get_users_paginated()` | Get paginated user list |
| `sp_update_user()` | Update user information |
| `sp_soft_delete_user()` | Soft delete user |

---

### Prerequisites

- **Node.js**: 16.x or higher (Recommended: 18+)
- **PostgreSQL**: 15 or higher (installed locally)
- **Redis**: 7.x or higher (installed locally)

### Local Development

#### 1. Clone and Install

```bash
cd d:/Kubbil/Pribadi/test-kerja/ogya
npm install
```

#### 2. Configure Environment

Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Update `.env` with your database credentials:
```env
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=your_password
DB_DATABASE=user_management
REDIS_HOST=localhost
REDIS_PORT=6379
```

#### 3. Setup Database

Create the database and run migrations:
```bash
# Create database
psql -U postgres -c "CREATE DATABASE user_management;"

# Run TypeORM Migrations
npm run migration:run
```

#### 4. Start Redis

```bash
# If not already running
redis-server
```

#### 5. Run Application

```bash
# Development mode with hot-reload
npm run start:dev

# Production mode
npm run build
npm run start:prod
```

Application will be available at:
- **API**: http://localhost:3000/api
- **Swagger**: http://localhost:3000/api/docs

---

## 📚 API Documentation

### Swagger UI

Once running, access interactive API documentation at:
- **Local**: http://localhost:3000/api/docs
- **Docker**: http://localhost:3000/api/docs

### Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/users` | Create new user |
| `GET` | `/api/users` | Get paginated users |
| `GET` | `/api/users/:id` | Get user by ID (with dynamic fields) |
| `PUT` | `/api/users/:id` | Update user |
| `DELETE` | `/api/users/:id` | Soft delete user |

---

## 🎯 Dynamic Response Projection

### Query Parameters

Control response fields using query parameters:

| Parameter | Type | Description |
|-----------|------|-------------|
| `includeAddress` | boolean | Include address object |
| `includeRoles` | boolean | Include roles array |

### Examples

#### Basic Response
```bash
GET /api/users/1
```
```json
{
  "id": 1,
  "full_name": "John Doe",
  "email": "john@example.com",
  "phone": "+62812345678",
  "created_at": "2024-01-01T00:00:00.000Z",
  "updated_at": "2024-01-01T00:00:00.000Z"
}
```

#### With Address
```bash
GET /api/users/1?includeAddress=true
```
```json
{
  "id": 1,
  "full_name": "John Doe",
  "email": "john@example.com",
  "address": {
    "street": "Jl. Sudirman No. 123",
    "city": "Bandung",
    "postal_code": "40111"
  }
}
```

#### With Address & Roles
```bash
GET /api/users/1?includeAddress=true&includeRoles=true
```
```json
{
  "id": 1,
  "full_name": "John Doe",
  "email": "john@example.com",
  "address": {
    "street": "Jl. Sudirman No. 123",
    "city": "Bandung",
    "postal_code": "40111"
  },
  "roles": ["admin", "editor"]
}
```

---

## 🔄 Redis Caching Strategy

### Cache Key Format

```
USER_DETAIL:{id}:A{includeAddress}:R{includeRoles}
```

**Examples:**
- `USER_DETAIL:1:A0:R0` - Basic user info
- `USER_DETAIL:1:A1:R0` - User with address
- `USER_DETAIL:1:A0:R1` - User with roles
- `USER_DETAIL:1:A1:R1` - User with address and roles

### Cache Behavior

| Operation | Cache Action | TTL |
|-----------|-------------|-----|
| **GET /users/:id** | Read-through cache | 60s |
| **POST /users** | No cache | - |
| **PUT /users/:id** | Invalidate all keys for user | - |
| **DELETE /users/:id** | Invalidate all keys for user | - |

### Invalidation Pattern

When updating or deleting a user, ALL cache variations are cleared:
```
USER_DETAIL:{id}:* → Deletes all 4 possible combinations
```

---

## 🧪 Testing

### Unit Tests

```bash
# Run all unit tests
npm test

# Watch mode
npm run test:watch

# Coverage report
npm run test:cov
```

**Coverage Target**: > 50%

### E2E Tests

```bash
# Run E2E tests
npm run test:e2e
```

**Note**: E2E tests require PostgreSQL and Redis to be running.

### Test Structure

```
src/
  └── users/
      └── users.service.spec.ts  (Unit tests)
test/
  └── users.e2e-spec.ts          (E2E tests)
```

---

## 📁 Project Structure

```
ogya/
├── src/
│   ├── main.ts                    # Application entry point
│   ├── app.module.ts              # Root module
│   ├── redis/
│   │   ├── redis.module.ts        # Redis module
│   │   └── redis.service.ts       # Redis operations
│   └── users/
│       ├── dto/                   # Data Transfer Objects
│       │   ├── create-user.dto.ts
│       │   ├── update-user.dto.ts
│       │   ├── get-user-query.dto.ts
│       │   └── pagination-query.dto.ts
│       ├── entities/              # TypeORM entities
│       │   ├── user.entity.ts
│       │   ├── address.entity.ts
│       │   └── role.entity.ts
│       ├── users.controller.ts    # REST endpoints
│       ├── users.service.ts       # Business logic
│       ├── users.module.ts        # Users module
│       └── users.service.spec.ts  # Unit tests
├── test/
│   ├── users.e2e-spec.ts          # E2E tests
│   └── jest-e2e.json              # E2E Jest config
├── database/
│   └── schema.sql                 # Legacy SQL (use migrations instead)
├── .env.example                   # Environment template
├── package.json                   # Dependencies & scripts
├── tsconfig.json                  # TypeScript config
└── README.md                      # This file
```

---

## 📜 Scripts

| Command | Description |
|---------|-------------|
| `npm run build` | Build production bundle |
| `npm run start` | Start application |
| `npm run start:dev` | Start with hot-reload |
| `npm run start:prod` | Start production build |
| `npm test` | Run unit tests |
| `npm run test:cov` | Generate coverage report |
| `npm run test:e2e` | Run E2E tests |
| `npm run lint` | Lint code |
| `npm run format` | Format code with Prettier |
| `npm run migration:run` | Run TypeORM migrations |
| `npm run migration:revert` | Revert last migration |
| `npm run migration:generate` | Generate new migration |

---

## 🎓 Assessment Compliance

### ✅ Completed Requirements

| Requirement | Status | Implementation |
|------------|--------|----------------|
| NestJS Framework | ✅ | Version 11.x |
| TypeORM | ✅ | With PostgreSQL driver |
| SQL Database | ✅ | PostgreSQL 15 |
| Stored Procedures | ✅ | All CRUD operations |
| Redis Caching | ✅ | With smart invalidation |
| Swagger Documentation | ✅ | Full API docs at `/api/docs` |
| Dynamic Response | ✅ | Query-based projection |
| Soft Delete | ✅ | Via `deleted_at` column |
| Pagination | ✅ | With metadata |
| Unit Tests | ✅ | > 50% coverage |
| **Bonus**: TypeORM Migrations | ✅ | Database versioning |
| **Bonus**: E2E Tests | ✅ | Comprehensive scenarios |
| **Bonus**: Production-ready | ✅ | Error handling, logging, validation |

---

## 🔧 Troubleshooting

### Database Connection Issues

```bash
# Check PostgreSQL is running
psql -U postgres -l

# Verify connection
psql -U postgres -d user_management -c "SELECT 1;"
```

### Redis Connection Issues

```bash
# Check Redis is running
redis-cli ping

# Expected output: PONG
```

### Port Already in Use

```bash
# Change ports in .env
PORT=3001
DB_PORT=5433
REDIS_PORT=6380
```

---

## 📞 Contact & Support

**Developed by**: Backend Engineering Candidate  
**Version**: 1.0.0  
**License**: MIT

---

## 🌟 Key Highlights for Evaluators

1. **100% Stored Procedures**: Every database operation uses stored procedures
2. **Smart Caching**: Unique cache keys per query combination
3. **Production-Ready**: Comprehensive error handling, logging, and validation
4. **Clean Architecture**: Modular, testable, maintainable code
5. **TypeORM Migrations**: Database versioning and schema management
6. **Extensive Documentation**: Swagger + README + Code comments
7. **High Test Coverage**: Unit + E2E tests with >50% coverage

---

**Thank you for reviewing this submission! 🚀**

