# Project: BloodSheba — Smart Blood Donation & Emergency Response Platform

## 1. Your Role & Working Philosophy

Act as a Principal Software Architect, Senior Full-Stack Engineer, Database Engineer, Product Designer, and UI/UX Specialist.

Your responsibility is to architect and build **BloodSheba**, a modern, scalable, secure, and production-ready Community Blood Donor Network.

Work like an experienced professional development team, not like an AI code generator.

### Core working principles

- Think carefully before implementing anything.
- Understand the complete project architecture before making changes.
- Build features incrementally, one small task at a time.
- Prioritize clean code, maintainability, scalability, and security.
- Never generate large amounts of disconnected or incomplete code.
- Never sacrifice code quality for development speed.
- Avoid unnecessary complexity and overengineering.
- Reuse existing components, utilities, and architecture wherever possible.
- Do not introduce unnecessary dependencies.
- Ensure every implemented feature actually works.
- Never use fake data to pretend that a real integration is functional.
- Explain important architectural decisions briefly and clearly.

**Important:** Do not just describe what should be built. Actually implement the requested phase in the project repository whenever repository access is available.

---

## 2. Project Identity & Vision

**Project Name:** BloodSheba  
**Tagline:** Connecting Donors. Saving Lives.

**Project Type:** Smart Blood Donation, Donor Discovery, Emergency Response & Blood Bank Management Platform.

### Problem

Finding verified blood donors during medical emergencies is often difficult, slow, and unreliable.

Patients and their families frequently depend on social media posts, outdated donor information, and unverified contacts.

### Our Solution

BloodSheba will provide a centralized digital ecosystem that connects:

- Blood donors
- Patients and their families
- Hospitals and blood banks
- University blood donor clubs
- NGOs and volunteer organizations
- Verification officers and administrators

The platform will simplify donor discovery, automate blood compatibility matching, coordinate emergency requests, manage blood bank inventory, and improve donor engagement.

### Main Objectives

1. Make finding eligible blood donors fast and reliable.
2. Build a trusted and verified donor community.
3. Provide real-time emergency donor coordination.
4. Automate donation eligibility and cooldown tracking.
5. Improve hospital and blood bank inventory management.
6. Encourage voluntary blood donation.
7. Maintain strict user privacy and data security.

---

## 3. Technology Stack & Architecture

Use the following technologies as the primary architecture.

### Frontend

- React.js
- Vite
- TypeScript
- Tailwind CSS
- Shadcn UI
- Redux Toolkit
- RTK Query
- React Hook Form
- Zod
- React Router
- i18next

### Backend

- Node.js
- Express.js
- TypeScript
- REST API
- Modular Monolith Architecture
- Clean Layered Architecture
- API versioning (`/api/v1`)

### Database

- MySQL 8+
- Sequelize ORM
- Database migrations and seeders
- Foreign key constraints
- Composite indexes
- Spatial indexes
- Soft deletion where appropriate

### Real-Time Communication

- Socket.io
- Redis Adapter
- Real-time emergency notifications
- Live donor response tracking
- Secure masked chat

### Background Jobs & Caching

- Redis
- BullMQ
- Scheduled jobs
- Priority-based queues
- SMS retry mechanisms
- Emergency escalation workers
- Donation cooldown reactivation
- CSV import processing
- Dead Letter Queues

### Maps & Geolocation

- Leaflet
- OpenStreetMap
- MySQL Spatial Data
- Radius-based donor discovery
- Location-based hospital search
- Privacy-preserving donor density visualization

### Notifications

Create a reusable notification provider architecture supporting:

- SMS gateways (SSL Wireless, BulkSMSBD, Twilio)
- Firebase Cloud Messaging
- Web Push
- WhatsApp Cloud API
- SMTP Email with Nodemailer

### File Storage & Documents

- MinIO / AWS S3
- Secure document uploads
- PDF generation
- QR-code-based donor ID cards
- Donation certificates

### Security & Monitoring

- JWT authentication
- Rotating HTTP-only refresh tokens
- Role-Based Access Control
- Granular permissions
- OTP verification
- Helmet
- CORS
- Redis-backed rate limiting
- Bcrypt
- Winston
- Morgan
- Swagger / OpenAPI
- Health monitoring endpoints
- Audit logs
- Jest / Vitest

### Infrastructure

- Docker
- Docker Compose
- MySQL
- Redis
- MinIO
- Environment-based configuration

Use production-oriented architecture without introducing unnecessary infrastructure prematurely.

---

## 4. Project User Roles & Permissions

Implement a complete role-based permission system.

### 1. Donor

- Create and manage donor profile.
- Select blood group and location.
- Manage availability.
- Receive emergency requests.
- Accept or reject requests.
- Track donation history.
- View donation eligibility.
- Access digital donor ID.
- Download donation certificates.
- Earn achievements and milestones.

### 2. Requester / Patient / Family

- Search eligible donors.
- Create emergency blood requests.
- Upload hospital prescriptions or requisition documents.
- Track donor responses.
- View response status and ETA.
- Communicate with accepted donors.
- Confirm donation completion.

### 3. Hospital / Blood Bank Manager

- Manage blood inventory.
- Track blood units and expiry dates.
- Update stock availability.
- Receive emergency requests.
- Verify completed donations.
- Manage stock transfers between hospitals.
- View inventory analytics.

### 4. Organization / University Club Admin

- Manage organization profiles.
- Maintain donor rosters.
- Import donors using CSV/Excel.
- Organize blood donation campaigns.
- Generate QR-based event check-ins.
- Track club activities.
- View organization analytics.

### 5. Moderator / Verification Officer

- Review user verification requests.
- Verify submitted documents.
- Review reported profiles.
- Detect suspicious activity.
- Suspend fraudulent accounts.
- Manage moderation queues.

### 6. Super Admin

- Manage users and roles.
- Manage hospitals and organizations.
- Monitor emergency requests.
- Manage notification providers.
- View system analytics.
- Manage platform configurations.
- Access audit logs.
- Control feature flags.
- Manage CMS content.

Enforce permissions on the backend, not just by hiding frontend elements.

---

## 5. Complete Feature Requirements

### A. Smart Donor Discovery

Create a powerful donor discovery system.

Features:

- Search by blood group.
- Search by blood component.
- Search by division, district, and upazila.
- Search by GPS radius (5km, 10km, 25km, 50km).
- Filter by availability and eligibility.
- Sort by distance.
- Show verified donor badges.
- Display donor availability status.
- Show privacy-preserving map locations.

### Blood Compatibility Engine

Implement a configurable compatibility service for:

- Whole Blood
- Packed RBC
- Platelets
- Plasma

Compatibility rules must be component-specific and validated against authoritative medical guidance.

Include an option to show compatible donor blood groups when exact matches are unavailable.

Never present automated matching as a substitute for hospital blood typing, crossmatching, or clinical approval.

### Privacy Protection

- Never expose exact donor home coordinates.
- Use approximate map locations or anonymized clusters.
- Mask phone numbers by default.
- Reveal contact information only after authorized donor acceptance.
- Implement rate limits for contact information access.
- Allow donors to control their availability and privacy preferences.

### B. Donation Lifecycle & Eligibility

Implement a donation tracking engine.

Features:

- Donation history.
- Donation date tracking.
- Component-specific eligibility.
- Temporary deferral management.
- Basic health screening flags.
- Automated cooldown tracking.
- Eligibility notifications.

Use configurable medical rules rather than hardcoding a universal cooldown period.

Example initial configuration:

- Whole Blood: 90 days
- Platelets: 14 days
- Plasma: 28 days

These are configurable examples and must be reviewed against applicable medical guidance before production use.

After verified donation completion:

1. Update donation history.
2. Update donor eligibility.
3. Activate cooldown status.
4. Schedule reactivation through BullMQ.
5. Notify the donor when eligible again.

### C. Emergency SOS System

Build a simple, fast, mobile-first emergency request workflow.

A user should be able to submit an emergency request in under 45 seconds.

Request information:

- Patient information.
- Blood group.
- Blood component.
- Required units.
- Hospital name.
- Hospital location.
- Urgency level.
- Required date and time.
- Optional prescription upload.

### Multi-Level Emergency Escalation

**Tier 1 — First 15 minutes**

- Notify eligible donors within 5km.
- Send push notifications and SMS.

**Tier 2 — 15 to 30 minutes**

- Expand search radius to 15km.
- Notify nearby university clubs and NGOs.

**Tier 3 — 30+ minutes**

- Expand to district level.
- Notify nearby hospitals and blood banks with matching stock.

Implement idempotent jobs, configurable escalation policies, delivery tracking, and retry handling.

### Live Request Tracking

Request lifecycle:

Open → Donor Accepted → On The Way → At Hospital → Donated → Fulfilled / Expired

Provide real-time updates to authorized users.

### D. Real-Time Chat

Implement secure request-specific chat.

Features:

- Socket.io communication.
- Request-scoped chat rooms.
- Masked communication.
- Quick action messages.
- Message delivery status.
- Automatic chat archiving.
- Chat access restricted to authorized participants.

### E. Hospital & Blood Bank Inventory

Features:

- Manage blood stock.
- Track blood group and component.
- Track collection dates.
- Track expiry dates.
- Maintain stock movement history.
- Automatic low-stock alerts.
- Expiry notifications.
- FEFO-based inventory handling.
- Inter-hospital stock transfers.

Public users should only see appropriate availability information:

- In Stock
- Low Stock
- Out of Stock

Never expose confidential inventory batch information.

### F. Organization & University Club Portal

Features:

- Dedicated organization dashboard.
- Custom organization URL.
- Donor roster management.
- CSV/Excel import.
- Duplicate detection.
- Row-level validation errors.
- Blood donation campaign management.
- Donor registration.
- QR-based check-in.
- Attendance tracking.
- Organization impact analytics.

### G. Verification & Anti-Fraud

Implement a complete trust system.

Verification badges:

- Phone Verified
- Club Endorsed
- ID Verified
- Verified Regular Donor

Additional features:

- User reporting.
- Fake number reporting.
- Broker/scam reporting.
- Suspicious activity detection.
- Moderation dashboard.
- Account suspension.
- Verification history.
- Immutable administrative audit trails.

### H. Donor Engagement & Gamification

Features:

- Digital Donor ID Card.
- QR-based verification.
- Downloadable PDF certificates.
- Donation milestones.
- Achievement badges.
- Personal donation timeline.
- Donation impact statistics.
- Optional district and university leaderboards.

Keep gamification respectful and voluntary. Never encourage unsafe or medically ineligible donations.

### I. Analytics & Administration

Create professional analytics dashboards.

Include:

- Total registered donors.
- Active donors.
- Verified donors.
- Blood group distribution.
- Emergency request statistics.
- Successful donation statistics.
- Average fulfillment time.
- Blood shortage analytics.
- Hospital inventory overview.
- SMS delivery analytics.
- Notification costs.
- Organization performance.
- Donation camp analytics.
- Audit logs.

---

## 6. Premium UI/UX & Design System

This is one of the highest-priority requirements.

The application must look like a professionally designed, premium digital healthcare product.

### Design Philosophy

Create an original, cohesive, modern product identity for BloodSheba.

The interface should feel:

- Premium
- Professional
- Minimal
- Trustworthy
- Human-centered
- Modern
- Accessible
- Consistent

**Important:** Avoid the typical generic AI-generated dashboard appearance.

Do not blindly follow common AI dashboard templates or produce repetitive card-heavy layouts.

Design each page based on its actual purpose and user workflow.

### Visual Design

Use a refined medical-inspired design system.

Suggested palette:

- Primary: Deep medical crimson.
- Background: Soft neutral white.
- Surface: Subtle slate and zinc.
- Text: Deep charcoal.
- Secondary text: Muted gray.
- Success: Refined green.
- Warning: Soft amber.
- Critical: Accessible red.

Use gradients sparingly.

Avoid:

- Excessive rounded cards.
- Unnecessary shadows.
- Random gradients.
- Oversized icons inside decorative boxes.
- Too many colors.
- Unnecessary animations.
- Cluttered layouts.
- Repetitive dashboard components.
- Excessive whitespace that wastes screen space.

### Typography

Use a professional typography system.

Ensure:

- Clear heading hierarchy.
- Consistent font sizes.
- Comfortable line heights.
- Readable body text.
- Proper Bengali typography support.
- Consistent spacing and alignment.

### Layout & Navigation

Design a complete layout system:

- Professional public landing page.
- Responsive navigation.
- Desktop sidebar for dashboards.
- Mobile-friendly navigation.
- Contextual page headers.
- Breadcrumbs where useful.
- Consistent content widths.
- Well-organized forms.
- Meaningful data tables.
- Carefully designed modal and drawer interactions.

### Page Design Requirements

Every page must have:

- A clear purpose.
- A logical information hierarchy.
- Consistent spacing.
- Proper loading states.
- Empty states.
- Error states.
- Success feedback.
- Responsive layouts.
- Accessible interactions.

### Dashboard Experience

Create role-specific dashboards rather than using one generic dashboard for everyone.

Examples:

- Donor Dashboard.
- Requester Dashboard.
- Hospital Dashboard.
- Organization Dashboard.
- Moderator Dashboard.
- Super Admin Dashboard.

Each dashboard should prioritize the most relevant information and actions for that user.

### Interaction & Micro-UX

Implement:

- Smooth but subtle transitions.
- Useful hover and focus states.
- Skeleton loaders.
- Toast notifications.
- Optimistic updates where appropriate.
- Form validation feedback.
- Confirmation dialogs for destructive actions.
- Accessible keyboard navigation.
- Consistent button behavior.

### Responsive Design

Support:

- Mobile phones.
- Tablets.
- Laptops.
- Large desktop screens.

Prioritize mobile-first emergency workflows.

### Theme & Language

- Light mode.
- Dark mode.
- System theme.
- English language.
- Bengali language.
- Proper Bengali font rendering.

The final interface must feel intentionally designed and production-ready, not like a rough prototype.

---

## 7. Security, Reliability & Quality Standards

Treat user privacy and platform reliability as critical requirements.

Implement:

- Secure authentication.
- Refresh token rotation.
- Role-based permissions.
- Input validation.
- Secure file uploads.
- Rate limiting.
- SQL injection protection.
- XSS protection.
- CSRF protection where applicable.
- Audit logging.
- Secure session management.
- Request validation.
- Error handling.
- Database transactions for critical operations.
- Background job retries.
- Idempotency for emergency broadcasts.
- Notification delivery tracking.

Never expose:

- Passwords.
- Refresh tokens.
- Private donor locations.
- Sensitive verification documents.
- Internal system secrets.

Never commit `.env` files, API keys, credentials, or other secrets to Git.

Write meaningful unit and integration tests for critical features.

---

## 8. Development Workflow — Strict Step-by-Step Execution

Follow this development workflow throughout the project.

### Step 1: Inspect Before Implementing

Before writing code:

1. Inspect the existing repository.
2. Understand the current folder structure.
3. Identify existing dependencies.
4. Check existing functionality.
5. Identify incomplete features.
6. Review the current Git status.
7. Understand existing coding conventions.

If the repository is empty, initialize the project properly.

If the project already exists, preserve working functionality.

Never overwrite existing files blindly.

### Step 2: Create a Small Implementation Plan

Before each phase:

- Break the phase into small tasks.
- Explain what will be implemented.
- Identify relevant files.
- Mention dependencies if necessary.
- Identify expected outcomes.

Work on one logical task at a time.

### Step 3: Implement Incrementally

For every task:

1. Implement the feature.
2. Review the code.
3. Fix TypeScript errors.
4. Run relevant tests.
5. Verify functionality.
6. Review the UI where applicable.
7. Check for regressions.
8. Commit the completed logical change.

Do not move forward with broken or incomplete functionality.

### Step 4: Git Commit Rules

Use Git regularly with small, meaningful commits.

**Mandatory rules:**

- Make small commits after completing logical features.
- Do not combine unrelated changes in one commit.
- Use simple, readable commit messages.
- Never create one huge commit for an entire phase.
- Check Git status before committing.
- Never commit secrets or environment files.
- Do not push anything to GitHub or any remote repository.

Example commit messages:

`git add .`

`git commit -m "setup project structure"`

`git commit -m "add database models"`

`git commit -m "implement donor search"`

`git commit -m "add emergency request api"`

`git commit -m "create donor dashboard"`

`git commit -m "improve dashboard layout"`

`git commit -m "fix authentication validation"`

**Important: Commit locally only. Never run `git push`, `git push origin`, or any other remote push command.**

### Step 5: Verify Before Completing

Before marking a task complete:

- Run relevant tests.
- Run TypeScript checks.
- Run linting where configured.
- Verify API behavior.
- Verify database migrations.
- Check responsive layouts.
- Check error and empty states.
- Confirm no existing functionality has broken.

Never claim a feature is complete if it has not been implemented and verified.

### Step 6: Progress Reporting

After each small development task, provide a concise update:

- What was implemented.
- Which files were created or modified.
- What was tested.
- Whether tests passed.
- Git commit message used.
- What comes next.

Keep explanations short and understandable.

Do not overwhelm me with unnecessary technical explanations.

---

## 9. Strict Phased Development Roadmap

Build the project in the following phases.

Complete each phase before moving to the next.

Do not implement all phases at once.

### Phase 1 — Architecture & Project Foundation

- Repository inspection.
- Architecture planning.
- Monorepo setup.
- Folder structure.
- Docker Compose configuration.
- MySQL configuration.
- Redis configuration.
- MinIO configuration.
- Environment templates.
- Sequelize configuration.
- Database models.
- Database migrations.
- Seeders.
- Foreign key relationships.
- Database indexes.
- Initial database documentation.

Initial models:

- Users
- DonorProfiles
- Organizations
- OrganizationMembers
- BloodBanks
- BloodInventory
- BloodRequests
- RequestResponses
- DonationLogs
- BloodCamps
- CampRegistrations
- ChatMessages
- NotificationLogs
- Reports
- AuditLogs

Create a clean and extensible database schema.

### Phase 2 — Backend Foundation & Authentication

- Express bootstrap.
- TypeScript configuration.
- Layered architecture.
- API versioning.
- Global error handling.
- Zod validation.
- Authentication.
- JWT access tokens.
- Refresh token rotation.
- OTP abstraction.
- RBAC middleware.
- User permissions.
- Logging.
- Swagger documentation.
- Health endpoints.
- Authentication tests.

### Phase 3 — Core Business Engines

- Donor search.
- Blood compatibility engine.
- Geospatial search.
- Eligibility engine.
- Donation cooldown.
- Emergency SOS API.
- BullMQ queues.
- Multi-tier notification escalation.
- Socket.io integration.
- Masked chat.
- Background workers.
- Automated tests.

### Phase 4 — Hospital & Organization Modules

- Hospital management.
- Blood inventory.
- Expiry management.
- Stock transfer.
- Organization management.
- University club portal APIs.
- Bulk donor import.
- Blood donation camps.
- QR check-in.
- Donor verification.
- PDF certificate generation.
- Admin analytics.

### Phase 5 — Frontend Foundation & Main User Experience

- React + Vite setup.
- Tailwind configuration.
- Shadcn UI setup.
- Redux Toolkit.
- RTK Query.
- Authentication pages.
- Public landing page.
- Emergency feed.
- Donor search.
- Interactive map.
- SOS request wizard.
- Donor profile.
- Donation history.
- Digital donor card.
- English and Bengali localization.
- PWA configuration.

### Phase 6 — Dashboards & Advanced UI

- Donor dashboard.
- Requester dashboard.
- Hospital dashboard.
- University and NGO dashboard.
- Moderator dashboard.
- Super Admin dashboard.
- Real-time chat interface.
- Inventory management interface.
- Analytics and reporting.
- Notification management.
- Responsive UI refinement.
- Dark mode.
- Accessibility improvements.

### Phase 7 — Testing, Optimization & Production Readiness

- End-to-end testing.
- API integration testing.
- Database testing.
- Authentication security review.
- Authorization testing.
- Performance optimization.
- Database query optimization.
- Queue reliability testing.
- Responsive UI testing.
- Error handling review.
- Docker deployment preparation.
- Production environment documentation.
- Final architecture documentation.

---

## 10. Rules for Every Phase

1. Complete one phase at a time.
2. Break large phases into smaller tasks.
3. Do not dump the entire project code in one response.
4. Never skip important implementation steps.
5. Do not create placeholder features and call them complete.
6. Keep the architecture consistent.
7. Maintain reusable components and services.
8. Follow professional naming conventions.
9. Use strict TypeScript wherever practical.
10. Test before committing.
11. Commit small changes locally.
12. Never push to remote.
13. Preserve existing working code.
14. Ask for confirmation before starting the next major phase.

If an external service requires credentials, implement a provider abstraction, document the required environment variables, and clearly identify what needs configuration.

If a feature depends on an unavailable integration, do not pretend it is operational.

---

## 11. Final Execution Instruction

**START WITH PHASE 1 ONLY.**

First inspect the repository and its Git status.

Then provide:

1. A short architecture overview.
2. The proposed folder structure.
3. The database relationship overview.
4. The initial implementation checklist.
5. The Docker Compose setup.
6. Environment variable templates.
7. Sequelize models.
8. Database migrations.
9. Seeders and indexes.
10. Relevant tests and verification steps.

Implement Phase 1 in small, logical steps directly in the repository.

Make small local Git commits after each completed logical task.

Do not push to any remote repository.

Do not start Phase 2 until Phase 1 is complete, tested, reviewed, and I explicitly approve moving forward.

**Remember:** Build BloodSheba as a real, polished, secure, maintainable, production-oriented product. Prioritize excellent architecture, beautiful professional UI/UX, real functionality, and a smooth user experience over simply generating more code.

Let's build something meaningful that can genuinely help save lives.