# TYPE BATTLE — Visual Design Specification

## Color Tokens

| Token | Hex | Usage |
|-------|-----|-------|
| Deep Navy | `#0B1D3A` | Panel backgrounds, modal overlays |
| Glowing Cyan | `#29B6F6` | Borders, laser beams, crosshair button, active accents |
| Gold / Amber | `#FFC107` | BATTLE logo, PLAY button, SELECT button, crown icon |
| Vibrant Green | `#2ECC71` | HP bars, active/pressed key highlight, toggles ON |
| Crimson Red | `#E74C3C` | Enemy HP bars, damage flash, some letter badges |
| Sky Blue | `#3498DB` | Letter badges (S, J, G), button accents |
| Arena Grass | `#3D8B37` / `#4CAF50` | Ground tiles, lighter variation patches |
| Arena Dirt | `#8B6914` | Dirt path accent tiles |
| Wood Brown | `#8B4513` / `#A0522D` | Fence posts, crates, barrels |
| Shadow Enemy | `#1a0a2e` | Enemy body (very dark purple) |
| Enemy Hat | `#0d0520` | Enemy hat/top piece |
| Sky Gradient | `#1a3a6b → #0B1D3A` | Arena background sky |
| Menu Gradient | `#0e2244 → #0B1D3A` | Main menu background |
| Royal Blue | `#1E3A8A` | Crown banner cloth |

## Typography

| Element | Font | Weight | Size |
|---------|------|--------|------|
| "TYPE" logo | Arial Black / Impact | 900 | 80px |
| "BATTLE" logo | Arial Black / Impact | 900 | 96px |
| "LEVEL UP!" | Arial Black | 900 | 48px |
| "GAME OVER" | Arial Black | 900 | 52px |
| Modal titles | system-ui bold | 700 | 28px |
| HUD labels | system-ui | 600 | 14px |
| Key badges | system-ui mono | 700 | 14px |
| Body/desc text | system-ui | 400 | 14px |

## Character Designs

### Hero (Chibi Style)
- **Hair**: Large black afro (#111111), poofy rounded shape
- **Head**: Round face, warm skin tone (#F4C39A)
- **Headphones**: Dark gray over-ear cups (#444), arc connecting over afro
- **Hoodie**: Bright red (#CC2222) oversized, rounded at bottom
- **Backpack**: Black (#111111), rectangular, worn on back
- **Pants**: Dark charcoal (#222222)
- **Sneakers**: White base (#FFFFFF) with red (#E74C3C) stripe accent
- **Eyes**: White with dark pupils, small highlights
- **Pose**: Slight bounce animation, facing camera (3/4 view)
- **Target ring**: Glowing cyan circle on ground beneath hero (#29B6F6, pulsing)

### Enemy (Shadow Blob)
- **Body**: Dark purple-black ellipse (#1a0a2e), slightly squashed
- **Eyes**: Two small glowing circles — either crimson (#ff4444) or green (#44ff44)
- **Hat**: Flat-brimmed dark hat sitting on top of body (#0d0520)
- **Animation**: Gentle wobble/bob, slight lean toward player
- **Letter Badge**: Colored square above hat (red/blue/green), white bold letter
- **HP Bar**: Thin bar above badge, green→red based on remaining HP
- **Glow**: Eye glow with canvas shadowBlur effect

## Arena Layout

### Top-Down View
```
        [Crown Banner]         [Crown Banner]
    [Bush] [Bush]                 [Bush] [Bush]
  [Fence]─────────────────────────────────[Fence]
 [Fence]  [Crate]             [Crate]     [Fence]
[Fence]  [Barrel]               [Barrel] [Fence]
[Fence]                                   [Fence]
[Fence]   ·  ·  ·  ARENA  ·  ·  ·        [Fence]
[Fence]         (Player ⊙)                [Fence]
[Fence]  [Barrel]               [Barrel] [Fence]
 [Fence]  [Crate]             [Crate]    [Fence]
  [Fence]──────────────────────────────[Fence]
    [Bush] [Bush]                 [Bush] [Bush]
```

### Arena Props
| Prop | Color | Count | Position |
|------|-------|-------|----------|
| Wooden Crate | #8B4513 box with #A0522D top | 4 | Near corners inside fence |
| Barrel | #5D3A1A cylinder | 4 | Between crates and wall |
| Bush | #2d5a27 cluster | 6 | Along inner fence perimeter |
| Crown Banner | #1E3A8A cloth, #8B4513 pole | 2 | Left and right entrance |
| Fence Post | #8B4513 vertical | ~24 | Full perimeter ring |
| Grass Patch | #4CAF50 lighter | random | Ground variation |

## HUD Layout — Panel 2

```
[Player Card: avatar|Lv.3|JD|████HP]   [⏱ 02:34]   [💀 12/50][⏸]
                                                                    
                    ←──── Canvas Arena ────→                        
                                                                    
[D-Pad]  [A][S][D][F*][G][H][J][K][L]  ← ⌨ tip text →  [⊕ Aim]
          * F = active/pressed = bright green #2ECC71
```

## 6-Screen Specifications

### Screen 1: Main Menu
- Full-screen gradient background (sky/arena visible behind)
- Crown icon (gold) centered top
- "TYPE" text: white with cyan 3D bevel shadow, slight perspective tilt
- "BATTLE" text: gold #FFC107 with orange shadow, larger
- Ribbon: "TYPE • FIGHT • WIN" in smaller text below logo
- Callout bubble top-right: "Fast Fingers! Bigger Wins!" (white text, angled)
- Badge bottom-left: "Be the fastest. Be the last." (italic, small)
- Hero character: large chibi art on left side, looking into arena
- Buttons (stacked, right/center):
  - `▶ PLAY` — large, gold/yellow gradient, rounded-full
  - `⚙ SETTINGS` — dark navy, rounded-lg
  - `? HOW TO PLAY` — dark navy, rounded-lg
  - `🏆 LEADERBOARD` — dark navy, rounded-lg

### Screen 2: In-Game HUD
- Player Card (top-left, offset 100px desktop / 54px mobile):
  - Avatar portrait circle with blue border
  - "Lv. 3" badge overlay (gold)
  - Name "JD" in white bold
  - HP bar green, "HP 80/100" label
- Timer Pill (top-center): navy rounded, cyan stopwatch icon, "02:34"
- Wave Counter (top-right): navy rounded, skull icon, "12 / 50"
- Pause button (below wave counter): square navy button, ⏸ icon
- D-pad (bottom-left): 5-button cross layout, translucent navy
- Key Bar (bottom-center): [A][S][D][F][G][H][J][K][L] in navy dock
  - Active key glows bright green
  - Subtitle: "⌨ Type the letter above the enemy to defeat it!"
- Crosshair (bottom-right): circular glowing cyan button with ⊕ icon

### Screen 3: Level Up Modal
- Dark semi-transparent overlay
- Crown icon above "LEVEL UP!" (gold/yellow, large)
- Confetti animation (colorful particles raining)
- Hexagonal/shield badge showing level number "4"
- XP bar: "XP 35 / 100" with green fill
- "CHOOSE A POWER UP" heading
- 3 cards in a row (blue border, navy bg):
  - ⚡ FASTER TYPING / +20% speed
  - ❤️ MORE HEALTH / +25% HP
  - ⭐ DOUBLE SCORE / x2 points
- Large gold "SELECT" button
- Smaller "🎬 REROLL / BONUS" button (not green)

### Screen 4: Settings Modal
- Dark navy panel with cyan border
- "⚙ SETTINGS" title + X close button
- Left sidebar tabs: GAMEPLAY, AUDIO, GRAPHICS, CONTROLS
  - Active tab: blue highlight with icon
- GAMEPLAY tab content:
  - "Show Enemy Letters" — green toggle ON
  - "Auto Reload" — green toggle ON
  - Difficulty slider: Easy ←●──→ Hard
- CONTROL KEYS section:
  - Move: [←][↑][↓][→]
  - Type: [A][S][D][F][G][H][J][K][L]
  - Pause: [Esc]
- Bottom-left: "↻ RESET TO DEFAULT" button

### Screen 5: Game Over
- Dark overlay with skull graphic
- "GAME OVER" title (large, white)
- Score card (dark navy box):
  - 💀 ENEMIES DEFEATED: 32
  - 🔥 HIGHEST COMBO: 7
  - ⭐ FINAL SCORE: 4,820
- Buttons row:
  - "↻ RETRY" — blue primary button
  - "🏠 MAIN MENU" — dark navy button
- Footer: "Better luck next time!" (italic, dim)

### Screen 6: How To Play
- "? HOW TO PLAY" title + X close
- 3 numbered steps:
  1. Look at the letter above each enemy.
  2. Type the correct letter to defeat it.
  3. Defeat enemies, earn points, level up and get stronger!
- Visual preview card (mini enemy with 'S' badge, "Type 'S'" label)
- 3 feature cards at bottom:
  - 👑 LEVEL UP — "Get stronger"
  - 🏆 HIGH SCORE — "Beat your best"
  - ⚡ SPECIAL POWER UPS — "Turn the tide"
- Footer: "Small Keys. Big Battles." with crown icon

### Leaderboard Modal
- "🏆 LEADERBOARD" title + X close
- Table with rank, name, score columns
- Player entry highlighted in gold
- Simulated AI rival entries fill top spots
