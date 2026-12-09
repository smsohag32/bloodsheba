# BloodSheba

**Connecting Donors. Saving Lives.**

BloodSheba is a smart blood donation, donor discovery, emergency response and blood bank
management platform. It connects donors, patients and families, hospitals and blood banks,
university clubs, NGOs, and verification officers.

> Status: **Phase 1 — Architecture & database foundation.** No HTTP API or UI yet.

## Repository layout

The frontend and server are **separate, standalone projects**, each with its own
`package.json`, dependencies and scripts.

```
bloodsheba/
├── doc/                 Product spec, architecture and database documentation
├── server/              Node.js + Express + TypeScript API (modular monolith) — see server/README.md
├── frontend/            React + Vite client (Phase 5)
├── docker/              Docker init scripts (MySQL test database)
├── docker-compose.yml   Local infrastructure: MySQL 8, Redis 7, MinIO
└── .env.example         Variables for docker-compose
```

## Prerequisites

- Node.js 20.11+ and npm 10+
- **Either** Docker (recommended) **or** native installs of MySQL 8.0+ and Redis 7+
  (Redis is needed from Phase 3, for queues and real-time features)

## Infrastructure with Docker

```bash
cp .env.example .env     # set strong passwords
docker compose up -d     # MySQL :3306, Redis :6379, MinIO :9000 (console :9001)
```

The MySQL container also creates `bloodsheba_test` for the integration tests.
Without Docker, point `server/.env` at your local MySQL and run `npm run db:create`.

## Quick start (server)

```bash
cd server
npm install
cp .env.example .env     # then fill in your MySQL credentials
npm run db:create        # creates dev + test databases (no-op if they exist)
npm run db:migrate
npm run db:seed
npm test
```

## Documentation

- [Architecture overview](doc/architecture.md)
- [Database schema](doc/database.md)

## Security

Never commit `.env` files, keys or credentials. Only `.env.example` templates are tracked.
