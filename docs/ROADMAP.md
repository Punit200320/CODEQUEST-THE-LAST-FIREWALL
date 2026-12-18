# Roadmap — CodeQuest: The Last Firewall

Scope is **MVP-first** (see `FINAL_DESIGN.md`). Build one polished, playable slice end-to-end before expanding.

## Phase 0 — Scaffold (this milestone) ✅
- [x] Monorepo: `frontend/`, `backend/`, `docs/`, `README.md`, `.gitignore`, `.env.example`
- [x] Frontend: Vite + TypeScript + Babylon.js initialized
- [x] Frontend: basic Babylon 3D scene — ground, lighting, camera, placeholder player
- [x] Backend: Spring Boot 3 + Java 21 project initialized (web/security/jpa/postgres)
- [x] Frontend production build passes
- [x] Backend compiles

## Phase 1 — Playable level slice (MVP)
- [ ] Player controller: movement + camera (third-person/follow)
- [ ] Low-poly environment pieces + collision
- [ ] Basic enemy with simple patrol/chase state machine
- [ ] Interactions: pickups, doors, one puzzle
- [ ] Backend: register/login (JWT), start/complete session, submit score, leaderboard
- [ ] Frontend ↔ backend connectivity (auth + leaderboard)
- [ ] Deploy frontend (Vercel) + backend (Render) + DB (Neon)

## Phase 2 — Full first level + story
- [ ] Story intro + dialogues
- [ ] Level 1 "The Locked Campus" completion
- [ ] Multiple camera perspectives (top-down / isometric / side-scroll 2.5D / third-person)
- [ ] Boss battle prototype
- [ ] Multiple endings decision plumbing

## Phase 3 — Polish
- [ ] Graphics quality presets
- [ ] Audio, VFX, UI polish
- [ ] Performance profiling on target laptop
