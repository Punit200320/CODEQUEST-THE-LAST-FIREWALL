# Architecture — CodeQuest: The Last Firewall

## System overview

```
┌─────────────── Browser ───────────────┐     ┌─────────────── Backend ───────────────┐
│  Frontend (Vite + TypeScript)          │     │  Spring Boot 3 (Java 21)              │
│                                        │     │                                        │
│  Babylon.js 3D engine                  │ HTTP │  Spring Web (REST)                    │
│   • 3D scenes & models                 │────►│  Spring Security + JWT                │
│   • Player / combat / enemy AI         │ JSON │  Spring Data JPA                      │
│   • Story / puzzles / boss battles     │◄────│  Game logic services                   │
│   • Game UI (HUD, menus)               │     │                                        │
└────────────────────────────────────────┘     └───────────────┬───────────────────────┘
                                                               │ JPA / JDBC
                                                      ┌────────▼────────┐
                                                      │ PostgreSQL (Neon)│
                                                      │ users · sessions │
                                                      │ scores · progress │
                                                      └──────────────────┘
```

## Technology decisions

| Layer | Technology | Why |
|---|---|---|
| Frontend | Babylon.js 6 + TypeScript + Vite | Web-native 3D, no assets fees, works on integrated GPUs |
| Frontend tooling | Vite | Fast dev server + optimized production builds |
| Backend | Java 21 + Spring Boot 3 | Modern LTS, mature web/security/data stack |
| Auth | Spring Security + JWT (stateless) | Token-based auth for SPA clients |
| Persistence | Spring Data JPA | Type-safe repositories over PostgreSQL |
| Database | PostgreSQL (Neon) | Serverless Postgres, free tier |
| Build | Maven | Standard for Spring Boot |
| Hosting | Vercel (frontend) + Render (backend) | Free tiers, simple deploys |

## Performance targets

- HW: AMD Ryzen 7 PRO 5850U, Radeon integrated graphics, 16 GB RAM.
- Target **30–60 FPS** with configurable graphics settings (resolution scale, shadow quality, particle budget, background rendering).
- Babylon engine configured with sensible defaults (e.g. `PowerPreference` hint, capped internal resolution).

## Modules (planned)

Frontend:
- `scenes/` — menu, gameplay, boss, story (managed by the engine scene system)
- `entities/` — player, enemies, interactables
- `systems/` — combat, enemy AI state machine, puzzle engine, save/progress
- `ui/` — HUD, menus, settings
- `api/` — typed client for the backend (auth, leaderboard, sessions, decisions)

Backend:
- `controller/` — `AuthController`, `GameController`, `ScoreController`, `ProfileController`, `DecisionController`
- `service/` — auth, session, scoring, progression, achievements
- `repository/` — JPA repositories
- `entity/` — `User`, `GameSession`, `Score`, `Level`, `Achievement`, `StoryDecision`
- `dto/` — request/response records
- `security/` — JWT filter, service, user details

## Data model (high level)

- `users` — id, username, email (unique), password_hash, xp, created_at
- `game_sessions` — id, user_id, status, started_at, finished_at
- `scores` — id, user_id, session_id, points, level, completed_at
- `levels` — id, code, title, difficulty, unlock_condition
- `achievements` — id, user_id, code, unlocked_at
- `story_decisions` — id, session_id, decision_code, made_at
