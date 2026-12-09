# BloodSheba Database Schema

This document describes the relational schema managed by Umzug migrations under `server/src/database/migrations/` and mapped by Sequelize models under `server/src/modules/`.

## Design Rules

- **Migrations own the schema.** Never call `sequelize.sync()` in any environment.
- **Strict naming.** All tables and columns use `snake_case`, UTF-8 (`utf8mb4`), and InnoDB.
- **Soft deletion (`deleted_at`).** Core entities (`users`, `donor_profiles`, `organizations`, `blood_banks`, `blood_requests`, `blood_camps`) use paranoid soft deletes so historical records stay referentially intact.
- **Immutability.** `audit_logs` enforces append-only behavior at the database layer via `BEFORE UPDATE` and `BEFORE DELETE` triggers.
- **Privacy boundaries.** Exact donor coordinates (`donor_profiles.location`), `address_line`, `date_of_birth`, `weight_kg`, and `users.password_hash` must never be serialized to public API responses.

## Table Overview

| Domain | Table | Purpose |
| :--- | :--- | :--- |
| Geography | `divisions`, `districts`, `upazilas` | Bangladesh administrative hierarchy (EN + BN names) |
| Identity | `users` | Platform accounts, verification timestamps, platform role (`user`, `moderator`, `super_admin`) |
| Donors | `donor_profiles` | 1:1 donor capability, blood group, spatial `POINT`, availability, eligibility & cooldown |
| Donors | `donation_logs` | Verified/pending donation history linked to requests, camps, or blood banks |
| Organizations | `organizations` | University clubs, NGOs, volunteer groups, hospitals, and blood banks |
| Organizations | `organization_members` | Contextual roles (`owner`, `admin`, `manager`, `coordinator`, `member`) and club endorsements |
| Blood Banks | `blood_banks` | Physical hospital/blood bank facilities with spatial `POINT` coordinates |
| Blood Banks | `blood_inventory` | Unit-level stock with collection/expiry dates for FEFO handling |
| Emergency SOS | `blood_requests` | Patient requests, urgency, hospital coordinates, escalation state |
| Emergency SOS | `request_responses` | Per-donor response lifecycle (`notified` -> `accepted` -> `on_the_way` -> `at_hospital` -> `donated`) |
| Campaigns | `blood_camps` | Scheduled blood donation campaigns hosted by organizations |
| Campaigns | `camp_registrations` | Donor sign-ups, QR check-in tokens, and attendance state |
| Messaging | `chat_messages` | Request-response scoped masked chat messages |
| Notifications | `notification_logs` | Delivery log across SMS, push, web push, WhatsApp, email, and in-app channels |
| Moderation | `reports` | Abuse, fake number, and scam reports with assignment and resolution tracking |
| Audit | `audit_logs` | Append-only administrative audit trail (no FK on `actor_id` by design) |

## Key Relationships

```text
divisions 1──* districts 1──* upazilas
users 1──1 donor_profiles
users 1──* donation_logs
users 1──* organization_members *──1 organizations
organizations 1──* blood_banks 1──* blood_inventory
users 1──* blood_requests 1──* request_responses 1──* chat_messages
organizations 1──* blood_camps 1──* camp_registrations
```

Foreign key rules:
- `RESTRICT` on geographic references and historical ledgers (`donation_logs`, `blood_inventory`, `blood_requests`, `blood_banks`, `blood_camps`) to prevent accidental history loss.
- `CASCADE` on owned dependent records (`donor_profiles`, `organization_members`, `request_responses`, `camp_registrations`, `chat_messages`).
- `SET NULL` on optional actor or reference links (`verified_by_id`, `endorsed_by_id`, `sender_id`, `upazila_id`).

## Indexing Strategy

- **Spatial indexes (`SRID 4326`)** on `donor_profiles.location`, `blood_banks.location`, and `blood_requests.location` for radius discovery.
- **Composite search indexes** on `(blood_group, is_available, eligibility_status, district_id)` for fast donor filtering and `(blood_bank_id, blood_group, component, status, expires_at)` for FEFO stock lookups.
- **Uniqueness constraints** on `users.uuid`, `users.phone`, `users.email`, `organizations.slug`, `(organization_id, user_id)`, and `(request_id, donor_id)`.

## Seeders

Run via `npm run db:seed` inside `server/`:
1. `geo.seeder.ts` — Seeds Bangladesh divisions, districts, and upazilas.
2. `admin.seeder.ts` — Seeds the initial super admin when `SEED_ADMIN_PHONE` and `SEED_ADMIN_PASSWORD` are set.
3. `demo.seeder.ts` — Seeds development sample data outside production.
