# LICENSES — CodeQuest: The Last Firewall

This file records the provenance and licensing of every material asset used in the
project. CodeQuest avoids paid APIs, paid assets, and unlicensed third-party content.

## Engine & libraries (open source)
| Component | License | Notes |
|---|---|---|
| Babylon.js core + loaders (`@babylonjs/core`, `@babylonjs/loaders`) | Apache-2.0 | WebGL rendering engine; GLTF/GLB loader |
| TypeScript / Vite | Apache-2.0 / MIT | Build tooling |
| Spring Boot 3 / Spring Security | Apache-2.0 | Backend framework |
| JWT (jjwt) | Apache-2.0 | Token library |
| PostgreSQL / H2 / Flyway | PostgreSQL / EPL / Apache-2.0 | Persistence |
| Node.js | MIT | Runtime for tooling |

## Original project assets (ours)
All 3D meshes, materials, textures, shaders, UI, story, audio (procedural Web Audio),
and code in this repository are original works owned by the project authors. No
third-party paid assets were purchased.

## Attached "asset pack" (CONCEPT ART — NOT redistributable 3D)
The two attached ZIP files (`CodeQuest_Visual_Reference.zip`,
`CodeQuest_Visual_Asset_Pack (1).zip`) contain **concept art and cropped reference
panels only** (PNG). Per the pack's own `README.txt`:

> "Concept art and cropped reference panels. Animation strips are illustrative, not
> aligned game-ready sprite atlases. 3D artwork is PNG imagery, not rigged 3D models.
> UI values are illustrative. Individual assets may need redrawing, background
> removal and frame alignment before use."

These images are **draft concept/reference material provided by the user** for visual
direction. They are **not** used as in-game replacements for 3D gameplay, and they
are **not** redistributed as content.

**Authoritative inventory (unzipped, this repo):**
| Archive | Contents |
|---|---|
| `CodeQuest_Visual_Asset_Pack.zip` | 16 PNG (characters, enemies, environments, weapons, effects, HUD, menus, NEXUS boss reference, animation strips) + `README.txt` |
| `CodeQuest_Visual_Reference.zip` | 1 PNG (`CodeQuest_3D_Game_Reference.png`) |

**File types present:** PNG, TXT only. **File types NOT present in the delivered zips:**
GLB, GLTF, FBX, SVG, WAV, OGG. Although the task brief lists those asset types, none
were actually included in the uploaded archives, so there is nothing of those types to
license or integrate. The `AssetManager.loadGLB` pipeline exists and is ready to consume
properly licensed GLB/GLTF models once they are provided.

## 3D models
No external 3D model files (GLB/GLTF/FBX) are bundled. All runtime meshes are
procedural geometry generated in-engine. The `AssetManager` provides a GLTF loader
pipeline so that properly licensed models can be dropped in later.

## Audio
All audio is generated procedurally at runtime with the Web Audio API. No external
sound files are distributed.

## GLB loader-test model (dev only, not gameplay)
`frontend/public/assets/models/test/DamagedHelmet.glb` is the Khronos **glTF
Sample Assets** "DamagedHelmet" model, licensed CC-BY-4.0 by *theblueturtle_*
(original source: https://github.com/KhronosGroup/glTF-Sample-Assets). It is used
**only** to verify the GLB loader pipeline (`?testglb=1`) and is not part of any
gameplay content.

## Player character — Xbot (official Babylon.js sample)
`frontend/public/assets/models/characters/Xbot.glb` is an official Babylon.js sample
humanoid (source: https://assets.babylonjs.com/meshes/Xbot.glb). License **verified**
as **Creative Commons Attribution 4.0 International (CC-BY-4.0)**:
- Repo: https://github.com/BabylonJS/Assets — `LICENSE` file is CC BY 4.0, and the
  README carries the CC BY 4.0 badge with *"unless specified otherwise in the asset
  folder"*; no per-asset override is documented for this mesh.
- CC BY 4.0 **permits the intended use** in this game (use and redistribution) with
  attribution. It imposes attribution but no non-commercial or share-alike restriction.

Xbot is used here as Aryan's visible character (the gameplay capsule collision is
retained). **Attribution:** BabylonJS/Assets contributors, CC BY 4.0.

## Test/Dev helper libraries
`@babylonjs/gui` and `@babylonjs/materials` are added as dependencies (Apache-2.0,
same Babylon.js family) for HUD/UI construction and shader material helpers.

## Fonts
System monospace fonts (e.g. "Courier New") are used; no bundled font files.
