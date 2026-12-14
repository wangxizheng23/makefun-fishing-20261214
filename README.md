[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/wangxizheng23/makefun-fishing-20261214/rank.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/wangxizheng23/makefun-fishing-20261214/reward.svg)](https://make.fun/c/best-fishing-game-20261213-1200)

# Gilded Tide

An original golden-dusk-to-dawn fishing game built for the [make.fun "Make the best fishing game" bounty](https://make.fun/c/best-fishing-game-20261213-1200). Fish from a lantern-lit wooden dock across three lake depth zones, nail gold Perfect Strikes to ignite a `x1`–`x5` Combo Flame, battle 12 original procedural species through dynamic twilight-to-aurora weather, upgrade your gear in the dockside Tackle Shop, and aim for an **S Grade** on the Sunrise Dawn Ledger.

Zero external assets, zero fonts, zero libraries, and zero network requests — everything (sky, aurora ribbons, reflective water, dock, 12 fish species, HUD, and Web Audio sound effects) is synthesized in pure HTML5 Canvas and ES modules.

## How to Play

1. **Pick a Depth Zone (`1` / `2` / `3` or click):**
   - `1` **Shallows** (`2–5m`): Fast bites and calm water (Sunscale Dace, Lantern Perch, Copper Carp, Petal Koi).
   - `2` **Reed Beds** (`5–11m`): Mid-tier ambush predators (Marsh Pike, Amber Bass, Velvet Catfish, Moonfin Trout).
   - `3` **Deep Channel** (`11–24m`): Rare nocturnal giants and the legendary **Gilded Leviathan** (Indigo Walleye, Aurora Eel, Starlight Sturgeon, Gilded Leviathan).
2. **Cast (`Hold Click` or `Hold Space`):** Release inside the glowing gold sweet spot on the cast meter for a **Perfect Cast** (faster bites & higher rarity odds).
3. **Strike (`Click` or `Space`):** Watch the bobber and underwater fish shadows. When the bobber plunges with a splash, strike inside the gold **PERFECT STRIKE** window for `+35%` coin value and immediate combo ignition.
4. **Reel & Manage Tension (`Hold / Release Click` or `Space`):** Pull the fish in while it tires and ease off when it surges, dives, or breaches so tension stays out of the red **SNAP ZONE**. Consecutive catches build a `x1`→`x5` **Combo Flame**; snapping the line or letting a fish escape resets it.
5. **Shop & Complete Daily Goals (`B` / `L`):** Between casts, spend coins on **Bait**, **Line**, **Lantern**, and **Creel** upgrades, inspect all 12 species in the Collection Album, and finish your 3 Daily Goals before `05:30` Dawn.

## Controls

| Input | Action |
| --- | --- |
| `Left Click` / `Space` | Hold & release to cast · Tap on bite to strike · Hold/release to reel |
| `1` / `2` / `3` | Switch depth zone (Shallows / Reed Beds / Deep Channel) |
| `B` | Toggle Dockside Tackle Shop & Ledger |
| `L` | Toggle Catch Log & Species Collection Album |
| `P` / `Esc` | Pause / Resume shift (or close overlay) |
| `M` | Toggle Web Audio mute |
| `R` | Restart a fresh shift with a new seed |

## Run Locally

```bash
node serve.ts
# Open http://localhost:8080
```

Deterministic seeds and staged scenes are supported via query string:
- `?seed=42` — play with a specific deterministic seed
- `?shot=cover&seed=1` — Golden dusk, leaping Gilded Leviathan on a taut line
- `?shot=fight&seed=1` — Aurora night, tension near red SNAP ZONE, x4 combo flame
- `?shot=log&seed=1` — Twilight lake with Catch Log, Species Album, and Tackle Shop
- `?shot=dawn&seed=1` — Sunrise Dawn Ledger with giant S grade and Best Fish Spotlight

## Project Files

- `game/index.html` — Offline 1280×720 canvas entry page and controls bar
- `game/src/config.js` — Layout geometry, shift clock phases, depth zones, shop tiers, grade thresholds
- `game/src/random.js` — Deterministic Mulberry32 PRNG and weighted sampling helpers
- `game/src/species.js` — 12 original lake species, habitat odds, weight rolls, and fight profiles
- `game/src/weather.js` — Dynamic weather machine (Calm, Breeze, Aurora, Rain) and modifiers
- `game/src/lake.js` — Underwater cruising fish shadows, swaying reeds, lily pads, and ripples
- `game/src/casting.js` — Cast power charge meter, gold sweet spot, lure arc flight, nibbles, and bite/strike windows
- `game/src/fight.js` — Hooked fish AI (running, diving, breaching, resting), tension physics, and snap/escape/land logic
- `game/src/combo.js` — Consecutive catch streak (`x1`–`x5`), Perfect Strike ignition, and value multipliers
- `game/src/economy.js` — Coin ledger, catch log, species album, 4-tier Tackle Shop, 3 daily goals, shift grade, and `localStorage` best day
- `game/src/particles.js` — Splash droplets, golden sparkles, floating coin/weight popups, and banners
- `game/src/audio.js` — Pure Web Audio synthesizer for all fishing, splash, reel, coin, and fanfare cues
- `game/src/render-sky.js` — Dusk-to-aurora-to-dawn gradient sky, sun/moon, stars, aurora ribbons, and mountain silhouettes
- `game/src/render-lake.js` — Reflective lake, shimmering light path, dock, lantern, angler, bending rod/line, bobber, and 12-species procedural fish art
- `game/src/render-hud.js` — Extra-large HUD, cast/bite/tension meters, catch celebration card, title/pause screens, log/album/shop overlay, and dawn summary ledger
- `game/src/input.js` — Unified mouse and keyboard controller with canvas hit-testing
- `game/src/shots.js` — Deterministic `?shot=cover|fight|log|dawn&seed=N` scene stager
- `game/src/game.js` — Central game coordinator and fixed-step simulation loop
- `game/src/main.js` — Browser bootstrap and `requestAnimationFrame` driver
- `main.ts` — make.fun entry hand-in script building `dossier.json`
- `serve.ts` — Local static development server for `game/`
- `shots.json` — Four screenshot scene definitions (`1-cover.jpg`, `2-fight.jpg`, `3-log.jpg`, `4-dawn.jpg`)

## License

Released under the [MIT License](LICENSE).
