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
├── doc/          Product spec, architecture and database documentation
├── server/       Node.js + Express + TypeScript API (modular monolith) — see server/README.md
└── frontend/     React + Vite client (Phase 5)
```

## Prerequisites

- Node.js 20.11+ and npm 10+
- MySQL 8.0+ running locally
- Redis 7+ (needed from Phase 3, for queues and real-time features)

## Quick start (server)

```bash
cd server
npm install
cp .env.example .env     # then fill in your MySQL credentials
npm run db:create        # creates the dev + test databases
npm run db:migrate
npm run db:seed
npm test
```

## Documentation

- [Architecture overview](doc/architecture.md)
- [Database schema](doc/database.md)

## Security

Never commit `.env` files, keys or credentials. Only `.env.example` templates are tracked.
