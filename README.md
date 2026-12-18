# CodeQuest — The Last Firewall

A browser-based **3D full-stack game**: low-poly 3D environments via **Babylon.js**, a **Spring Boot 3** REST API with JWT, and a **PostgreSQL** (Neon) database.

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
