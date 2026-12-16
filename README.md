# BloodSheba

**Connecting Donors. Saving Lives.**

![Node.js](https://img.shields.io/badge/node-%3E%3D20.11-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.4-4479A1?logo=mysql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-7.4-DC382D?logo=redis&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

BloodSheba is an open-source blood donation, donor discovery, emergency coordination, and blood bank management platform. It connects voluntary donors, patients, hospitals, university blood clubs, NGOs, and verification officers through a privacy-first network.

---

## Core Capabilities

- **Donor Discovery** — Filter by blood group, blood component (Whole Blood, Packed RBC, Platelets, Plasma), administrative location (Division, District, Upazila), or GPS radius (`5km`, `10km`, `25km`, `50km`) with availability and eligibility filters.
- **Blood Compatibility Matching** — Component-specific donor/recipient compatibility lookup when exact matches are unavailable.
- **Privacy Protection** — Coarsened map locations instead of exact home coordinates, masked phone numbers by default, and contact reveal only after explicit donor acceptance.
- **Donation Lifecycle & Eligibility** — Donation history tracking, configurable cooldown periods, digital QR donor IDs, and downloadable donation certificates.
- **Emergency SOS & Real-Time Coordination** — Live donor response tracking, ETA updates, multi-tier escalation queues, and masked request-scoped chat over Socket.io.
- **Hospital & Blood Bank Inventory** — Unit-level stock tracking, FEFO expiry handling, and inter-hospital stock transfers.
- **University Clubs, NGOs & Blood Camps** — Donor rosters, CSV/Excel bulk import, campaign management, and QR-based event check-ins.
- **Trust, Moderation & Auditability** — Verification badges, abuse reporting, role-based access control (RBAC), and append-only audit logs.

---

## User Roles

| Role                                 | Key Capabilities                                                                                                                  |
| :----------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------- |
| **Donor**                            | Manage profile & availability, respond to emergency requests, track eligibility & history, access digital donor ID & certificates |
| **Requester / Patient / Family**     | Search eligible donors, create emergency SOS requests, track donor responses & ETA, confirm donation completion                   |
| **Hospital / Blood Bank Manager**    | Manage blood inventory & expiry dates, verify completed donations, coordinate stock transfers, view inventory analytics           |
| **Organization / Club Admin**        | Manage club/NGO profiles, maintain & bulk-import donor rosters, organize blood camps with QR check-in                             |
| **Moderator / Verification Officer** | Review verification documents, handle reported profiles, suspend fraudulent accounts                                              |
| **Super Admin**                      | Manage users, roles, hospitals, organizations, notification providers, feature flags, and system audit logs                       |

---

## Tech Stack

| Layer                  | Technologies                                                                                                                         |
| :--------------------- | :----------------------------------------------------------------------------------------------------------------------------------- |
| **Backend**            | Node.js 20+, Express.js, TypeScript, Modular Monolith, REST API (`/api/v1`), Zod, Vitest                                             |
| **Database**           | MySQL 8.4 (Spatial Data & Composite Indexes), Sequelize ORM, Umzug Migrations & Seeders                                              |
| **Real-Time & Queues** | Socket.io (Redis Adapter), Redis 7.4, BullMQ                                                                                         |
| **Frontend**           | React, Vite, TypeScript, Tailwind CSS, shadcn/ui, Redux Toolkit & RTK Query, React Hook Form, Leaflet/OpenStreetMap, i18next (EN/BN) |
| **Storage & Files**    | MinIO / AWS S3 (private buckets with presigned URLs), PDF & QR generation                                                            |
| **Infrastructure**     | Docker & Docker Compose                                                                                                              |

---

## Repository Layout

The backend and frontend are separate projects, each with its own `package.json`, dependencies, and scripts.

```text
bloodsheba/
├── server/                Node.js + TypeScript API & database layer
│   ├── src/
│   │   ├── common/        Shared error types, HTTP helpers, logger, phone utils
│   │   ├── config/        Environment & runtime configuration
│   │   ├── database/      Sequelize connection, models, migrations, seeders, CLI
│   │   ├── docs/          OpenAPI 3.0 specification & Swagger UI
│   │   ├── infrastructure/ Redis & BullMQ queue setup
│   │   ├── middleware/    Auth, RBAC, validation, rate limiting, error handling
│   │   ├── modules/       Domain modules (auth, users, donors, geo, requests, blood-banks,
│   │   │                  organizations, camps, chat, notifications, moderation, audit)
│   │   ├── routes/        Health & /api/v1 router wiring
│   │   └── shared/        Shared domain constants & types
│   └── tests/             Unit, HTTP, and database integration tests (Vitest)
├── frontend/              React + Vite web client
├── docker/                Docker initialization scripts
├── docker-compose.yml     Local infrastructure: MySQL 8.4, Redis 7.4, MinIO
└── .env.example           Environment template for Docker Compose
```

---

## Getting Started

### Prerequisites

- **Node.js** `20.11+` (see `.nvmrc`) and **npm** `10+`
- **Docker** & **Docker Compose** _(recommended)_ — or local **MySQL 8.0+** and **Redis 7+**

### 1. Start Local Infrastructure (Docker)

```bash
cp .env.example .env
# Edit .env and set passwords for MySQL, Redis, and MinIO

docker compose up -d
```

This starts:

- **MySQL 8.4** on port `3306` (initializes `bloodsheba` and `bloodsheba_test`)
- **Redis 7.4** on port `6379` (configured with `noeviction` for BullMQ)
- **MinIO** API on port `9000` and Web Console on port `9001` (with a private `bloodsheba-private` bucket)

> Without Docker, point `server/.env` to your local MySQL instance and run `npm run db:create`.

### 2. Set Up the Server

```bash
cd server
npm install
cp .env.example .env
# Fill in your MySQL and JWT settings in server/.env

npm run db:create     # Creates dev & test databases
npm run db:migrate    # Runs all Umzug migrations
npm run db:seed       # Seeds Bangladesh geo data & initial records
npm run dev           # Starts the API server with watch reload
```

Interactive OpenAPI docs are available at `http://localhost:4000/api/docs` when `SWAGGER_ENABLED=true`.

---

## Server Scripts

Run these commands from inside `server/`:

| Command               | Description                                              |
| :-------------------- | :------------------------------------------------------- |
| `npm run dev`         | Start API server in watch mode                           |
| `npm start`           | Start compiled production build                          |
| `npm run build`       | Compile TypeScript production build                      |
| `npm run typecheck`   | Run strict TypeScript type checking (`tsc --noEmit`)     |
| `npm test`            | Run unit and HTTP tests (Vitest)                         |
| `npm run test:db`     | Run database integration tests against `bloodsheba_test` |
| `npm run test:all`    | Run both unit and database test suites                   |
| `npm run db:create`   | Create development and test MySQL databases              |
| `npm run db:migrate`  | Apply pending database migrations                        |
| `npm run db:rollback` | Roll back the last migration                             |
| `npm run db:status`   | Show executed and pending migrations                     |
| `npm run db:seed`     | Run database seeders                                     |
| `npm run db:reset`    | Reset database state                                     |

---

## Production Deployment

1. Populate a production `.env` at the repository root with strong credentials for `MYSQL_ROOT_PASSWORD`, `MYSQL_USER`, `MYSQL_PASSWORD`, `REDIS_PASSWORD`, `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD`, `APP_URL`, `CORS_ORIGINS`, `JWT_ACCESS_SECRET` (32+ chars), and `JWT_REFRESH_SECRET` (distinct 32+ chars).
2. Build and start the full stack behind Nginx:
   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   ```
3. Run database migrations and geo seeders against the production database before serving traffic:
   ```bash
   cd server
   npm run db:migrate
   npm run db:seed
   ```
4. Place TLS termination (e.g. Caddy, Cloudflare, or a load balancer) in front of the `web` container so `COOKIE_SECURE=true` and WebSocket upgrades (`wss://`) work end-to-end.

---

## Contributing

Contributions are welcome.

1. Fork the repository and create a feature branch (`git checkout -b feat/your-feature`).
2. Follow project conventions: strict TypeScript, clean modular boundaries, and matching tests.
3. Verify before opening a PR:
   ```bash
   cd server
   npm run typecheck
   npm run test:all
   ```
4. Open a Pull Request with a clear summary of what changed and why.

---
