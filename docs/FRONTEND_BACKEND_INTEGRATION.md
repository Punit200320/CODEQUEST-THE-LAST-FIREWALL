# CodeQuest — Frontend ⇄ Backend Integration

The Babylon.js frontend talks to the Spring Boot API through one typed client:
`frontend/src/api/client.ts` (`ApiClient`, shared singleton `api`).

## Backend URL
Set the backend base URL at build/runtime via Vite env:

```bash
# frontend/.env.local (git-ignored) or any Vite env file
VITE_API_BASE_URL=https://your-backend.onrender.com
```

If `VITE_API_BASE_URL` is empty, the client reports `available === false` and every
call resolves to a safe fallback (no throw) — so the game is fully playable in
**guest mode** even with no backend.

## Typed contracts
`frontend/src/api/types.ts` mirrors `backend/.../dto/ApiDtos.java`:
register/login, profile, levels, progress, fragments, endings, achievements,
scores, leaderboard, start/checkpoint/complete/decision.

## Guest vs authenticated
- **Guest:** progress is stored in `localStorage` (`cq_guest_v1`) by
  `frontend/src/api/guestStore.ts`. It is never uploaded or overwritten without user
  action.
- **Authenticated:** a JWT is stored (`cq_token`) and sent as `Authorization: Bearer`.
  Progress lives on the server. A 401 clears the stored token.

## What is wired in the UI
- **Menu → LOGIN / REGISTER:** working form (register + login), calls the backend,
  stores the token, updates the account label on the home screen, shows a LOG OUT
  button when authenticated.
- **Menu → LEADERBOARD:** fetches `GET /api/leaderboard` (authenticated) and renders
  rank/player/score; shows a friendly message if the server is unreachable.
- **Game session reporting:** when a chapter completes (or the final boss decision is
  made), the frontend attempts `POST /api/game/start/{levelId}` → `.../checkpoint`
  → `.../complete` (and `.../decision`). All calls are fire-and-forget and guarded, so
  a network failure / cold start / expired token never pauses or breaks gameplay.
  Guest completions are recorded locally regardless.

## Resilience
- Timeouts (10s default) and AbortController.
- Normalized `ApiError` (never raw network/JSON).
- Backend cold starts: requests fail fast and are swallowed; UI shows "cannot reach
  server" only in read-only views (leaderboard).
- Invalid responses are parsed defensively; non-JSON bodies are treated as empty.

## Tests
- Backend: `mvn -f backend/pom.xml test` (JWT unit + H2 end-to-end: register/login/
  profile/start/checkpoint/complete/leaderboard/validation).
- Live smoke (verified this session): register → start (session UUID) → checkpoint →
  complete (rank 1, achievements `FIRST_BLOOD`/`TRUE_HERO`) → leaderboard shows the
  score → profile fragments=1 → progress L1 completed/bestScore.
