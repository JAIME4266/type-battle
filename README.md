# ⚔ Type Battle

An action-packed isometric **typing survival game** built with **Vite + TypeScript** and HTML5 Canvas. Type fast, trigger combos, defeat enemy waves & word bosses, and unleash **Cyber Nova** blasts!

## Features
- **3 Typing Modes:** Home Row (`A–L`), Full Alphabet (`A–Z`), and **Words Mode**
- **Enemy Archetypes:** Shadow Blobs, fast Sprinters, Shielded Tanks, and **Word Bosses** (Wave 2+)
- **4 Evolving Arena Biomes:** Emerald Meadow → Sunset Ruins → Neon Night → Volcanic Citadel
- **6 Level-Up Power-Ups:** Faster Typing, More Health, Double Score, Chain Lightning, Frost Field, and Energy Shield (with reroll!)
- **Cyber Nova Special:** Charge to **90%+** and press `Space` (or click the Nova button) to shockwave the arena
- **Live Audio Engine:** Synthesized Web Audio SFX + adaptive background synth music with independent Master, SFX, and Music sliders
- **Stats & Leaderboard:** Live WPM, Accuracy %, Wave Reached, and custom player name saved locally

## Controls
| Action | Key / Control |
|--------|---------------|
| Attack Enemy | Type matching letter / word (or tap key bar) |
| Cyber Nova (at 90%+) | `Space` or pulsing Nova button |
| Pause | `Esc` or `⏸` button |

## Development (Vite + TypeScript)
```bash
npm install        # install dependencies
npm run dev        # start local dev server at http://127.0.0.1:5173
npm run typecheck  # run TypeScript type checking
npm run build      # typecheck + build production bundle into dist/
npm run preview    # preview the built dist/ folder locally
```

## Project Structure
```text
src/
├── main.ts      # Game loop, rendering, combat, input, HUD & modals
├── styles.css   # Extracted UI and modal styles
├── types.ts     # TypeScript interfaces and Poki SDK types
├── config.ts    # Biomes, power-ups, words, props & AI rivals
├── audio.ts     # Web Audio SFX & adaptive synth music engine
├── sdk.ts       # Typed Poki SDK wrapper (ready for CrazyGames)
└── storage.ts   # Incognito-safe typed localStorage helper
```

## Publishing to Poki / CrazyGames
Run `npm run build` and zip the **contents** of `dist/` (with `index.html` at the zip root). `vite.config.ts` sets `base: './'` so all assets load cleanly on GitHub Pages, Poki, and CrazyGames.
