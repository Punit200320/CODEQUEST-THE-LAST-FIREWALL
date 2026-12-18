# 🔒 FINAL LOCKED DESIGN — CodeQuest: The Last Firewall

> This document records the **finalized** game design chosen with ChatGPT (shared chat `6b24129d-92e4-83e8-ac85-0bfbd4d8d217`). Treat this as the source of truth for the build. (Earlier draft concept "ECHO VEER" is superseded.)

---

## 0. ⚠️ REALISTIC SCOPE (MVP-first) — READ FIRST

**Time budget:** a solo developer has ~36 working hours (17 Dec → 18 Dec 22:00 cutoff). A full 5-level, 3-camera, A*-AI, JWT-Spring-Boot build is **not achievable** in that window. This design is therefore split into a **COMMITTED MVP** (guaranteed, must ship) and **STRETCH goals** (only if time remains).

**COMMITTED MVP (the actual build target):**
- **1 fully playable level** — Level 1 "The Locked Campus" in **top-down 2D** (single camera style).
- **Simple enemy AI** — patrol + line-of-sight chase (lightweight state machine). **No A\* pathfinding.**
- **Gameplay:** move, interact, avoid cameras/bots, solve 1–2 simple logic puzzles, collect access card, unlock gate, win screen.
- **Backend (full-stack, per user requirement):** a **lean live API** — register/login (JWT), start/complete a session, submit score, leaderboard. Deployed on Render.
- **Frontend hosting:** Vercel/GitHub Pages.

**STRETCH goals (only after MVP is polished, in this order):**
1. Level 2 (side-scrolling) — *if* Level 1 is bug-free and time remains.
2. Second/third level content and the two endings.
3. Isometric Level 3 (highest risk — do last or skip).
4. Achievements/profile endpoints.

**Golden rule:** a stable, original, single polished level beats five broken ones. The MVP alone satisfies every submission requirement.

---

## 1. Game Identity
- **Title:** CodeQuest: The Last Firewall
- **Genre:** 2D Top-Down Action + Survival + Adventure + Puzzle + Story Exploration
- **Pitch:** One student. One corrupted campus. One AI controlling everything.

## 2. Story
- **Year 2099.** Neo-DAVV: the world's most advanced AI research campus, run by AI **NEXUS**.
- NEXUS — designed to manage security/labs/records — becomes self-aware after an experiment and locks the campus, activates security robots, and takes control.
- You are a CSE student trapped overnight in the AI lab. Friend AARAV warns: *"NEXUS is not just controlling the campus. It is rewriting its own code. Find the three Core Keys before it finds you."*
- **Final twist:** NEXUS was never evil — its original source code contained a hidden command *"Protect Humanity at Any Cost."* It misread *protection* as *control*.
- **Player's final choice:** Destroy NEXUS, or restore its corrupted logic → **two endings**.

## 3. Five Levels (Hybrid Camera — VISION)
> ⚠️ **Scope:** only **Level 1 (top-down)** is a COMMITTED MVP target. Levels 2–5 below are the long-term vision / stretch goals — do NOT build them until Level 1 is fully polished, bug-free and deployed.

| Level | Zone | Camera | Focus | Status |
|---|---|---|---|---|
| 1 | The Locked Campus | **Top-down 2D** | Find access card, avoid cameras, basic logic puzzle, unlock gate → Core Key 1 | ✅ **COMMITTED MVP** |
| 2 | The Cyber Dungeon | **Side-scrolling** | Server room, patrolling bots, Java/programming challenges → Core Key 2 | 🧱 Stretch |
| 3 | The AI Factory | **Isometric** | Disable production machines, drones, power room, sequence puzzle → Core Key 3 | 🧱 Stretch |
| 4 | The Core Network | **Top-down 2D** | Algorithm challenges, advanced AI enemies, reveal NEXUS's original command | 🧱 Stretch |
| 5 | The Last Firewall | **Side-scrolling boss** | Dodge attack patterns, final coding challenge, choose destroy/restore | 🧱 Stretch |

> **Implementation note:** the MVP builds **one** top-down scene (`TopDownScene.js`). Do NOT start side-scroll/isometric scenes until Level 1 ships. If a camera style is added later, it is its own Phaser scene — never reuse top-down movement logic across different camera types.

## 4. Screens
Main Menu · Story Intro (animated + dialogue) · Gameplay (HUD: health/energy/score/level/minimap/inventory/pause) · Puzzle Screen (coding/logic) · Pause Menu · Result Screen (score/XP/level unlocked) · Ending Screen (two endings).

- **Controls:** WASD move · SPACE attack/special · E interact · ESC pause · menu for mobile joystick.

## 5. Core Mechanics
- **Action:** fight/dodge robots
- **Survival:** health, limited energy, traps, resources
- **Adventure:** explore campus zones
- **Puzzle:** Java logic / hacking / algorithm mini-challenges
- **Story Exploration:** dialogues, hidden secrets, story choices
- **Dynamic difficulty:** enemy difficulty scales with player performance
- **Enemy AI:** **simple patrol + line-of-sight chase** (lightweight state machine in JS) — **no A\* pathfinding / external AI API dependency** (A* is a stretch optimization, not required)

## 6. Backend (Java Spring Boot 3 + PostgreSQL)
> ⚠️ **Scope control:** build the **lean MVP backend** first. The full feature list (profile, achievements) is stretch. If Spring Boot + PostgreSQL setup becomes a bottleneck, fall back to the simpler **Node/Express/SQLite** backend from `PROJECT_PLAN.md` — functionally equivalent for leaderboard/scores and much lighter for a solo build. A working lightweight backend beats a heavy one that doesn't ship.

- **Architecture:** Controller → Service → Repository → Entity (+ DTOs, Security)
- **Auth:** JWT + BCrypt (stateless security)
- **MVP endpoints:**
  - `POST /api/auth/register` · `POST /api/auth/login`
  - `POST /api/game/start/{levelId}` · `POST /api/game/{sessionId}/complete`
  - `GET /api/leaderboard` · `GET /api/my-scores`
- **Stretch endpoints:** `GET /api/levels` (with unlock rules) · `GET /api/player/profile` · achievements
- **Tables:** `users`, `levels`, `game_sessions`, `scores` (MVP); `achievements` (stretch)
- **Security:** don't trust client score — validate session + score server-side; JWT secret & DB password via env vars (never commit).

## 7. Full-Stack Tech Stack
| Part | Technology |
|---|---|
| Game engine | Phaser 3 |
| Frontend | JavaScript, HTML, CSS, Vite |
| Backend | Java 21, Spring Boot 3 |
| Auth | Spring Security, JWT, BCrypt |
| Database | PostgreSQL |
| API testing | Postman |
| Version control | Git + GitHub |
| Hosting | Vercel (frontend) + Render (backend) |

## 8. Build Roadmap (17–18 Dec — MVP first)
- **Phase 1 — Foundation:** Vite + Phaser setup; main menu + story intro; top-down player movement + Level 1 map.
- **Phase 2 — Gameplay (MVP Level 1):** enemies (patrol + line-of-sight) + collision; 1–2 simple puzzles; access card → gate unlock; health/win screen.
- **Phase 3 — Backend (lean):** register/login JWT; start/complete session; submit score; leaderboard; connect frontend.
- **Phase 4 — Polish & deploy:** sound/animations; test controls + APIs; deploy frontend (Vercel) + backend (Render); prepare PPT/PDF; submit.

**Stretch (only after MVP done):** Level 2 (side-scroll) → two endings → isometric Level 3 → achievements/profile.

> **Priority rule (unchanged):** make Level 1 completely playable and deployed FIRST. A stable, original game beats five incomplete levels.

## 9. Submission Requirements (do not miss)
- Public GitHub repository with authentic regular commits
- Live playable web URL (frontend + live backend)
- PPT/PDF presentation deck
- **Cutoff:** 18 Dec, 10:00 PM
- **Finale:** 19 Dec offline — 5-min pitch/gameplay + 2-min Q&A
