# FestFlow — Campus Fest Event Manager

FestFlow is a full-stack web application for managing a 3-day college fest (15 events, solo and team registrations, capacity limits, schedule clash detection, live check-in, and AI assistants). It replaces scattered Google Forms and WhatsApp lists with one shared source of truth for both participants and organisers.

## Features

### Participant Workspace
- **Sign In & Duplicate-Free Account Creation** — Sign in with a campus email, user ID, or pick from the seeded roster. New participant accounts validate email format and block duplicate emails (case-insensitive) and duplicate name + department entries on both client and server.
- **Event Catalogue** — Search events or venues and filter by day (`12 Feb`, `13 Feb`, `14 Feb`), category (`Technical`, `Cultural`, `Workshop`, `Sports`, `Gaming`), and live seat availability.
- **Event Detail & Registration** — Register solo or assemble a team from valid participants with live capacity indicators, clash warnings, and unique Ticket ID confirmations (e.g., `TKT-1010`).
- **My Tickets** — View confirmed and cancelled registrations, check attendance status, and cancel tickets to free seats immediately.
- **FestBot** — Ask natural-language questions against live seat counts and schedules (e.g., *"Which technical events on 13 Feb still have seats?"*) and receive verified clash-free event suggestions based on active registrations.

### Organiser Workspace
- **Organiser Dashboard** — Track total booked seats, active tickets, check-in progress, and collected fees alongside a live **Capacity vs Booked Seats** bar chart and tabbed event/registration tables.
- **Create & Edit Events + AI Event Writer** — Add or update events (changes appear immediately in the participant catalogue) and draft editable event descriptions and social-media posts from 3–4 bullet points using Gemini.
- **CSV Import & Export** — Export registrations to a formula-safe CSV (`team_members` separated by `;`), import custom `events.csv` / `users.csv` / `registrations.csv` files, or reset to the seeded demo dataset.
- **Check-in Desk** — Mark attendance by Ticket ID with live ticket/seat counters and strict duplicate-scan blocking showing the original check-in timestamp.

## Enforced Business Rules

All core rules are validated authoritatively on the server:
1. **Capacity enforcement** — No registration is allowed once an event is full (or when remaining seats are fewer than the selected team size).
2. **Schedule clash prevention** — A participant (or any teammate in a team registration) cannot hold overlapping confirmed events on the same day.
3. **Team size & roster validation** — Team events respect minimum and maximum sizes, and every member must be a valid participant account (no organisers or duplicate IDs).
4. **Cancellation frees seats** — Cancelling a confirmed, unchecked-in ticket releases its seats immediately across the catalogue, dashboard, and FestBot.
5. **Single check-in per ticket** — A ticket can be checked in strictly once; re-scans are blocked with a clear error message.
6. **Role separation** — Participants cannot access organiser screens or API routes, and organisers cannot register as participants.

## Seeded Demo Data

On first launch, FestFlow initializes `data/festflow-store.json` with a clean dataset:
- **2 organisers:** `ORG01` (Dr. Ananya Rao), `ORG02` (Vikram Menon)
- **18 participants:** `P001`–`P018`
- **15 events:** `EV01`–`EV15` spanning **12–14 Feb 2027**
- **9 registrations:** `TKT-1001`–`TKT-1009`
  - **EV11 (Cloud 101 Workshop)** has capacity `5` and is already full (`5/5`) to demonstrate the capacity rule.
  - **P006 (Arjun Nair)** is registered in `EV01` (`12 Feb, 10:00–13:00`), which overlaps with `EV02` (`11:00–13:30`) to demonstrate clash detection.
  - **TKT-1008** is already checked in to demonstrate duplicate check-in blocking.

## Suggested Demo Flow

1. Sign in as a participant (e.g., **P006 — Arjun Nair** or **P001 — Riya Sharma**).
2. Filter the **Catalogue** by day, category, and seat availability.
3. Try registering for **EV11 (Cloud 101 Workshop)** → blocked because capacity is full (`5/5`).
4. Try registering for an overlapping event (e.g., **EV02** as `P006`, or **EV12** as `P001`) → blocked due to schedule clash.
5. Register successfully for a non-clashing open event and inspect the generated **Ticket ID** in **My Tickets**.
6. Ask **FestBot** which technical events on 13 Feb still have seats.
7. Sign out and sign in as an organiser (**ORG01 — Dr. Ananya Rao**).
8. Open **Dashboard → New Event**, generate copy with the **AI Event Writer**, and publish.
9. Open **Check-in Desk**, check in a ticket once, then check it in again to confirm the second scan is blocked.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, Recharts
- **Backend:** Express, Node.js, Zod validation, PapaParse (CSV), JSON file store (`data/festflow-store.json`)
- **AI:** `@google/genai` (Interactions API with `gemini-helium`, server-side only)

## Project Structure

```text
├── server.ts                  # Express server, auth middleware, REST API, Vite integration
├── server/
│   ├── seed.ts                # Default 2 organisers, 18 participants, 15 events, 9 tickets
│   ├── store.ts               # Persistent JSON store, business rules, CSV import/export
│   └── gemini.ts              # Server-side AI Event Writer & FestBot helpers
├── src/
│   ├── App.tsx                # Role-aware workspace shell (Participant & Organiser)
│   ├── types.ts               # Shared TypeScript interfaces
│   ├── lib/                   # API client, formatting helpers, category image map
│   └── components/
│       ├── RoleSelectView.tsx         # Sign in / Create account page
│       ├── CatalogueView.tsx          # Searchable, filterable event catalogue
│       ├── EventDetailView.tsx        # Event details & solo/team registration
│       ├── MyRegistrationsView.tsx    # Ticket list & cancellation
│       ├── FestBotView.tsx            # Live-data assistant & clash-free picks
│       ├── OrganiserDashboardView.tsx # KPIs, capacity chart, CSV import/export
│       ├── EventFormModal.tsx         # Create/edit event modal with AI writer
│       └── CheckInDeskView.tsx        # Single-scan check-in desk
├── .env.example
└── package.json
```

## Getting Started

### Prerequisites
- Node.js 22+
- npm
- A Gemini API key (required for **AI Event Writer** and **FestBot**)

### Installation

```bash
npm install
```

### Environment Variables

Create a `.env` file based on `.env.example`:

```env
GEMINI_API_KEY="your_gemini_api_key"
APP_URL="http://localhost:3000"
```

### Run Locally

```bash
# Development server (Express + Vite middleware on http://localhost:3000)
npm run dev

# Type-check
npm run lint

# Build frontend
npm run build

# Start production server
npm start
```

## API Overview

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/users/public` | Public | Fetch roster for sign-in |
| `POST` | `/api/auth/login` | Public | Sign in by email or user ID (issues bearer token) |
| `POST` | `/api/auth/register` | Public | Register a new unique participant account |
| `GET` | `/api/events` | Any signed-in | List events with live seat counts and filters |
| `GET` | `/api/registrations/mine` | Participant | List current participant's tickets |
| `POST` | `/api/registrations` | Participant | Register solo or team (enforces all rules) |
| `POST` | `/api/registrations/:ticketId/cancel` | Owner / Organiser | Cancel ticket and free seats |
| `GET` | `/api/organiser/overview` | Organiser | Dashboard metrics, events, and registrations |
| `POST` / `PUT` | `/api/events` / `/api/events/:id` | Organiser | Create or edit events |
| `POST` | `/api/checkin` | Organiser | Mark ticket attendance once |
| `GET` | `/api/organiser/export-csv` | Organiser | Download registrations CSV |
| `POST` | `/api/organiser/import-csv` | Organiser | Import `events.csv`, `users.csv`, `registrations.csv` |
| `POST` | `/api/ai/event-writer` | Organiser | Draft event description & social post |
| `POST` | `/api/ai/festbot` | Participant | Live Q&A and clash-free event suggestions |

## License

MIT
