# 🖥️ Day-3 Presentation Outline — *ECHO VEER*
**Format:** 7 minutes total (5 min pitch + live gameplay, 2 min Q&A)

## Slide 1 — Title
- Game name: ECHO VEER: The Time-Loop Puzzle
- Tagline: "Your past self is your tool."
- Your name + "AWS Student Builder Group"

## Slide 2 — The Idea (1 line)
- A puzzle game where you replay your own runs, and your actions leave persistent echoes.
- Why it's different: reset is not a loss — it's the core mechanic.

## Slide 3 — The Mechanic (visual)
- Show a simple diagram: Run 1 stand on button → reset → echo stays → door opens → Run 2 walks through.

## Slide 4 — Live Gameplay (play level 1 live, ~1.5 min)
- Play the first level on stage while explaining.
- Show an echo solving a puzzle.

## Slide 5 — Technical Snapshot
- Frontend: HTML + CSS + Canvas + Vanilla JS
- Backend: Node.js + Express + SQLite (leaderboard + saves), deployed on Render
- Echo engine = recorded input timeline replayed as ghost entities
- Full-stack architecture: deployed game talks to the live API
- Public GitHub with genuine commit history (frontend + backend)

## Slide 6 — Polish & What's Next
- Show a harder level (laser/timed gates).
- Show the live leaderboard data coming from the backend.
- Future ideas: more mechanics, sound, mobile touch controls, richer multiplayer.

## Slide 7 — Thank You / Links
- Live URL + GitHub repo QR/links
- "Thank you" slide

---
## Q&A Prep (2 min)
Be ready to explain:
1. How the echo state machine works (record timeline → replay ghosts).
2. Hardest bug you fixed (e.g. duplicate echoes on repeated resets).
3. How the backend works (Express + SQLite, how scores/saves are stored).
4. How you used AI + your genuine understanding of the code.
5. Why this design is fair/original (not a clone).
