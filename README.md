# SwarajConstructions

[![CI](https://github.com/Sai12347/SwarajConstructions/actions/workflows/ci.yml/badge.svg)](https://github.com/Sai12347/SwarajConstructions/actions/workflows/ci.yml)

**SwarajConstructions** is an interactive 2D and 3D construction blueprint studio built with React, TypeScript, and Three.js that turns real-world land measurements (in Cents, Acres, Sq. Yards/Gaj, Sq. Feet, or Feet/Meters) and natural-language building descriptions into synchronized 2D orthographic CAD blueprints, animated 3D construction sequences, editable floor-by-floor room layouts, and optional AI-generated photorealistic renders and timelapse videos.

---

## Live Demo

> **Live Deployment**: `[TODO: Replace with your Vercel deployment URL, e.g. https://swaraj-constructions.vercel.app]`

---

## Screenshots

> Replace the placeholder paths below once you capture screenshots of your deployment.

| Split 2D Blueprint + 3D Construction View | Click-a-Floor Cutaway & Live Room Editor |
| :---: | :---: |
| `![Split 2D and 3D Studio](./docs/screenshots/split-studio.png)` | `![Floor Cutaway and Room Editor](./docs/screenshots/floor-cutaway.png)` |

| Real-World Field Setup (Cents / Acres) | AI Photorealistic Render & 4-Stage Film |
| :---: | :---: |
| `![Field Setup Wizard](./docs/screenshots/field-wizard.png)` | `![AI Photorealistic Render Studio](./docs/screenshots/ai-render.png)` |

---

## Features

- **Real-World Field / Land Wizard**: Enter land size in **Cents**, **Acres**, **Sq. Yards (Gaj)**, **Sq. Feet**, or exact **Width × Length** (`ft` or `m`) with plot aspect-ratio presets and automatic setback calculation.
- **Universal Parametric & Prompt Builder**: Works 100% offline for houses, villas, apartments, offices, hospitals (with helipads), schools, hotels, shopping malls, parking garages, cable-stayed/arch bridges, castles, stadiums, aircraft hangars, geodesic domes/greenhouses, warehouses, and towers — with optional Gemini AI generation via a secure serverless proxy.
- **2D Technical Blueprint Engine**: Orthographic **Top Plan**, **Front Elevation**, and **Side Elevation** projections; *Blueprint*, *Dark*, and *Paper* themes; survey boundary overlay; auto-dimensions; pan/zoom; drag-to-move and corner-resize room editing; and `.SVG` / `.PNG` export.
- **Realistic 3D Construction Animation**: Procedural bump-mapped PBR textures (concrete, brick, steel, timber, stone, copper, asphalt, physical glass), staggered sequential phase assembly (`1–6`), active formwork collars and exposed rebar, crane hoist descent, perimeter scaffolding, daylight `<Sky>`, cinema drone camera, X-Ray/Wireframe modes, Exploded View, Section Cut, and `.GLB` export.
- **Floor-by-Floor Architecture Cutaway**: Click any floor (`F1`, `F2`, …) to lift upper floors away, reveal cutaway interior rooms with furniture cues, and edit room names, types, positions, and sizes (automatically clamped inside plot boundaries).
- **Live Engineering & BOQ Summary**: Auto-calculated bounding envelope, footprint area (`m²`), structural volume (`m³`), and per-material breakdown.
- **Secure AI Render & Timelapse Studio**: Optional server-proxied **4-Stage Real-Photo Construction Film** & **Photorealistic Still Renders** (Gemini) and **Cinema AI Timelapse Video** (fal.ai Kling).

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **UI & Build** | React 18, TypeScript 5.6, Vite 6, Tailwind CSS 3.4, Lucide React |
| **3D Graphics** | Three.js 0.169, `@react-three/fiber`, `@react-three/drei`, `GLTFExporter` |
| **2D Blueprint** | Interactive SVG orthographic renderer with pan/zoom and drag/resize |
| **State Management** | Zustand 5 |
| **Serverless Proxy** | Vercel Serverless Functions (`/api/blueprint`, `/api/render`, `/api/status`) |
| **Testing & CI** | Vitest 5, `@vitest/coverage-v8`, GitHub Actions (`.github/workflows/ci.yml`) |

---

## Architecture

SwarajConstructions uses a **single unified JSON blueprint schema** (`BlueprintProject` in `src/types/blueprint.ts`) stored in a Zustand store (`src/store/useBlueprintStore.ts`) as the single source of truth for the 2D viewport, 3D scene, inspector, BOQ analytics, and exporters.

```mermaid
flowchart LR
    U["User Input (Field Wizard / Prompt / 2D-3D Edits)"] --> PU["plotUnits.ts & roomLayout.ts (Pure Math & Bounds)"]
    PU --> GEN["generator.ts (Offline Parametric Engine)"]
    U -->|"Optional AI Request"| AC["apiClient.ts (Timeout + Backoff Retry)"]
    AC -->|"POST /api/blueprint & /api/render"| API["Vercel Serverless Proxy (/api/*)"]
    API -->|"Server-Only Keys"| EXT["Gemini API & fal.ai API"]
    GEN --> STORE["Zustand Store (BlueprintProject + Timeline + ActiveFloor)"]
    API --> STORE
    STORE --> V2D["Blueprint2D.tsx (SVG Top/Front/Side + Room Drag/Resize)"]
    STORE --> V3D["Scene3D.tsx (Three.js PBR + Phase Animation + Cutaway)"]
    STORE --> BOQ["analytics.ts & exporters.ts (BOQ, SVG/PNG, GLB, JSON)"]
    V2D <-->|"Live 2-Way Sync"| STORE
```

### How the Pieces Fit Together

1. **Parametric / Prompt Engine & Land Units (`src/utils/plotUnits.ts`, `src/data/generator.ts`, `src/data/presets.ts`)**:
   - `plotUnits.ts` converts real-world land inputs (`cents`, `acres`, `sqyd`, `sqft`, `ft`, `m`) into metric `plotWidthM × plotLengthM` and a buildable setback envelope (`computeBuildableFootprint`), sanitizing invalid/negative inputs.
   - `generator.ts` parses natural-language prompts (extracting floor counts, bedroom counts, dimensions, and keywords like `hospital`, `bridge`, `castle`, `stadium`, `pool`, `helipad`) to emit a multi-phase list of 3D structural primitives (`elements[]`) and floor-aligned `rooms[]`.
   - `presets.ts` provides 5 complete multi-domain starter blueprints (Villa, Cable-Stayed Bridge, Warehouse, Dome Pavilion, Water Tower).

2. **2D Blueprint Editor (`src/components/viewport2d/Blueprint2D.tsx`, `src/utils/roomLayout.ts`)**:
   - Projects every `BlueprintElement` onto an interactive SVG canvas in **Top Plan (XZ)**, **Front Elevation (XY)**, or **Side Elevation (ZY)** using world-to-screen transforms with mouse-wheel zoom and drag panning.
   - In Top Plan, renders `project.rooms` for the active floor with room labels, dimensions, and drag/resize handles. Room moves and resizes pass through `roomLayout.ts` (`moveRoomWithinPlot`, `resizeRoomWithinPlot`, `clampRoomToPlot`), snapping to `0.25m` increments and enforcing `MIN_ROOM_SIZE` (`1.2m`) and plot boundary limits.

3. **3D Renderer & Construction Animation (`src/components/viewport3d/*`, `src/utils/textures.ts`)**:
   - `Scene3D.tsx` mounts a Three.js `<Canvas>` with ACES Filmic tone mapping, `<Sky>` daylight lighting, terrain + gravel pad matching `plotWidth × plotLength`, corner survey stakes, optional `CinemaCameraRig` orbit, and a `THREE.Plane` horizontal section cut.
   - `textures.ts` procedurally generates and caches Canvas PBR `map` and `bumpMap` textures for all 8 materials (concrete formwork, brick mortar, wood planks, brushed steel, cut stone, standing-seam copper, asphalt, glass mullions).
   - `PrimitiveMesh3D.tsx` animates elements across phases `1–6` using staggered sequential cubic/quartic easing. Poured elements (slabs, columns, walls) extrude upward with temporary formwork collars and exposed steel rebar; hoisted elements (beams, roofs, domes, cones) descend as rigid bodies on lifting slings.
   - `ConstructionCrane3D.tsx` renders an animated slewing tower crane, rising tubular scaffolding, and work-zone particles during active playback.
   - `RoomMesh3D.tsx` renders interior room floors, cutaway partition walls, furniture cues, and `<Html>` labels. Selecting a floor triggers `floorAnimProgress` (`0 → 1`), smoothly lifting upper floors away while lowering the active floor's exterior walls.

4. **Serverless AI Integration (`/api/*`, `src/utils/apiClient.ts`, `src/utils/renderApis.ts`)**:
   - All external AI calls go through Vercel serverless functions (`/api/blueprint`, `/api/render`, `/api/status`) so `GEMINI_API_KEY` and `FAL_API_KEY` never enter the client bundle.
   - Both `api/_lib/http.ts` and `src/utils/apiClient.ts` implement `AbortController` timeouts, exponential backoff retries for transient errors (`408`, `429`, `5xx`, network failures), and user-friendly error messages. When `/api/blueprint` returns `503 AI_NOT_CONFIGURED` or is unreachable, the UI falls back automatically to `generateOfflineBlueprint`.

### Key Design Decisions & Tradeoffs

- **Unified Primitive Schema vs. BIM/IFC**: Representing structures as 11 composable primitives (`slab`, `wall`, `column`, `beam`, `cylinder`, `arch`, `dome`, `cone`, `cable`, `ramp`, `roof`) enables constructing *any* domain (bridges, towers, castles, houses) with instant 2D/3D sync, at the tradeoff of simpler geometry than full BIM/IFC CAD kernels.
- **Procedural Canvas PBR Textures vs. Image Assets**: Generating textures procedurally in `textures.ts` avoids large binary downloads and broken asset URLs, at the tradeoff of slightly less photographic detail than 4K scanned texture packs.
- **SVG 2D Viewport vs. HTML5 Canvas**: Using SVG makes `.SVG` blueprint export lossless and simplifies per-element hit-testing and room drag handles, though very large scenes (1,000+ elements) would eventually benefit from Canvas2D/WebGL.
- **Serverless Proxy vs. Browser API Keys**: Moving keys to `/api` protects credentials in production deployments, at the tradeoff of requiring `vercel dev` (or a Vercel deployment) to exercise the AI proxy endpoints locally while `npm run dev` uses the offline parametric engine.

---

## How to Run

### Standard Local Development (Offline Parametric Engine)
```bash
npm install
npm run dev
```
Open [http://localhost:5173](http://localhost:5173).

### Local Development with Serverless `/api` AI Proxy
```bash
cp .env.example .env.local
# Add GEMINI_API_KEY (and optionally FAL_API_KEY) to .env.local
npx vercel dev
```

### Production Build
```bash
npm run build
npm run preview
```

---

## How to Test

```bash
# Run all Vitest unit tests
npm test

# Run tests with @vitest/coverage-v8 report
npm run test:coverage

# TypeScript strict typecheck
npm run typecheck

# Unused locals & parameters lint check
npm run lint
```

---

## Environment Variables

Environment variables are **server-only** (never prefixed with `VITE_`) and read exclusively by `/api` serverless functions. See [.env.example](.env.example).

| Variable | Required | Used By | Purpose |
| :--- | :---: | :--- | :--- |
| `GEMINI_API_KEY` | Optional | `/api/blueprint`, `/api/render` | Google AI Studio key for AI Prompt-to-Blueprint, Photorealistic Renders, and 4-Stage Real-Photo Construction Films. |
| `FAL_API_KEY` | Optional | `/api/render` | fal.ai API key for Kling Image-to-Video photorealistic construction timelapse videos (`.mp4`). |

When neither variable is set, the application runs fully using its built-in parametric engine.

---

## Project Structure

```text
.
├── .github/workflows/ci.yml        # GitHub Actions CI (lint, typecheck, test+coverage, build)
├── .env.example                    # Server-only environment variable template
├── api/                            # Vercel Serverless Proxy (keys stay server-side)
│   ├── _lib/http.ts                # Timeout + exponential backoff retry helper
│   ├── blueprint.ts                # POST /api/blueprint (Gemini JSON blueprint proxy)
│   ├── render.ts                   # POST /api/render (Gemini image & fal.ai video proxy)
│   └── status.ts                   # GET  /api/status (boolean key configuration check)
├── src/
│   ├── types/blueprint.ts          # Unified BlueprintProject, Element, Room, Phase schemas
│   ├── store/useBlueprintStore.ts  # Zustand store (elements, rooms, floors, timeline, views)
│   ├── data/
│   │   ├── presets.ts              # 5 multi-domain presets (Villa, Bridge, Warehouse, Dome, Tower)
│   │   └── generator.ts            # Offline parametric/prompt builder + /api/blueprint client
│   ├── utils/
│   │   ├── plotUnits.ts            # Cents, Acres, Sq.Yd, Sq.Ft, ft/m unit conversions
│   │   ├── roomLayout.ts           # Room snapping, area, and plot-boundary clamping
│   │   ├── analytics.ts            # Volume, bounding box, BOQ & phase progress calculations
│   │   ├── apiClient.ts            # Client fetch wrapper with timeout, backoff & friendly errors
│   │   ├── renderApis.ts           # /api/render client for photorealistic stills & video
│   │   ├── textures.ts             # Procedural PBR Canvas textures (map + bumpMap)
│   │   └── exporters.ts            # .SVG, .PNG, .GLB (GLTF), and .JSON exporters
│   └── components/
│       ├── layout/                 # TopBar, ToolSidebar, Inspector, TimelineBar, PlotSetupWizard, RenderApiModal
│       ├── viewport2d/Blueprint2D.tsx
│       └── viewport3d/             # Scene3D, PrimitiveMesh3D, RoomMesh3D, ConstructionCrane3D
├── tests/                          # Vitest unit test suites
└── vitest.config.ts                # Vitest + @vitest/coverage-v8 configuration
```

---

## Roadmap

- [ ] Undo / Redo history stack for 2D/3D edits and room customization
- [ ] Interactive 2D wall drawing tool (click-and-drag to draw custom walls with doors/windows)
- [ ] Printable architectural PDF blueprint sheet export with multi-view layout (Plan + Elevations + BOQ)
- [ ] Structural cost estimation with regional material rate presets
- [ ] Cloud project save/share links
