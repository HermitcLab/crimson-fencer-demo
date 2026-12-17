# Crimson Fencer — Playable 2D Pixel Action + Real-Time Normal/Depth Lighting

Playable 2D side-scrolling pixel-art action platformer & boss arena built **end-to-end with AI-generated 1× pixel art** and **real-time WebGL 2D deferred lighting**:

- **Hero & Boss**: PinxerAI v10 (`Krea 2 C2S-Up2x 4+4` + `MiniMax-H3` + Hole-Safe Hybrid Cutout, unified-pivot `1×` RGBA sheets)
- **4 Side-View Enemy Mobs** (`assets/enemies/`):
  - **Skeleton Knight** (`114×109`, ground melee — `idle`, `move`, `attack`, `hit`)
  - **Shadow Bat** (`102×65`, flying — `idle`, `move`, `attack`, `hit`)
  - **Abyss Slime** (`60×64`, ground hopper — `idle`, `move`, `attack`, `hit`)
  - **Cultist Mage** (`107×116`, ranged lantern caster firing parryable crimson fire-orbs — `idle`, `move`, `attack`, `hit`)
- **Layered Parallax Environment & Gothic UI**: PinxerAI v10 (`Krea 2 C2S-Up2x 4+4`) — moonlit sky, transparent gothic colonnade arches, stone bridge tileset, floating carved ledges, standing braziers, portrait medallion, ruby hearts, winged dash crest, horned boss HP bar, and victory/defeat banner
- **Real-Time WebGL 2D Deferred Lighting**: Neural Normal Maps (`Marigold Normals v1.1` + 1× brick micro-bevel fusion) & Depth Maps (`Depth-Anything-V2-Large`, layer-stratified) with 16-step depth-height raymarched moonlight shadows, flickering brazier firelights, dash/thrust/spell-orb/boss-slam dynamic combat lights, and optional interactive cursor torch

## Live Demo
Play directly at: **https://hermitclab.github.io/crimson-fencer-demo/**

## Enemy Mob Pack Showcase
![Enemy Mob Pack Showcase](assets/enemies/enemies_showcase_grid.gif)

## Controls
- `A` / `D` or `←` / `→` — Move
- `Space` / `W` / `↑` / `Z` — Jump & Double Jump (variable jump height)
- `Shift` / `K` / `C` — Zero-Lag Ground & Air Dash (i-frames + dynamic crimson flash light)
- `J` / `X` / `Left Click` — 2-Hit Rapier Thrust Combo (can parry Cultist Mage fire-orbs!)
- `L` — Cycle Lighting View (`LIT` → `ALBEDO` → `NORMAL` → `DEPTH` → `LIGHT ONLY`)
- `F` — Toggle Interactive Cursor Light
- `Q` — Toggle 6-Band Pixel Cel Shading
- `V` — Toggle Dash VFX (`ON` / `OFF`)
- `P` — Toggle Unified Pivot & Hitbox Overlay
- `T` — Slow Motion (`1.0×` / `0.5×` / `0.25×`)
- `B` — Cycle Stage Mode (`ALL` [4 Mobs + Boss] → `MOBS` → `BOSS` → `OFF`)
- `H` / `G` / `R` — Test Hit Flinch / Test Defeat Collapse / Reset
