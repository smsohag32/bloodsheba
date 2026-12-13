# BloodSheba

**Connecting Donors. Saving Lives.**

![Status](https://img.shields.io/badge/status-Phase%203%20Complete-brightgreen)
![Node.js](https://img.shields.io/badge/node-%3E%3D20.11-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.4-4479A1?logo=mysql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-7.4-DC382D?logo=redis&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

BloodSheba is an open-source **smart blood donation, donor discovery, emergency response, and blood bank management platform**. It replaces fragmented social media posts and outdated contact lists with a trusted, privacy-preserving digital network connecting donors, patients, hospitals, university blood clubs, NGOs, and verification officers.

> **Current Status:** **Phase 3 Complete** — Donor search, blood compatibility engine, geospatial radius queries, eligibility/cooldown tracking, Emergency SOS API, BullMQ escalation & cooldown workers, and Socket.io masked chat are implemented and tested. Ready for **Phase 4 — Hospital & Organization Modules**.

---

## Why BloodSheba?

Finding verified, eligible blood donors during medical emergencies is often slow and unreliable. BloodSheba addresses this by providing:

- **Smart Donor Discovery** — Search by blood group, blood component (Whole Blood, Packed RBC, Platelets, Plasma), administrative location (Division, District, Upazila), or GPS radius (`5km`, `10km`, `25km`, `50km`) with availability and eligibility filters.
- **Blood Compatibility Engine** — Component-specific donor/recipient compatibility matching when exact matches are unavailable.
- **Privacy-First Architecture** — Approximate/anonymized map locations instead of exact home coordinates, masked phone numbers by default, and contact reveal only after explicit donor acceptance.
- **Donation Lifecycle & Eligibility** — Automated donation history tracking, cooldown period enforcement, digital QR donor IDs, and downloadable donation certificates.
- **Emergency SOS & Real-Time Coordination** — Live donor response tracking, ETA updates, multi-tier escalation queues, and secure masked chat via Socket.io.
- **Hospital & Blood Bank Inventory** — Unit-level stock tracking, expiry monitoring, and inter-hospital stock transfers.
- **University Clubs, NGOs & Blood Camps** — Donor rosters, CSV/Excel bulk import, campaign management, and QR-based event check-ins.
- **Trust, Moderation & Auditability** — Document-backed donor verification, abuse reporting, role-based access control (RBAC), and immutable audit logs.

---

## User Roles

| Role | Key Capabilities |
| :--- | :--- |
| **Donor** | Manage profile & availability, receive/respond to emergency requests, track eligibility & history, access digital donor ID & certificates |
| **Requester / Patient / Family** | Search eligible donors, create emergency SOS requests, upload prescriptions, track donor responses & ETA, confirm donation completion |
| **Hospital / Blood Bank Manager** | Manage blood inventory & expiry dates, verify completed donations, coordinate stock transfers, view inventory analytics |
| **Organization / Club Admin** | Manage club/NGO profiles, maintain & bulk-import donor rosters, organize blood camps with QR check-in |
| **Moderator / Verification Officer** | Review verification documents, handle reported profiles, suspend fraudulent accounts |
| **Super Admin** | Manage users, roles, hospitals, organizations, notification providers, feature flags, and system audit logs |

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Node.js 20+, Express.js, TypeScript, Modular Monolith, REST API (`/api/v1`), Zod, Vitest |
| **Database** | MySQL 8.4 (Spatial Data & Composite Indexes), Sequelize ORM, Umzug Migrations & Seeders |
| **Real-Time & Queues** | Socket.io (Redis Adapter), Redis 7.4, BullMQ |
| **Frontend** *(Phase 5)* | React, Vite, TypeScript, Tailwind CSS, shadcn/ui, Redux Toolkit & RTK Query, React Hook Form, Leaflet/OpenStreetMap, i18next (EN/BN) |
| **Storage & Files** | MinIO / AWS S3 (private buckets with presigned URLs), PDF & QR generation |
| **Infrastructure** | Docker & Docker Compose |

---

## Repository Layout

The backend and frontend are **separate, standalone projects**, each with its own `package.json`, dependencies, and scripts.

```text
bloodsheba/
├── doc/                   Product specification & design docs
├── server/                Node.js + TypeScript API & database layer (modular monolith)
│   ├── src/
│   │   ├── config/        Environment & runtime configuration
│   │   ├── database/      Sequelize connection, models, migrations, seeders, CLI
│   │   ├── modules/       Domain modules (users, donors, geo, requests, blood-banks,
│   │   │                  organizations, camps, chat, notifications, moderation, audit)
│   │   └── shared/        Shared domain constants & helpers
│   └── tests/             Unit and database integration tests (Vitest)
├── frontend/              React + Vite web client (scaffolded in Phase 5)
├── docker/                Docker initialization scripts (creates test database)
├── docker-compose.yml     Local infrastructure: MySQL 8.4, Redis 7.4, MinIO
└── .env.example           Environment template for Docker Compose
```

---

## Getting Started

### Prerequisites

- **Node.js** `20.11+` (see `.nvmrc`) and **npm** `10+`
- **Docker** & **Docker Compose** *(recommended)* — or native **MySQL 8.0+** and **Redis 7+**

### 1. Start Local Infrastructure (Docker)

```bash
cp .env.example .env
# Edit .env and set strong passwords for MySQL, Redis, and MinIO

docker compose up -d
```

This starts:
- **MySQL 8.4** on port `3306` (automatically initializes `bloodsheba` and `bloodsheba_test`)
- **Redis 7.4** on port `6379` (configured with `noeviction` for BullMQ reliability)
- **MinIO** API on port `9000` and Web Console on port `9001` (with a private `bloodsheba-private` bucket)

> Without Docker, point `server/.env` to your local MySQL instance and run `npm run db:create`.

### 2. Set Up the Server

```bash
cd server
npm install
cp .env.example .env
# Fill in your MySQL credentials in server/.env

npm run db:create     # Creates dev & test databases (no-op if they already exist)
npm run db:migrate    # Runs all Umzug migrations
npm run db:seed       # Seeds Bangladesh geo data (divisions/districts/upazilas) & initial records
npm test              # Runs unit tests
```

---

## Server Scripts

Run these commands from inside `server/`:

| Command | Description |
| :--- | :--- |
| `npm run build` | Compile TypeScript production build |
| `npm run typecheck` | Run strict TypeScript type checking (`tsc --noEmit`) |
| `npm test` | Run unit tests (Vitest) |
| `npm run test:db` | Run database integration tests against `bloodsheba_test` |
| `npm run test:all` | Run both unit and database test suites |
| `npm run db:create` | Create development and test MySQL databases |
| `npm run db:migrate` | Apply pending database migrations |
| `npm run db:rollback` | Roll back the last migration |
| `npm run db:status` | Show executed and pending migrations |
| `npm run db:seed` | Run database seeders |
| `npm run db:reset` | Reset database state |

---

## Development Roadmap

BloodSheba is being built incrementally in 7 phases:

- [x] **Phase 1 — Architecture & Project Foundation**: Repository layout, Docker Compose, Sequelize models, migrations, Bangladesh geo seeders, indexes, schema docs, and DB tests.
- [x] **Phase 2 — Backend Foundation & Authentication**: Express bootstrap, `/api/v1`, Zod validation, JWT + rotating refresh tokens, OTP abstraction, RBAC, Swagger/OpenAPI, health checks.
- [x] **Phase 3 — Core Business Engines**: Donor search, blood compatibility engine, geospatial radius queries, eligibility/cooldown engine, Emergency SOS, BullMQ workers, Socket.io & masked chat.
- [ ] **Phase 4 — Hospital & Organization Modules**: Blood inventory & expiry management, stock transfers, club portals, CSV bulk import, blood camps, QR check-in, PDF certificates.
- [ ] **Phase 5 — Frontend Foundation & Main UX**: React + Vite + Tailwind + shadcn/ui, auth, donor search, interactive map, SOS wizard, digital donor card, English & Bengali (`i18next`), PWA.
- [ ] **Phase 6 — Role Dashboards & Advanced UI**: Dashboards for Donors, Requesters, Hospitals, Clubs/NGOs, Moderators, and Super Admins, real-time chat UI, dark mode, accessibility.
- [ ] **Phase 7 — Testing, Optimization & Production Readiness**: E2E & integration tests, security & authorization audit, query tuning, production Docker deployment.

---

## Contributing

Contributions are welcome! BloodSheba is an open-source community project aimed at making blood donation faster, safer, and more accessible.

1. **Fork** the repository and create a feature branch (`git checkout -b feat/your-feature`).
2. **Follow project conventions**: strict TypeScript, clean modular boundaries, and matching tests.
3. **Verify before opening a PR**:
   ```bash
   cd server
   npm run typecheck
   npm run test:all
   ```
4. **Open a Pull Request** with a clear description of what changed and why.

---

## Security & Medical Disclaimer

- **Secrets:** Never commit `.env` files, private keys, or credentials. Only `.env.example` templates are tracked in Git.
- **Privacy:** Exact donor home addresses/coordinates and phone numbers must never be exposed publicly.
- **Medical Disclaimer:** Automated blood group compatibility matching in BloodSheba is for donor discovery only and is **never** a substitute for clinical blood typing, crossmatching, or hospital medical approval.

---

## License

This project is open source. Add a `LICENSE` file (for example, MIT or Apache-2.0) to the repository root before public release.
