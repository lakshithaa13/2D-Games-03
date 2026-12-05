# GEODE SHIFT

**GEODE SHIFT** is a single-screen dark-fantasy 2D HTML5 Canvas puzzle-platformer. Step into an underground crystalline sanctum as the Crystal Sentinel: command quartz-facet mechanical capstans, haul heavy supply barges against shifting subterranean water currents, balance deliveries between two competing output chutes, and survive telegraphed resonant crystal hazards across five progressively challenging chambers.

---

## Features

- **Layered Crystalline Geode Environment**: Subterranean lighting, volumetric ceiling light shafts, distant jagged spires, rocky cavern walls, elevated stone platforms, glowing quartz formations, hanging luminescent tendrils, and multi-depth atmospheric particles—with static cavern geometry cached offscreen for smooth 60fps rendering.
- **Sprite-Based Platformer Character**: Custom state variables (`onGround`, `isJumping`, `facing`, `facetIndex`, `integrity`, `invulnerableTimer`, `squashX`/`squashY`), procedural `8x3` offscreen sprite sheet (`idle`, `run`, `jump`, `fall`), coyote time, jump buffering, and variable jump height.
- **Reusable AABB Collision System**: Axis-separated solid resolution against cavern walls, ceiling, ground floor, and sliding barrier doors, plus swept one-way platform detection for stone ledges, rising mechanical lifts, and moving barges.
- **Quartz-Facet Capstans & Anchor Chains**: Interactive gear-and-pinion capstan machines with spring-loaded ratchet pawls, animated Canvas-line anchor chains, moving quartz counterweights, and live length/tension/attachment/release states.
- **Heavy Supply Barges & Shifting Water Currents**: Barges with custom `weight`, `resistance`, `friction`, and `tensionThreshold` physics pushed by cycling underground water currents (`EASTWARD DRIFT`, `WESTWARD SURGE`, `SLACK TIDE`, `EASTWARD TORRENT`, `WESTWARD EBB`) alongside floating crystal buoys.
- **Competing Chutes & Balancing Puzzles**: Two output chutes (**West Kiln** and **East Forge**) with asymmetric per-level delivery targets, imbalance limits (`maxImbalance`), real-time balance gauge, and equilibrium bonus rewards.
- **Telegraphed Crystal Hazards**: Fair, readable resonant crystal lances and erupting floor spires with trajectory/fissure warnings, knockback, screen shake, crimson impact flash, and temporary invulnerability.
- **Interactive Switches, Levers, Doors & Lifts**: Arcane conduits linking levers and rune pressure switches to sliding barrier gates, mechanical lift platforms, and East Capstan clutch overdrive.
- **5 Progressive Levels & Persistent Progress**: Five single-screen chambers (`I`–`V`) with animated level transitions, `localStorage` unlock/completion tracking, and replayable level selection.
- **Futuristic Fantasy HUD & Web Audio**: Live telemetry for Core Integrity, Level/Objective, West/East supply counters, Chain Tension, Barge Progress, Resonance, Pause/Resume/Restart/Settings modals, and procedural Web Audio ambient music + SFX.

---

## Controls

| Input | Action |
| --- | --- |
| `A` / `D` or `←` / `→` | Move left / right |
| `W` or `↑` | Jump |
| `F` | Pull lever, toggle switch, or quick-latch/release nearest capstan |
| `Z` / `X` or `J` / `L` | Rotate nearest capstan (slacken / tighten chain) |
| `1` / `2` / `3` or `Q` / `E` | Shift crystal facet (Amethyst / Ember / Aether) |
| `Space` | Emit resonant pulse |
| `R` | Restart current level |
| `P` or `Escape` | Pause / resume or close active modal |

---

## Technologies Used

- **HTML5 Canvas 2D** — Layered rendering, offscreen static caching, procedural sprite sheets, and `roundRect` polyfill
- **CSS3** — Responsive flexbox layout, custom dark-fantasy theme, glassmorphic modals, and HUD telemetry bars
- **Vanilla JavaScript (ES Modules)** — Clean modular architecture with `requestAnimationFrame` delta-time loop
- **Web Audio API** — Procedural ambient dark-fantasy drone/arpeggio music and synthesized mechanical/crystalline SFX
- **Web Storage (`localStorage`)** — Persistent level unlocks, completion badges, and best scores

---

## Project Structure

```text
├── index.html               # Single-screen shell, futuristic fantasy HUD, menus & modals
├── style.css                # Dark fantasy styling, responsive HUD & overlay styles
├── main.js                  # DPR-aware aspect-preserving canvas, game loop & UI wiring
├── README.md                # Project documentation
└── components/
    ├── audio.js             # Web Audio procedural music & SFX synthesizer
    ├── barges.js            # Heavy supply barges with weight, resistance & friction
    ├── chains.js            # Quartz-facet capstan machines & animated anchor chains
    ├── chutes.js            # Competing West/East output chutes & balancing puzzles
    ├── collision.js         # Reusable AABB & one-way platform collision helpers
    ├── config.js            # Centralized palette, facets & physics constants
    ├── currents.js          # Shifting subterranean water currents & floating objects
    ├── environment.js       # Layered geode cavern rendering & offscreen static cache
    ├── game.js              # Core game state machine, level progression & telemetry
    ├── hazards.js           # Telegraphed resonant crystal lances & floor spires
    ├── input.js             # Keyboard & pointer input controller
    ├── levels.js            # Five progressive single-screen level configurations
    ├── mechanisms.js        # Switches, levers, barrier doors & mechanical lifts
    ├── player.js            # Player state machine, physics & procedural sprite sheet
    ├── progress.js          # Level unlock, completion & best score persistence
    └── renderer.js          # Depth-ordered Canvas frame & transition renderer
```

---

## How to Run

Because the project uses native ES modules (`<script type="module" src="main.js">`), it must be served over HTTP rather than opened directly via `file://`.

1. Open a terminal in the project root directory.
2. Start a local HTTP server:
   ```powershell
   python -m http.server 8123
   ```
   *(Alternatively, with Node.js: `npx serve .`)*
3. Open your browser and navigate to:
   ```text
   http://localhost:8123
   ```
