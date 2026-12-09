# BloodSheba

**Connecting Donors. Saving Lives.**

BloodSheba is a smart blood donation, donor discovery, emergency response and blood bank
management platform. It connects donors, patients and families, hospitals and blood banks,
university clubs, NGOs, and verification officers.

> Status: **Phase 1 — Architecture & database foundation.** No HTTP API or UI yet.

## Repository layout

```
bloodsheba/
├── doc/                  Product spec, architecture and database documentation
├── packages/
│   └── shared/           Domain constants & types shared by server and (later) frontend
├── server/               Node.js + Express + TypeScript API (modular monolith)
│   └── src/
│       ├── config/       Environment validation & typed config
│       ├── database/     Sequelize connection, migrations, seeders, CLI
│       └── modules/      One folder per business domain (models now, services/routes later)
├── docker-compose.yml    MySQL 8, Redis 7, MinIO for local development
└── .env.example          Template for docker-compose variables
```

`frontend/` (React + Vite) is added in Phase 5.

## Prerequisites

- Node.js 20.11+ and npm 10+
- Either Docker (recommended) **or** a local MySQL 8.0+ server

## Getting started

```bash
# 1. Install all workspaces (also builds @bloodsheba/shared)
npm install

# 2. Start infrastructure (skip if you use a local MySQL)
cp .env.example .env
docker compose up -d

# 3. Configure the server
cp server/.env.example server/.env   # then edit the values

# 4. Create schema and seed reference data
npm run db:migrate
npm run db:seed

# 5. Run tests
npm test
```

## Database commands

| Command | Description |
| --- | --- |
| `npm run db:migrate` | Apply all pending migrations |
| `npm run db:rollback` | Revert the last migration (`-- --to 0` reverts all) |
| `npm run db:seed` | Run reference + admin seeders (idempotent) |
| `npm run db:seed -- --demo` | Also insert clearly-labelled demo data (development only) |
| `npm run db:reset` | Revert everything, migrate, and seed (development/test only) |

## Documentation

- [Architecture overview](doc/architecture.md)
- [Database schema](doc/database.md)

## Security

Never commit `.env` files, keys or credentials. Only `*.env.example` templates are tracked.
