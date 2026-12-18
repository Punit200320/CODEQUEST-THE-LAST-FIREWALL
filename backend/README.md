# CodeQuest Backend

Spring Boot 3 (Java 21) REST API for CodeQuest — The Last Firewall.
Secured with JWT (stateless), BCrypt passwords, Flyway migrations, and PostgreSQL.

## Tech
- Java 21 · Spring Boot 3.5 · Spring Security + JWT · Spring Data JPA
- Maven · Flyway · PostgreSQL (Neon) · H2 (tests)

## Run locally
```bash
# PostgreSQL must be running, then:
cd backend
mvn spring-boot:run            # default profile reads env vars (see below)
# or run tests (H2 in-memory, no DB needed):
mvn test
```

## Environment variables
| Variable | Default | Purpose |
|---|---|---|
| `DB_URL` | `jdbc:postgresql://localhost:5432/codequest` | JDBC URL |
| `DB_USER` / `DB_PASSWORD` | `codequest` / `codequest` | DB credentials |
| `JWT_SECRET` | (dev placeholder) | HMAC secret, **must be ≥32 bytes** |
| `JWT_EXPIRATION_MS` | `86400000` | Token lifetime |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:4173` | CORS origins (comma separated) |
| `PORT` | `8080` | Server port |

> Never commit real secrets. The dev `JWT_SECRET` fallback must be overridden in production.

## API overview
```
POST /api/auth/register
POST /api/auth/login
GET  /api/player/profile
GET  /api/player/progress
GET  /api/player/fragments
GET  /api/player/endings
GET  /api/levels
GET  /api/leaderboard
GET  /api/my-scores
GET  /api/achievements
POST /api/game/start/{levelId}
POST /api/game/{sessionId}/checkpoint
POST /api/game/{sessionId}/complete
POST /api/game/{sessionId}/decision
GET  /api/health
```

## Deployment (Render + Neon)
1. Provision a **Neon** PostgreSQL database and copy its connection string into `DB_URL`.
2. Build the image or use the provided `Dockerfile`:
   ```bash
   cd backend && mvn -DskipTests package && cd ..
   ```
   (Render can run `mvn -DskipTests package` with build command `mvn -DskipTests package` and start command
   `java -jar target/game-backend-0.1.0.jar`.)
3. On Render, set the environment variables from the table above (override `JWT_SECRET` with a strong random value).
4. Flyway runs schema + seed migrations automatically on startup.

## Game honesty / anti-cheat note
All scores, sessions, durations and fragments are validated server-side; sessions are
server-generated; duplicate completions are rejected; and every action is scoped to the
authenticated owner. **However** — because gameplay runs in the browser, a determined player
can still tamper with the client. Browser-side gameplay cannot be fully cheat-proof without
server-authoritative simulation, which is out of scope for this build. Treat leaderboard
scores as best-effort.
