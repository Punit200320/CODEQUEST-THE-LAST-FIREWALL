# CodeQuest — The Last Firewall

A browser-based **3D full-stack game**: low-poly 3D environments via **Babylon.js**, a **Spring Boot 3** REST API with JWT, and a **PostgreSQL** database (Render free tier).

> **Status:** MVP scaffold. A runnable Babylon.js 3D scene (ground, lighting, camera, placeholder player) on the frontend, and a Spring Boot 3 skeleton on the backend. Game features are built iteratively — nothing is claimed complete until built and tested.


---

## Structure (monorepo)

```
.
├── frontend/   # Babylon.js + TypeScript + Vite (game client)
├── backend/    # Java 21 + Spring Boot 3 REST API
├── docs/       # Architecture, API, roadmap docs
├── README.md
├── .gitignore
└── .env.example
```

## Prerequisites

- Node.js 20+ and npm
- Java 21+ (JDK) and Maven 3.9+
- (Optional, backend-only) a PostgreSQL instance — local, or Neon cloud

## Run locally

### Frontend (game client)

```bash
cd frontend
npm install
npm run dev
# open http://localhost:5173
```

Production build:

```bash
npm run build
npm run preview
```

### Backend (API)

```bash
cd backend
# configure database credentials first (see .env.example / application.properties)
mvn spring-boot:run
# API at http://localhost:8080
```

Build only:

```bash
mvn compile
```

## Key docs

- `docs/ARCHITECTURE.md` — system overview and technology decisions
- `docs/API.md` — REST endpoints (when implemented)
- `docs/ROADMAP.md` — phased build roadmap

---

## Deploy to Render (Blueprint)

The whole stack deploys to one Render account via `render.yaml`. It provisions:

1. **Free PostgreSQL** database (`codequest-db`)
2. **Spring Boot backend** as a Docker Web Service (`codequest-backend`, free plan)
3. **Babylon.js + Vite frontend** as a Static Site (`codequest-frontend`)

### Steps
1. Push this repo to GitHub (repo: `Punit200320/CODEQUEST-THE-LAST-FIREWALL`).
2. Go to https://dashboard.render.com/blueprints → **New Blueprint Instance** → connect the repo.
3. Render reads `render.yaml` and creates all three services automatically
   (DB credentials and `JWT_SECRET` are wired via blueprint references/`generateValue`).
4. **One manual step:** after first deploy, open the backend service →
   **Environment** → set `ALLOWED_ORIGINS` to the deployed frontend URL
   (e.g. `https://codequest-frontend.onrender.com`) and hit **Save & Deploy**.
   This is required for browser CORS.
5. Open the frontend URL. `VITE_API_BASE_URL` was baked into the build from the
   backend service URL (blueprint `fromService` reference).

### Environment variables (backend)
| Variable | Source |
|---|---|
| `SPRING_PROFILES_ACTIVE` | `neon` (PostgreSQL) |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | blueprint `fromDatabase` (internal, same region) |
| `JWT_SECRET` | Render `generateValue` (secure, never committed) |
| `PORT` | `8080` |
| `ALLOWED_ORIGINS` | set after deploy to frontend URL |

### Frontend env
| Variable | Source |
|---|---|
| `VITE_API_BASE_URL` | blueprint `fromService` -> backend public URL |

### Free-tier notes
- Free web services **sleep** after ~15 min idle; the first request after waking may
  be slow or time out. The frontend handles this gracefully — it stays fully
  playable in **guest mode** (localStorage) while the backend is asleep, and re-syncs
  once the backend is awake.
- Guest progress is never uploaded without user action.

### Builds (verified)
- Backend: `mvn -f backend/pom.xml -DskipTests package` (JAR in `backend/target/`).
- Frontend: `npm --prefix frontend run build` (output in `frontend/dist/`).

