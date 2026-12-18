# API Reference — CodeQuest (planned endpoints)

All endpoints are under `/api`. Authentication uses `Authorization: Bearer <JWT>`.

> Status: these are the **planned/design** endpoints. They are implemented incrementally — see `ROADMAP.md` for what currently exists. A `GET /api/health` endpoint exists to confirm the server is up.

## Auth
| Method | Path | Auth | Body | Purpose |
|---|---|---|---|---|
| POST | `/api/auth/register` | no | `{username, email, password}` | Create account, returns JWT |
| POST | `/api/auth/login` | no | `{email, password}` | Login, returns JWT |

## Game
| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/levels` | JWT | List levels |
| POST | `/api/game/start/{levelId}` | JWT | Start a session |
| POST | `/api/game/{sessionId}/complete` | JWT | Complete a session, submit score |
| POST | `/api/game/{sessionId}/decision` | JWT | Record a story decision |

## Social / profile
| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/leaderboard` | optional | Top scores |
| GET | `/api/my-scores` | JWT | Current player's scores |
| GET | `/api/player/profile` | JWT | Profile + XP |

## Health
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Liveness check |
