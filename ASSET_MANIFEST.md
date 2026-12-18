# CodeQuest Asset Manifest

Actual assets this project uses, with source, license, size, role, and animation
availability. Downloads that require manual interaction are listed explicitly and
were **not** claimed as downloaded.

## Downloaded & integrated
| File | Source URL | License | Size | Role | Animations |
|---|---|---|---|---|---|
| `frontend/public/assets/models/characters/Xbot.glb` | https://assets.babylonjs.com/meshes/Xbot.glb | Babylon.js official sample asset (repo license Apache-2.0); verify before commercial redistribution | 2,927,376 B | **Aryan** visible humanoid (capsule collision kept) | **7 animation groups** (idle/run/etc.; idle plays) |
| `frontend/public/assets/models/test/DamagedHelmet.glb` | https://github.com/KhronosGroup/glTF-Sample-Assets | CC-BY-4.0 (theblueturtle_) | 3,773,916 B | GLB loader test (dev only) | none |

## Download requested but requiring manual interaction (NOT downloaded)
The following were requested from the task brief; download requires manual site
interaction (login/confirmation or button click). I could not automate them; they
are reported with exact page + target, not claimed as present.

| Source | Page | Target files |
|---|---|---|
| Quaternius Ultimate Space Kit | https://quaternius.com/packs/ultimatespacekit.s | Ultimate Space Kit ZIP (GLB meshes) |
| Quaternius Sci-Fi Essentials Kit | https://quaternius.itch.io/sci-fi-essentials-kit | Standard version ZIP |
| Quaternius Modular Sci-Fi Megakit | https://quaternius.com/packs/modularscifimegakit.html | Modular Sci-Fi Megakit ZIP |
| Kenney Space Kit | https://kenney-assets.itch.io/space-kit | space-kit ZIP |
| Kenney Blaster Kit | https://kenney-assets.itch.io/blaster-kit | blaster-kit ZIP |

## Not applicable
- The two uploaded `CodeQuest_Visual_*.zip` archives contain concept-art PNGs only
  (verified inventory) — no GLB/FBX/WAV. They are art direction only.
- Babylon.js engine repo (`BabylonJS/Babylon.js`) deliberately not cloned into the
  app; we use the npm packages (per project rules).

## Verification notes
- Xbot.glb validated: HTTP 200, `model/gltf-binary`, magic `glTF`, 7 animation groups
  detected at runtime; the humanoid renders as the player (capsule hidden).
- DamagedHelmet.glb validated and rendered via `?testglb=1`.
