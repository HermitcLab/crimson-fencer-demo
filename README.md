# Crimson Fencer — Playable 2D Pixel Action + Real-Time Normal/Depth Lighting

Playable 2D side-scrolling pixel-art action platformer & boss arena built **end-to-end with AI-generated 1× pixel art** and **real-time WebGL 2D deferred lighting**:

- **Characters & Motion**: PinxerAI v10 (`Krea 2 C2S-Up2x 4+4` + `MiniMax-H3` + Hole-Safe Hybrid Cutout, unified-pivot `1×` RGBA sheets)
- **Layered Parallax Environment & Gothic UI**: PinxerAI v10 (`Krea 2 C2S-Up2x 4+4`) — moonlit sky, transparent gothic colonnade arches, stone bridge tileset, floating carved ledges, standing braziers, portrait medallion, ruby hearts, winged dash crest, horned boss HP bar, and victory/defeat banner
- **Real-Time WebGL 2D Deferred Lighting**: Neural Normal Maps (`Marigold Normals v1.1` + 1× brick micro-bevel fusion) & Depth Maps (`Depth-Anything-V2-Large`, layer-stratified) with 16-step depth-height raymarched moonlight shadows, flickering brazier firelights, dash/thrust/boss-slam dynamic combat lights, and optional interactive cursor torch

## Live Demo
Play directly at: **https://electrongirl.github.io/crimson-fencer-demo/**

## Controls
- `A` / `D` or `←` / `→` — Move
- `Space` / `W` / `↑` / `Z` — Jump & Double Jump (variable jump height)
- `Shift` / `K` / `C` — Zero-Lag Ground & Air Dash (i-frames + dynamic crimson flash light)
- `J` / `X` / `Left Click` — 2-Hit Rapier Thrust Combo
- `L` — Cycle Lighting View (`LIT` → `ALBEDO` → `NORMAL` → `DEPTH` → `LIGHT ONLY`)
- `F` — Toggle Interactive Cursor Light
- `Q` — Toggle 6-Band Pixel Cel Shading
- `V` — Toggle Dash VFX (`ON` / `OFF`)
- `P` — Toggle Unified Pivot & Hitbox Overlay
- `T` — Slow Motion (`1.0×` / `0.5×` / `0.25×`)
- `B` — Cycle Boss Mode (`FIGHT` / `DUMMY` / `OFF`)
- `H` / `G` / `R` — Test Hit Flinch / Test Defeat Collapse / Reset
