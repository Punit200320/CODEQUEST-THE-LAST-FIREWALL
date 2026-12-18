# 🎮 BUILD YOUR SAGA — Project Plan
**Hackathon:** AWS Student Builder Group (SBG), IIPS, DAVV
**Format:** 3-Day Hybrid Web-Based AI Game Dev Hackathon
**Tagline:** Code • Play • Innovate
**Participation:** Solo (1 developer = 1 game)

---

## 1. What This Plan Covers
- A recommended game concept (original, buildable in ~3 days solo)
- Chosen tech stack
- Day-by-day roadmap (17th–19th Dec)
- Deliverables checklist for the 18th Dec submission
- GitHub + hosting setup
- Day-3 presentation outline

---

## 2. Recommended Game Concept
**Working title:** *ECHO VEER: The Time-Loop Puzzle*

**Core hook (original mechanic):** Every action you take in a level leaves a persistent **"echo"** that stays behind when you reset time. To solve a level you must use your **previous runs** to build a chain of echoes that interact — so your past self becomes a tool for your future self.

**Why this wins on judging criteria:**
| Judging Benchmark | How ECHO VEER nails it |
|---|---|
| Creativity & Uniqueness | Not a generic clone — an original "persistent-time-loop" mechanic |
| Smooth gameplay & zero bugs | Simple rules, deterministic logic, easy to test |
| Authentic effort | Real game-state logic (echo queue/state machine) = great Q&A answers |

**Why it's buildable solo in 3 days:** Small, well-scoped game + a minimal backend (Express + SQLite). The game logic is deterministic and easy to test; the backend is a handful of REST endpoints. No art assets needed (draw with Canvas shapes).

> **Alternatives (if you prefer):** a momentum-based physics puzzler, or a "blind memory" dexterity game. Sticking with ONE core mechanic (+ a small backend) is the win condition.

---

## 3. Tech Stack (Recommended — Full-Stack)
This is a **real full-stack build** with a live backend API.

### Frontend (Game)
- **Language:** Vanilla JavaScript (ES6+)
- **Rendering:** HTML5 `<canvas>` (game) + HTML/CSS (menus/UI)
- **Files:** `index.html`, `style.css`, `game.js`, `levels.js`, `echoEngine.js`, `apiClient.js`

### Backend (API + Data)
- **Node.js + Express** — REST API for scores, player saves, and level progress.
- **Storage:** SQLite via `better-sqlite3` (simple file DB, zero external service) — stores leaderboard, saves, unlocks.
- **Real-time (optional wow-factor):** WebSockets (`ws` or `socket.io`) to power a live "global echoes" board showing all players' solutions streaming in real time.
- **Endpoints:** `POST /api/score`, `GET /api/leaderboard`, `POST /api/save`, `GET /api/levels`.

> Backend = genuine full-stack complexity to demo in Q&A, but kept small enough to finish solo in 3 days.

---

## 4. Repository & Hosting Setup (Full-Stack)
Since you now have a backend, **GitHub Pages alone is not enough** — you need a server host for the API.

- **GitHub repo:** public, e.g. `echo-veer-saga`
- **Frontend hosting (static game):** GitHub Pages or Netlify → serves the game to players.
- **Backend hosting (live API):** Render (free tier) or Railway — deploy the Express + SQLite server, get a public URL like `https://echo-veer-api.onrender.com`.
- **Live URL for submission:** the frontend URL where the game loads (with the API pointed at the backend URL). **Both links go in the submission form.**

**Setup steps (Day 1):**
1. Create public repo on GitHub.
2. Create two folders: `frontend/` and `backend/`.
3. `backend/`: `npm init`, install Express + better-sqlite3, scaffold `server.js`.
4. `frontend/`: `index.html` / `style.css` / `game.js` / `apiClient.js`.
5. Commit + push early.
6. Deploy backend to Render/Railway (connect the repo), confirm API answers at `/health`.
7. Deploy frontend to GitHub Pages/Netlify, point it at the backend URL.

> ⚠️ Keep API keys/URLs in environment variables, not committed to the repo.

---

## 5. Day-by-Day Roadmap

### 📅 Day 1 — 17th Dec (online, kickoff 8:30 PM)
- Attend kickoff + rules walkthrough + Q&A.
- Finalize the concept (pick ONE of the ideas above).
- Create the GitHub repo with `frontend/` + `backend/` folders.
- Scaffold backend (`npm init`, Express server, SQLite schema).
- Scaffold frontend (canvas + apiClient).
- First commit + push; enable GitHub Pages for frontend; deploy backend to Render/Railway.
- Sketch the game loop on paper: `start → play level → collect echoes → solve → win/retry`.
- Make 3–5 small commits.

### 📅 Day 2 — 18th Dec (online, ALL-DAY sprint, cutoff 10:00 PM)
**Morning — Core game + API**
- Player movement + collision on canvas.
- Echo engine: record an action, replay it on reset.
- Backend `/health`, `/api/score`, `/api/leaderboard` working and connected from frontend.
- At least 2 playable levels end-to-end.

**Afternoon — Features + UI + data**
- Win/lose states, retry button, level select menu.
- Save progress + publish score to leaderboard via API.
- Simple, clean UI — judges reward polish.
- 3–5 levels total. (Optional: WebSocket "global echoes" board.)

**Evening — Polish, test, deploy, submit**
- Bug hunt: test edge cases (resets, rapid inputs, resizing window, API offline).
- Test the live URL on another browser; confirm API works from the deployed frontend.
- Commit frequently (authentic effort evidence); push final before cutoff.
- **Fill the Google Form before 10:00 PM** with all 3 deliverables.
- Prepare the PPT/PDF deck that same night.

### 📅 Night of 18th Dec
- Keep the deck ready — the shortlist announcement may come late. Don't wait until morning.

### 📅 Day 3 — 19th Dec (offline @ IIPS, DAVV, 11:30 PM)
- 5-min pitch + parallel live gameplay, then 2-min rapid Q&A.
- See Section 7 for the outline. Have the live game open and ready on stage.

---

## 6. Day-2 Submission Checklist (deadline 18th Dec 10:00 PM)
Submit ALL three items via the official Google Form:

- [ ] **Public GitHub Repository link** — full source (frontend + backend), transparent commit history (commits after 10:00 PM will NOT be evaluated → push everything before).
- [ ] **Live Playable Game URL** — loads smoothly in a standard desktop browser and talks to your live backend (frontend on GitHub Pages/Netlify + backend on Render/Railway).
- [ ] **Presentation deck (PPT/PDF)** — ready for the Day-3 showcase.

> ⚠️ Push code BEFORE the cutoff. A late push = not evaluated.

---

## 7. Day-3 Presentation Outline (7 min)
**5 min — Pitch + parallel live gameplay** (game runs live while you talk)
1. **Hook (30s):** name + the one-line "time-loop echo" idea.
2. **Concept (1 min):** the problem/original twist — past runs become tools.
3. **Mechanics (1.5 min):** live-play the first level; show an echo solving a puzzle.
4. **Technical (1 min):** canvas rendering, echo state machine, full-stack architecture (Express API + SQLite leaderboard), GitHub commit history.
5. **Polish/Wrap (1 min):** show a harder level, mention what you'd add next.

**2 min — Rapid Q&A:** be ready to explain *how* your echo logic works in code, *how* the backend API and database work, and why you made each design choice.

---

## 8. Git Commit Strategy (for "authentic effort")
- **Commit small and often** — at least 4–6 meaningful commits per day.
- Use clear messages: `add: player collision`, `fix: reset echo timing`, `style: menu UI`.
- Do **not** squash into one giant commit — judges look for a genuine building history.

---

## 9. Judge's Checklist (self-score before submitting)
- [ ] Original concept / clear creative spin (no generic clone)
- [ ] Runs smoothly, responsive, no crashes
- [ ] Clean UI and clear feedback for the player
- [ ] Public GitHub with real commit history
- [ ] Live URL works in a standard desktop browser
- [ ] Backend API is live and the deployed game talks to it (leaderboard/saves)

---

## 10. Files in This Plan Pack
- `PROJECT_PLAN.md` — this master plan
- `GAME_CONCEPT.md` — the concept detail + level design
- `TIMELINE_CHECKLIST.md` — printable day-by-day checklist
- `PRESENTATION_OUTLINE.md` — slide-by-slide deck outline
