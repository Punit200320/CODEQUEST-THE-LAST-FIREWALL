# 🎯 Game Concept — *ECHO VEER: The Time-Loop Puzzle*

## One-Line Pitch
You solve puzzles by *replaying your own past runs*, because every move you make leaves a persistent **echo** that stays in the level — so your earlier self becomes the tool your later self needs.

---

## The Original Mechanic: "Echoes"
- Each level is a grid (Top-down 2D canvas).
- You control a character; you can move and interact with objects.
- A **Reset** button rewinds time to the start of the level.
- **But** actions from your previous runs leave echoes — ghost copies of your past position/action that persist and stay active.
- Echoes can push blocks, hold buttons, open doors, block lasers, etc.

**Result:** a single "reset" is not a loss — it is the *core mechanic*. You deliberately build up a sequence of echoes across runs.

---

## Example Level Flow
1. Door is closed, needs a button pressed.
2. Run 1: walk to the button, stand on it → then press Reset.
3. The echo of you **stays standing on the button** → door opens.
4. Run 2: you walk through the now-open door. Puzzle solved.

This is intuitive in 1 minute, but scales to clever chain puzzles (lasers, moving platforms, timed gates).

---

## Level Design (target: 4–6 levels)
| Level | Concept | Teaches |
|---|---|---|
| 1 | Button + door | Basic echo (stand on button) |
| 2 | Moving platform | Place echo to ride a platform |
| 3 | Two buttons, one door | Two echoes needed together |
| 4 | Laser + shield block | Echo blocks a hazard |
| 5 | Timed gates | Chain echoes with timing |
| 6 | Boss puzzle | All mechanics combined |

---

## Controls & UI
- **Arrow keys / WASD** — move
- **Space / E** — interact (push block, press button)
- **R** — reset time (spawns echo)
- **UI:** level select, reset button, timer, move counter, win/retry overlay.

---

## Scope Control (why it survives a 3-day solo build)
- No art assets — everything drawn with Canvas primitives (rectangles, circles, colors).
- One mechanic, well done, rather than many half-done ones.
- Minimal, clean backend — a few REST endpoints, no complex services needed.
- Levels are just data (arrays) → easy to add/adjust.

---

## Backend / Full-Stack Features
This game is **full-stack** — a live backend powers persistent, social features:
- **Leaderboard:** `POST /api/score` saves your best level times; `GET /api/leaderboard` shows global rankings.
- **Progress saves:** `POST /api/save` / `GET /api/levels` remember how far you got.
- **Global Echoes (optional wow):** via WebSockets, see other players' solution trails stream onto your screen in real time — a genuine "shared world" made possible only by a backend.

## Likely Q&A Questions (be ready)
- *How does the echo state machine work?* → Describe recording inputs as a timeline, replaying them as ghost entities each reset.
- *What's the hardest edge case you fixed?* → Duplicate echoes on repeated resets; ghost/player collision; API going offline mid-game.
- *How is the backend structured?* → Node.js + Express REST API, SQLite tables for scores/saves, deployed on Render/Railway.
- *How did you use AI?* → For scaffolding/structure, but you understand and can explain every function and endpoint.
