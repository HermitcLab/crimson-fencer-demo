/* CRIMSON FENCER — Playable 2D Pixel-Art Action Platformer & Boss Arena
 *   - PinxerAI v10 (Krea 2 C2S-Up2x 4+4 + MiniMax-H3) 1x Pixel Art Characters, Environments & Gothic UI
 *   - Real-Time WebGL 2D Deferred Lighting (Marigold v1.1 Normal + Depth-Anything-V2-L Depth + Relief Shadows)
 *   - Logical 1x pixel space: 640x360 (crisp NEAREST rendering)
 */
(() => {
  const canvas = document.getElementById("game");
  const stageWrap = document.querySelector(".stage-wrap");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const W = 640;
  const H = 360;
  const WORLD_W = 1360;
  const FLOOR_TOP_Y = 282;  // Top rear curb of 3/4 walkable stone flagstone deck (deck spans y=282..310)
  const GROUND_Y = 300;     // Characters walk squarely in the middle of the 3/4 stone flagstone walkway!
  const BRAZIER_Y = 290;    // Braziers stand along the rear stone deck so characters pass in front!

  // Strict Integer Physical-Pixel Scaling (zero fractional mixels even on 125%/150% HiDPI!)
  let pixelScaleK = 1;
  function fitCanvasInteger() {
    if (!stageWrap) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = stageWrap.getBoundingClientRect();
    // Reserve 4px for the 1px content-box border on each side
    const availPhysW = Math.max(W, Math.floor((rect.width - 4) * dpr));
    const availPhysH = Math.max(H, Math.floor((rect.height - 4) * dpr));
    const k = Math.max(1, Math.floor(Math.min(availPhysW / W, availPhysH / H)));
    pixelScaleK = k;
    canvas.style.width = `${(W * k) / dpr}px`;
    canvas.style.height = `${(H * k) / dpr}px`;
  }
  window.addEventListener("resize", fitCanvasInteger);
  fitCanvasInteger();

  // Crisp 1x Binary 5x7 Bitmap Pixel Font (ZERO anti-aliased browser fillText!)
  const PIXEL_FONT = {
    A: ["01110","10001","10001","11111","10001","10001","10001"],
    B: ["11110","10001","10001","11110","10001","10001","11110"],
    C: ["01111","10000","10000","10000","10000","10000","01111"],
    D: ["11110","10001","10001","10001","10001","10001","11110"],
    E: ["11111","10000","10000","11110","10000","10000","11111"],
    F: ["11111","10000","10000","11110","10000","10000","10000"],
    G: ["01111","10000","10000","10111","10001","10001","01111"],
    H: ["10001","10001","10001","11111","10001","10001","10001"],
    I: ["01110","00100","00100","00100","00100","00100","01110"],
    J: ["00111","00010","00010","00010","10010","10010","01100"],
    K: ["10001","10010","10100","11000","10100","10010","10001"],
    L: ["10000","10000","10000","10000","10000","10000","11111"],
    M: ["10001","11011","10101","10101","10001","10001","10001"],
    N: ["10001","11001","10101","10011","10001","10001","10001"],
    O: ["01110","10001","10001","10001","10001","10001","01110"],
    P: ["11110","10001","10001","11110","10000","10000","10000"],
    Q: ["01110","10001","10001","10001","10101","10010","01101"],
    R: ["11110","10001","10001","11110","10100","10010","10001"],
    S: ["01111","10000","10000","01110","00001","00001","11110"],
    T: ["11111","00100","00100","00100","00100","00100","00100"],
    U: ["10001","10001","10001","10001","10001","10001","01110"],
    V: ["10001","10001","10001","10001","10001","01010","00100"],
    W: ["10001","10001","10001","10101","10101","11011","10001"],
    X: ["10001","10001","01010","00100","01010","10001","10001"],
    Y: ["10001","10001","01010","00100","00100","00100","00100"],
    Z: ["11111","00001","00010","00100","01000","10000","11111"],
    "0": ["01110","10011","10101","10101","11001","10001","01110"],
    "1": ["00100","01100","00100","00100","00100","00100","01110"],
    "2": ["01110","10001","00001","00110","01000","10000","11111"],
    "3": ["11110","00001","00001","01110","00001","00001","11110"],
    "4": ["00010","00110","01010","10010","11111","00010","00010"],
    "5": ["11111","10000","11110","00001","00001","10001","01110"],
    "6": ["01110","10000","11110","10001","10001","10001","01110"],
    "7": ["11111","00001","00010","00100","01000","01000","01000"],
    "8": ["01110","10001","10001","01110","10001","10001","01110"],
    "9": ["01110","10001","10001","01111","00001","00001","01110"],
    "!": ["00100","00100","00100","00100","00100","00000","00100"],
    "-": ["00000","00000","00000","11111","00000","00000","00000"],
    ":": ["00000","00100","00100","00000","00100","00100","00000"],
    "[": ["01110","01000","01000","01000","01000","01000","01110"],
    "]": ["01110","00010","00010","00010","00010","00010","01110"],
    "·": ["00000","00000","00000","00100","00000","00000","00000"],
    ".": ["00000","00000","00000","00000","00000","00100","00100"],
    " ": ["00000","00000","00000","00000","00000","00000","00000"],
  };

  function measurePixelText(str, scale = 1) {
    return Math.max(0, str.length * 6 - 1) * scale;
  }

  function drawPixelText(targetCtx, str, x, y, color, scale = 1, align = "left", shadowColor = "#08090f") {
    const s = String(str).toUpperCase();
    const tw = measurePixelText(s, scale);
    let ox = Math.round(x);
    if (align === "center") ox = Math.round(x - tw / 2);
    else if (align === "right") ox = Math.round(x - tw);
    const oy = Math.round(y);

    const plot = (dx, dy, col) => {
      targetCtx.fillStyle = col;
      for (let i = 0; i < s.length; i++) {
        const glyph = PIXEL_FONT[s[i]] || PIXEL_FONT[" "];
        const gx = ox + dx + i * 6 * scale;
        for (let r = 0; r < 7; r++) {
          const row = glyph[r];
          for (let c = 0; c < 5; c++) {
            if (row[c] === "1") targetCtx.fillRect(gx + c * scale, oy + dy + r * scale, scale, scale);
          }
        }
      }
    };
    if (shadowColor) plot(scale, scale, shadowColor);
    plot(0, 0, color);
  }

  function drawPixelEllipse(targetCtx, cx, cy, rx, ry, color) {
    if (rx <= 0 || ry <= 0) return;
    targetCtx.fillStyle = color;
    const icx = Math.round(cx), icy = Math.round(cy);
    for (let dy = -ry; dy <= ry; dy++) {
      const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.25))));
      if (span > 0) targetCtx.fillRect(icx - span, icy + dy, span * 2 + 1, 1);
    }
  }

  // Offscreen 1x G-Buffer canvases for WebGL Normal+Depth Deferred Lighting
  const makeBuf = () => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    return { c, g };
  };
  const gAlb = makeBuf();
  const gNor = makeBuf();
  const gDep = makeBuf();
  const lightRenderer = window.PixelLightRenderer ? window.PixelLightRenderer.create(W, H) : null;

  // 3 elevated model-generated gothic stone platforms (exact width 186px matching env_platform leftX..rightX)
  const PLATFORMS = [
    { x: 146, y: 214, w: 186 },
    { x: 586, y: 194, w: 186 },
    { x: 1026, y: 214, w: 186 },
  ];

  // 4 gothic floor braziers along the stone bridge (cast flickering real-time normal-mapped firelight!)
  const BRAZIERS = [116, 476, 884, 1244];

  const VIEW_LABELS = ["LIT", "ALBEDO", "NORMAL", "DEPTH", "LIGHT ONLY"];

  const opts = {
    viewMode: 0,       // 0=LIT, 1=ALBEDO, 2=NORMAL, 3=DEPTH, 4=LIGHT_ONLY
    cursorTorch: false,
    quantize: false,
    bossMode: "all",   // "all" (4 Mobs + Boss) | "mobs" | "boss" | "off"
    dashVfx: true,
    showDebug: false,
    timeScale: 1.0,
    sfx: true,
  };

  // Mouse position in 1x canvas coords (for optional cursor torch)
  const mouse = { x: W * 0.5, y: H * 0.5, inside: false };
  canvas.addEventListener("mousemove", (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * W;
    mouse.y = ((e.clientY - r.top) / r.height) * H;
    mouse.inside = true;
  });
  canvas.addEventListener("mouseleave", () => { mouse.inside = false; });

  // Web Audio retro action synthesizer
  let audioCtx = null;
  function ensureAudio() {
    if (!opts.sfx) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function playSfx(type) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.connect(gain);
    gain.connect(ac.destination);

    if (type === "jump") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.11);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now); osc.stop(now + 0.12);
    } else if (type === "dash") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.15);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now); osc.stop(now + 0.16);
    } else if (type === "slash") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.10);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.start(now); osc.stop(now + 0.11);
    } else if (type === "hit") {
      osc.type = "square";
      osc.frequency.setValueAtTime(185, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.11);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now); osc.stop(now + 0.12);
    } else if (type === "hurt") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.linearRampToValueAtTime(70, now + 0.18);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now); osc.stop(now + 0.2);
    } else if (type === "slam") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.28);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
      osc.start(now); osc.stop(now + 0.30);
    } else if (type === "death") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.55);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      osc.start(now); osc.stop(now + 0.58);
    }
  }

  // Asset loader (characters + env albedo/normal/depth + gothic UI + 4 enemy mobs!)
  const assets = { manifest: null, enemiesManifest: null, img: {} };
  async function loadAllAssets() {
    const [res, eRes] = await Promise.all([
      fetch("assets/game_manifest.json"),
      fetch("assets/enemies/enemies_manifest.json"),
    ]);
    const man = await res.json();
    const eMan = await eRes.json();
    assets.manifest = man;
    assets.enemiesManifest = eMan;

    const files = new Set();
    for (const a of Object.values(man.fencer.actions)) files.add(a.file);
    for (const a of Object.values(man.boss.actions)) files.add(a.file);
    files.add(man.vfx.dash_burst.file);
    if (man.env) {
      for (const e of Object.values(man.env)) {
        files.add(e.albedo);
        files.add(e.normal);
        files.add(e.depth);
      }
    }
    if (man.ui) {
      for (const u of Object.values(man.ui)) files.add(u.file);
    }
    if (eMan && eMan.enemies) {
      for (const e of Object.values(eMan.enemies)) {
        for (const a of Object.values(e.actions)) files.add(`enemies/${a.sheet_1x_rgba}`);
      }
    }

    const list = [...files];
    let done = 0;
    const fill = document.getElementById("loader-fill");

    await Promise.all(list.map((fn) => new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => {
        assets.img[fn] = im;
        done++;
        if (fill) fill.style.width = `${Math.round((done / list.length) * 100)}%`;
        resolve();
      };
      im.onerror = reject;
      im.src = `assets/${fn}`;
    })));
  }

  // Input
  const keys = new Set();
  const pressed = new Set();
  const heldJumpCodes = ["Space", "KeyW", "ArrowUp", "KeyZ"];
  const leftCodes = ["KeyA", "ArrowLeft"];
  const rightCodes = ["KeyD", "ArrowRight"];
  const dashCodes = ["ShiftLeft", "ShiftRight", "KeyK", "KeyL", "KeyC"];
  const atkCodes = ["KeyJ", "KeyX"];

  const anyHeld = (arr) => arr.some((c) => keys.has(c));
  const anyPressed = (arr) => arr.some((c) => pressed.has(c));

  window.addEventListener("keydown", (e) => {
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
      e.preventDefault();
    }
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);

    if (e.code === "KeyL") cycleLightView();
    if (e.code === "KeyF") toggleCursorTorch();
    if (e.code === "KeyQ") toggleQuantize();
    if (e.code === "KeyV") toggleDashVfx();
    if (e.code === "KeyP") toggleDebug();
    if (e.code === "KeyB") cycleBossMode();
    if (e.code === "KeyT") cycleSpeed();
    if (e.code === "KeyM") toggleSfx();
    if (e.code === "KeyR") resetGame();
    if (e.code === "KeyH" && player) triggerPlayerHurt(player.facing * -1, 1);
    if (e.code === "KeyG" && player && player.state !== "death") triggerPlayerDeath();
  });

  window.addEventListener("keyup", (e) => keys.delete(e.code));
  canvas.addEventListener("mousedown", (e) => {
    if (e.button === 0) {
      ensureAudio();
      pressed.add("MouseLeft");
    }
  });

  // UI Buttons
  const btnLight = document.getElementById("btn-light");
  const btnTorch = document.getElementById("btn-torch");
  const btnQuant = document.getElementById("btn-quant");
  const btnMode = document.getElementById("btn-mode");
  const btnVfx = document.getElementById("btn-vfx");
  const btnDebug = document.getElementById("btn-debug");
  const btnSlow = document.getElementById("btn-slow");
  const btnSfx = document.getElementById("btn-sfx");
  const btnReset = document.getElementById("btn-reset");
  const readout = document.getElementById("state-readout");

  function syncButtons() {
    btnLight.textContent = `View: ${VIEW_LABELS[opts.viewMode]}`;
    btnLight.classList.toggle("active", opts.viewMode === 0);
    btnTorch.textContent = `Cursor Light: ${opts.cursorTorch ? "ON" : "OFF"}`;
    btnTorch.classList.toggle("active", opts.cursorTorch);
    btnQuant.textContent = `Cel Band: ${opts.quantize ? "ON" : "OFF"}`;
    btnQuant.classList.toggle("active", opts.quantize);
    btnMode.textContent = `Stage: ${opts.bossMode.toUpperCase()}`;
    btnMode.classList.toggle("active", opts.bossMode !== "off");
    btnVfx.textContent = `Dash VFX: ${opts.dashVfx ? "ON" : "OFF"}`;
    btnVfx.classList.toggle("active", opts.dashVfx);
    btnDebug.textContent = `Pivot: ${opts.showDebug ? "ON" : "OFF"}`;
    btnDebug.classList.toggle("active", opts.showDebug);
    btnSlow.textContent = `${opts.timeScale.toFixed(2).replace(/\.00$/, ".0")}×`;
    btnSlow.classList.toggle("active", opts.timeScale < 1.0);
    btnSfx.textContent = opts.sfx ? "SFX" : "MUTE";
    btnSfx.classList.toggle("active", opts.sfx);
  }
  function cycleLightView() { opts.viewMode = (opts.viewMode + 1) % VIEW_LABELS.length; syncButtons(); }
  function toggleCursorTorch() { opts.cursorTorch = !opts.cursorTorch; syncButtons(); }
  function toggleQuantize() { opts.quantize = !opts.quantize; syncButtons(); }
  function cycleBossMode() {
    const order = ["all", "mobs", "boss", "off"];
    opts.bossMode = order[(order.indexOf(opts.bossMode) + 1) % order.length];
    syncButtons();
    if (player) resetGame();
  }
  function toggleDashVfx() { opts.dashVfx = !opts.dashVfx; syncButtons(); }
  function toggleDebug() { opts.showDebug = !opts.showDebug; syncButtons(); }
  function cycleSpeed() { opts.timeScale = opts.timeScale === 1.0 ? 0.5 : opts.timeScale === 0.5 ? 0.25 : 1.0; syncButtons(); }
  function toggleSfx() { opts.sfx = !opts.sfx; syncButtons(); }

  btnLight.onclick = cycleLightView;
  btnTorch.onclick = toggleCursorTorch;
  btnQuant.onclick = toggleQuantize;
  btnMode.onclick = cycleBossMode;
  btnVfx.onclick = toggleDashVfx;
  btnDebug.onclick = toggleDebug;
  btnSlow.onclick = cycleSpeed;
  btnSfx.onclick = toggleSfx;
  btnReset.onclick = () => resetGame();
  syncButtons();

  // Dynamic World VFX, Particles & Flash Lights
  let particles = [];
  let worldBursts = [];
  let popups = [];
  let embers = [];
  let flashLights = []; // transient combat point lights {x, y, z, r, g, b, intensity, radius, life, maxLife}
  let hitstop = 0;
  let shakeMag = 0;
  let shakeT = 0;
  let camX = 0;
  let elapsedT = 0;
  let banner = null;

  for (let i = 0; i < 42; i++) {
    embers.push({
      x: Math.random() * WORLD_W,
      y: 40 + Math.random() * (GROUND_Y - 50),
      vx: -6 - Math.random() * 14,
      vy: -5 - Math.random() * 14,
      size: Math.random() < 0.72 ? 1 : 2,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function addShake(mag, dur = 0.14) {
    shakeMag = Math.max(shakeMag, mag);
    shakeT = Math.max(shakeT, dur);
  }

  function addFlashLight(worldX, worldY, z, r, g, b, intensity, radius, life) {
    flashLights.push({ x: worldX, y: worldY, z, r, g, b, intensity, radius, life, maxLife: life });
  }

  function spawnSparks(x, y, count, colorA, colorB, speed = 150) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        g: 420,
        life: 0.18 + Math.random() * 0.22,
        maxLife: 0.4,
        color: Math.random() < 0.5 ? colorA : colorB,
        size: Math.random() < 0.65 ? 2 : 3,
      });
    }
  }

  function spawnJumpPuff(x, y, color = "#dbeeff") {
    for (let i = -3; i <= 3; i++) {
      particles.push({
        x: x + i * 5,
        y: y - 2,
        vx: i * 24 + (Math.random() - 0.5) * 14,
        vy: -12 - Math.random() * 24,
        g: 90,
        life: 0.22 + Math.random() * 0.12,
        maxLife: 0.34,
        color,
        size: Math.abs(i) < 2 ? 2 : 1,
      });
    }
  }

  function spawnPopup(x, y, text, color = "#ffffff") {
    popups.push({ x, y, vy: -46, text, color, life: 0.65, maxLife: 0.65 });
  }

  // Entities
  let player = null;
  let boss = null;
  let mobs = [];
  let projectiles = [];

  const hasMobs = () => opts.bossMode === "all" || opts.bossMode === "mobs";
  const hasBoss = () => opts.bossMode === "all" || opts.bossMode === "boss";

  function makePlayer() {
    return {
      x: opts.bossMode === "boss" ? 340 : 210,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      jumpsLeft: 2,
      coyoteTimer: 0,
      jumpBufTimer: 0,
      airDashReady: true,
      dashTimer: 0,
      dashCooldown: 0,
      dashDir: 1,
      atkTimer: 0,
      atkCombo: 0,
      atkHitDone: false,
      atkVariant: "thrust_b",
      hurtTimer: 0,
      invulnTimer: 0,
      hp: 5,
      maxHp: 5,
      state: "idle",
      animTime: 0,
      animFrame: 0,
    };
  }

  function makeBoss() {
    return {
      x: opts.bossMode === "boss" ? 740 : 1110,
      y: GROUND_Y,
      vx: 0,
      facing: -1,
      hp: 240,
      hpTrail: 240,
      maxHp: 240,
      poise: 45,
      maxPoise: 45,
      state: "idle",
      stateTimer: 1.0,
      animTime: 0,
      animFrame: 0,
      hitDealt: false,
      flashTimer: 0,
      dead: false,
      deathFade: 1.0,
      slamShockDone: false,
    };
  }

  function setPlayerState(next) {
    if (player.state !== next) {
      player.state = next;
      player.animTime = 0;
      player.animFrame = 0;
    }
  }

  function setBossState(next) {
    if (boss.state !== next) {
      boss.state = next;
      boss.animTime = 0;
      boss.animFrame = 0;
      boss.hitDealt = false;
      boss.slamShockDone = false;
    }
  }

  function triggerPlayerHurt(knockDir, dmg = 1) {
    if (player.state === "death" || player.invulnTimer > 0) return;
    player.hp = Math.max(0, player.hp - dmg);
    playSfx("hurt");
    addShake(6, 0.22);
    hitstop = 0.06;
    spawnSparks(player.x, player.y - 34, 14, "#ff4b72", "#ffffff", 180);
    addFlashLight(player.x, player.y - 34, 128, 1.0, 0.22, 0.36, 2.2, 165, 0.22);
    spawnPopup(player.x, player.y - 66, `-${dmg}`, "#ff5e82");
    if (player.hp <= 0) {
      triggerPlayerDeath();
      return;
    }
    player.hurtTimer = 0.62;
    player.invulnTimer = 1.15;
    player.dashTimer = 0;
    player.atkTimer = 0;
    player.vx = knockDir * 155;
    player.vy = -125;
    player.onGround = false;
    setPlayerState("hit");
  }

  function triggerPlayerDeath() {
    player.hp = 0;
    player.dashTimer = 0;
    player.atkTimer = 0;
    player.hurtTimer = 0;
    player.vx = 0;
    setPlayerState("death");
    playSfx("death");
    addShake(7, 0.28);
    addFlashLight(player.x, player.y - 44, 130, 1.0, 0.16, 0.30, 2.4, 210, 0.45);
    banner = { title: "DEFEATED", sub: "Press [R] to Retry", color: "#ff6688" };
  }

  function makeMobs() {
    if (!hasMobs() || !assets.enemiesManifest) return [];
    const spawnSpecs = [
      { kind: "abyss_slime",     x: 415, y: GROUND_Y, baseY: GROUND_Y, hp: 36, speed: 62, aggro: 260, atkRange: 96,  hbW: 26, hbH: 48, flying: false, ranged: false, minX: 180, maxX: 880 },
      { kind: "shadow_bat",      x: 520, y: 152,      baseY: 152,      hp: 30, speed: 92, aggro: 310, atkRange: 95,  hbW: 32, hbH: 42, flying: true,  ranged: false, minX: 260, maxX: 980 },
      { kind: "skeleton_knight", x: 640, y: GROUND_Y, baseY: GROUND_Y, hp: 56, speed: 68, aggro: 300, atkRange: 122, hbW: 32, hbH: 96, flying: false, ranged: false, minX: 420, maxX: 1020 },
      { kind: "cultist_mage",    x: 678, y: 194,      baseY: 194,      hp: 44, speed: 46, aggro: 380, atkRange: 310, hbW: 28, hbH: 104, flying: false, ranged: true,  minX: 604, maxX: 752 },
    ];
    return spawnSpecs.map((s) => ({
      ...s,
      maxHp: s.hp,
      vx: 0,
      vy: 0,
      facing: -1,
      state: "idle",
      stateTimer: 0.4 + Math.random() * 0.6,
      atkCooldown: 0.8 + Math.random() * 0.7,
      animTime: 0,
      animFrame: 0,
      hitDealt: false,
      flashTimer: 0,
      dead: false,
      deathFade: 1.0,
      bobPhase: Math.random() * Math.PI * 2,
    }));
  }

  function setMobState(m, next) {
    if (m.state !== next) {
      m.state = next;
      m.animTime = 0;
      m.animFrame = 0;
      m.hitDealt = false;
    }
  }

  function resetGame() {
    player = makePlayer();
    boss = makeBoss();
    mobs = makeMobs();
    projectiles = [];
    particles = [];
    worldBursts = [];
    popups = [];
    flashLights = [];
    hitstop = 0;
    shakeMag = 0;
    shakeT = 0;
    banner = null;
    camX = Math.max(0, Math.min(WORLD_W - W, player.x - W * 0.30));
  }

  // Physics constants
  const MOVE_SPEED = 195;
  const GROUND_ACCEL = 1900;
  const AIR_ACCEL = 1250;
  const GRAVITY = 1280;
  const FALL_GRAVITY = 1580;
  const MAX_FALL = 520;
  const JUMP_VEL = -465;
  const DOUBLE_JUMP_VEL = -420;
  const DASH_SPEED = 415;
  const DASH_DUR = 0.36;
  const DASH_CD = 0.42;

  function updatePlayer(dt) {
    const p = player;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);

    if (p.state === "death") {
      p.vy = Math.min(MAX_FALL, p.vy + FALL_GRAVITY * dt);
      p.y += p.vy * dt;
      if (p.y >= GROUND_Y) { p.y = GROUND_Y; p.vy = 0; p.onGround = true; }
      advanceAnim(p, assets.manifest.fencer.actions.death, dt);
      return;
    }

    if (p.hurtTimer > 0) {
      p.hurtTimer -= dt;
      p.vx *= Math.pow(0.06, dt);
      p.vy = Math.min(MAX_FALL, p.vy + GRAVITY * dt);
      p.x = Math.max(40, Math.min(WORLD_W - 40, p.x + p.vx * dt));
      p.y += p.vy * dt;
      if (p.y >= GROUND_Y) { p.y = GROUND_Y; p.vy = 0; p.onGround = true; }
      advanceAnim(p, assets.manifest.fencer.actions.hit, dt);
      if (p.hurtTimer <= 0) setPlayerState(p.onGround ? "idle" : "fall");
      return;
    }

    let moveDir = 0;
    if (anyHeld(leftCodes)) moveDir -= 1;
    if (anyHeld(rightCodes)) moveDir += 1;

    if (p.onGround) {
      p.coyoteTimer = 0.095;
      p.jumpsLeft = 2;
      p.airDashReady = true;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (anyPressed(heldJumpCodes)) {
      p.jumpBufTimer = 0.11;
    } else {
      p.jumpBufTimer = Math.max(0, p.jumpBufTimer - dt);
    }

    // Zero-lag Dash (Ground & Mid-Air!)
    if (anyPressed(dashCodes) && p.dashTimer <= 0 && p.dashCooldown <= 0 && (p.onGround || p.airDashReady)) {
      if (moveDir !== 0) p.facing = moveDir;
      p.dashDir = p.facing;
      p.dashTimer = DASH_DUR;
      p.dashCooldown = DASH_CD;
      p.atkTimer = 0;
      if (!p.onGround) p.airDashReady = false;
      p.vy = 0;
      p.vx = p.dashDir * DASH_SPEED;
      setPlayerState("dash_glide");
      playSfx("dash");
      addShake(2.2, 0.08);
      // Bright crimson-cyan dash entry flash illuminating nearby arches & bridge bricks!
      addFlashLight(p.x - p.dashDir * 8, p.y - 30, 132, 1.0, 0.36, 0.56, 2.2, 180, 0.22);
      if (opts.dashVfx) {
        worldBursts.push({ x: p.x - p.dashDir * 10, y: p.y - 30, facing: p.dashDir, t: 0, frame: 0 });
      }
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      const prog = 1 - Math.max(0, p.dashTimer) / DASH_DUR;
      const spd = DASH_SPEED * (1.08 - 0.35 * prog);
      p.vx = p.dashDir * spd;
      p.vy = 0;
      p.x = Math.max(36, Math.min(WORLD_W - 36, p.x + p.vx * dt));
      const dashAction = opts.dashVfx ? assets.manifest.fencer.actions.dash_glide_vfx : assets.manifest.fencer.actions.dash_glide;
      advanceAnim(p, dashAction, dt);
      if (p.dashTimer <= 0) {
        p.vx = p.dashDir * MOVE_SPEED * 0.65;
        setPlayerState(p.onGround ? (moveDir !== 0 ? "run" : "idle") : "fall");
      }
      return;
    }

    // 2-Hit Rapier Thrust Combo
    if ((anyPressed(atkCodes) || pressed.has("MouseLeft")) && p.atkTimer <= 0) {
      if (moveDir !== 0) p.facing = moveDir;
      p.atkCombo = (p.atkCombo + 1) % 2;
      p.atkVariant = p.atkCombo === 1 ? "thrust_b" : "thrust_a";
      const actInfo = assets.manifest.fencer.actions[p.atkVariant];
      p.atkTimer = actInfo.frames / actInfo.fps;
      p.atkHitDone = false;
      setPlayerState(p.atkVariant);
      playSfx("slash");
      p.vx = p.facing * (p.atkVariant === "thrust_a" ? 135 : 95);
      addFlashLight(p.x + p.facing * 52, p.y - 54, 128, 0.85, 0.92, 1.0, 1.55, 140, 0.16);
    }

    // Immediate zero-lag Jump / Double Jump
    if (p.jumpBufTimer > 0 && p.atkTimer <= 0.14) {
      if (p.coyoteTimer > 0) {
        p.vy = JUMP_VEL;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBufTimer = 0;
        p.jumpsLeft = 1;
        p.atkTimer = 0;
        setPlayerState("jump_rise");
        playSfx("jump");
        spawnJumpPuff(p.x, p.y, "#dbeeff");
      } else if (p.jumpsLeft > 0) {
        p.vy = DOUBLE_JUMP_VEL;
        p.jumpsLeft = 0;
        p.jumpBufTimer = 0;
        p.atkTimer = 0;
        setPlayerState("jump_rise");
        playSfx("jump");
        spawnJumpPuff(p.x, p.y, "#ffbfd0");
        addFlashLight(p.x, p.y - 16, 120, 0.95, 0.55, 0.72, 1.4, 120, 0.15);
      }
    }

    if (!anyHeld(heldJumpCodes) && p.vy < -170) {
      p.vy *= 0.56;
    }

    if (p.atkTimer > 0) {
      p.atkTimer -= dt;
      p.vx *= Math.pow(0.02, dt);
      const activeHit = p.atkVariant === "thrust_b"
        ? (p.animFrame >= 4 && p.animFrame <= 7)
        : (p.animFrame >= 3 && p.animFrame <= 6);
      if (activeHit && !p.atkHitDone) {
        const reach = p.atkVariant === "thrust_a" ? 112 : 98;
        const hx0 = p.facing > 0 ? p.x + 8 : p.x - reach;
        const hx1 = p.facing > 0 ? p.x + reach : p.x - 8;
        const hy0 = p.y - 54;
        const hy1 = p.y - 8;
        const dmg = p.atkVariant === "thrust_a" ? 24 : 16;
        let landed = false;

        // 1) Deflect enemy spell orbs with crisp rapier parry!
        for (let i = projectiles.length - 1; i >= 0; i--) {
          const pr = projectiles[i];
          if (pr.x + 10 > hx0 && pr.x - 10 < hx1 && pr.y + 10 > hy0 && pr.y - 10 < hy1) {
            spawnSparks(pr.x, pr.y, 12, "#ffffff", "#ff5c88", 190);
            addFlashLight(pr.x, pr.y, 128, 1.0, 0.85, 0.9, 2.0, 140, 0.14);
            spawnPopup(pr.x, pr.y - 16, "PARRY!", "#6ed7ff");
            playSfx("hit");
            projectiles.splice(i, 1);
            landed = true;
          }
        }

        // 2) Hit any enemy mobs in blade reach!
        for (const m of mobs) {
          if (m.dead) continue;
          const mx0 = m.x - m.hbW, mx1 = m.x + m.hbW;
          const my0 = m.flying ? (m.y - m.hbH * 0.5) : (m.y - m.hbH);
          const my1 = m.flying ? (m.y + m.hbH * 0.5) : m.y;
          if (hx1 > mx0 && hx0 < mx1 && hy1 > my0 && hy0 < my1) {
            damageMob(m, dmg, p.facing, (Math.max(hx0, mx0) + Math.min(hx1, mx1)) * 0.5, (Math.max(hy0, my0) + Math.min(hy1, my1)) * 0.5);
            landed = true;
          }
        }

        // 3) Hit Boss if active!
        if (boss && !boss.dead && hasBoss()) {
          const bx0 = boss.x - 52, bx1 = boss.x + 52, by0 = boss.y - 188, by1 = boss.y;
          if (hx1 > bx0 && hx0 < bx1 && hy1 > by0 && hy0 < by1) {
            damageBoss(dmg, p.facing, (hx0 + hx1) * 0.5, p.y - 62);
            landed = true;
          }
        }
        if (landed) p.atkHitDone = true;
      }
    } else {
      if (moveDir !== 0) p.facing = moveDir;
      const targetVx = moveDir * MOVE_SPEED;
      const accel = p.onGround ? GROUND_ACCEL : AIR_ACCEL;
      if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
      else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);
    }

    const prevY = p.y;
    const g = p.vy < 0 ? GRAVITY : FALL_GRAVITY;
    p.vy = Math.min(MAX_FALL, p.vy + g * dt);
    p.x = Math.max(36, Math.min(WORLD_W - 36, p.x + p.vx * dt));
    p.y += p.vy * dt;

    p.onGround = false;
    const dropThrough = keys.has("KeyS") || keys.has("ArrowDown");
    if (p.vy >= 0 && !dropThrough) {
      for (const pl of PLATFORMS) {
        if (p.x >= pl.x - 10 && p.x <= pl.x + pl.w + 10 && prevY <= pl.y + 5 && p.y >= pl.y) {
          p.y = pl.y;
          p.vy = 0;
          p.onGround = true;
          break;
        }
      }
    }
    if (p.y >= GROUND_Y) {
      p.y = GROUND_Y;
      p.vy = 0;
      p.onGround = true;
    }

    if (p.atkTimer > 0) {
      setPlayerState(p.atkVariant);
    } else if (!p.onGround) {
      setPlayerState(p.vy < 18 ? "jump_rise" : "fall");
    } else if (Math.abs(p.vx) > 20) {
      setPlayerState("run");
    } else {
      setPlayerState("idle");
    }

    const actKey = p.state === "dash_glide" && opts.dashVfx ? "dash_glide_vfx" : p.state;
    advanceAnim(p, assets.manifest.fencer.actions[actKey], dt);
  }

  function damageBoss(dmg, hitDir, sx, sy) {
    boss.hp = Math.max(0, boss.hp - dmg);
    boss.poise -= dmg;
    boss.flashTimer = 0.12;
    hitstop = 0.045;
    addShake(dmg >= 20 ? 5.2 : 3.2, 0.13);
    playSfx("hit");
    spawnSparks(sx, sy, dmg >= 20 ? 18 : 12, "#ffffff", "#ff6688", 210);
    addFlashLight(sx, sy, 134, 1.0, 0.86, 0.72, 2.8, 185, 0.18);
    spawnPopup(sx, sy - 26, `${dmg}`, dmg >= 20 ? "#ffd966" : "#ffffff");

    if (boss.hp <= 0) {
      boss.dead = true;
      setBossState("hit");
      playSfx("slam");
      addShake(10, 0.45);
      spawnSparks(boss.x, boss.y - 90, 48, "#ff5577", "#ffcf70", 260);
      addFlashLight(boss.x, boss.y - 90, 145, 1.0, 0.55, 0.35, 3.6, 320, 0.55);
      banner = { title: "BOSS VANQUISHED", sub: "Press [R] to Rematch", color: "#ffd966" };
      return;
    }

    if (boss.poise <= 0) {
      boss.poise = boss.maxPoise;
      setBossState("hit");
      boss.stateTimer = 11 / 12;
      boss.vx = hitDir * 70;
      spawnPopup(boss.x, boss.y - 196, "STAGGER!", "#6ed7ff");
      addFlashLight(boss.x, boss.y - 110, 138, 0.55, 0.88, 1.0, 2.4, 210, 0.24);
    }
  }

  function damageMob(m, dmg, hitDir, sx, sy) {
    m.hp = Math.max(0, m.hp - dmg);
    m.flashTimer = 0.12;
    hitstop = 0.04;
    addShake(dmg >= 20 ? 4.2 : 2.6, 0.11);
    playSfx("hit");
    spawnSparks(sx, sy, dmg >= 20 ? 15 : 10, "#ffffff", "#ff6688", 195);
    addFlashLight(sx, sy, 130, 1.0, 0.80, 0.72, 2.3, 155, 0.16);
    spawnPopup(sx, sy - 22, `${dmg}`, dmg >= 20 ? "#ffd966" : "#ffffff");
    m.vx = hitDir * (m.kind === "abyss_slime" ? 140 : 110);
    setMobState(m, "hit");
    if (m.hp <= 0) {
      m.dead = true;
      spawnSparks(m.x, m.flying ? m.y : m.y - m.hbH * 0.5, 24, "#ff5577", "#c47dff", 210);
      addFlashLight(m.x, m.flying ? m.y : m.y - 40, 135, 1.0, 0.35, 0.55, 2.5, 190, 0.28);
      if (opts.bossMode === "mobs" && mobs.every((o) => o.dead)) {
        banner = { title: "WAVE CLEARED", sub: "All 4 Gothic Mobs Defeated · Press [R] to Replay", color: "#ffd966" };
      }
    }
  }

  function updateMobs(dt) {
    if (!hasMobs() || !assets.enemiesManifest) return;
    for (const m of mobs) {
      const spec = assets.enemiesManifest.enemies[m.kind];
      if (!spec) continue;
      if (m.flashTimer > 0) m.flashTimer = Math.max(0, m.flashTimer - dt);
      if (m.atkCooldown > 0) m.atkCooldown = Math.max(0, m.atkCooldown - dt);
      m.bobPhase += dt * 3.4;

      if (m.dead) {
        m.deathFade = Math.max(0, m.deathFade - dt * 2.1);
        advanceEnemyAnim(m, spec.actions.hit, dt);
        continue;
      }

      const dx = player.x - m.x;
      const dy = (player.y - 48) - (m.flying ? m.y : (m.y - m.hbH * 0.5));
      const dist = Math.hypot(dx, dy);

      if (m.state === "hit") {
        m.x = Math.max(m.minX, Math.min(m.maxX, m.x + m.vx * dt));
        m.vx *= Math.pow(0.02, dt);
        advanceEnemyAnim(m, spec.actions.hit, dt);
        if (m.animTime >= 9 / 12) {
          setMobState(m, "idle");
          m.stateTimer = 0.32;
        }
        continue;
      }

      if (m.state === "attack") {
        const act = spec.actions.attack;
        advanceEnemyAnim(m, act, dt);

        if (m.ranged) {
          if (m.animFrame === 6 && !m.hitDealt) {
            m.hitDealt = true;
            playSfx("slash");
            const ox = m.x + m.facing * 36;
            const oy = m.y - 72;
            const tx = player.x - ox;
            const ty = (player.y - 46) - oy;
            const len = Math.max(1, Math.hypot(tx, ty));
            projectiles.push({ x: ox, y: oy, vx: (tx / len) * 210, vy: (ty / len) * 210, life: 2.6 });
            addFlashLight(ox, oy, 132, 1.0, 0.22, 0.36, 2.4, 180, 0.24);
          }
        } else {
          if (m.animFrame >= 4 && m.animFrame <= 7) {
            m.x = Math.max(m.minX, Math.min(m.maxX, m.x + m.facing * (m.kind === "shadow_bat" ? 135 : 85) * dt));
            if (m.flying) m.y += Math.sign(dy) * 55 * dt;
          }
          const isActive = m.animFrame >= 5 && m.animFrame <= 7;
          const playerIframes = player.dashTimer > 0 || player.invulnTimer > 0;
          if (isActive && !m.hitDealt && !playerIframes && player.state !== "death") {
            const reach = m.kind === "skeleton_knight" ? 115 : m.kind === "abyss_slime" ? 86 : 64;
            const hx0 = m.facing < 0 ? m.x - reach : m.x - 10;
            const hx1 = m.facing < 0 ? m.x + 10 : m.x + reach;
            const hy0 = m.flying ? (m.y - 26) : (m.y - m.hbH);
            const hy1 = m.flying ? (m.y + 26) : m.y;
            const px0 = player.x - 20, px1 = player.x + 20, py0 = player.y - 84, py1 = player.y;
            if (hx1 > px0 && hx0 < px1 && hy1 > py0 && hy0 < py1) {
              m.hitDealt = true;
              triggerPlayerHurt(m.facing, 1);
            }
          }
        }

        if (m.animTime >= act.num_frames / act.fps) {
          setMobState(m, "idle");
          m.atkCooldown = m.ranged ? 1.85 : 1.15;
          m.stateTimer = 0.45;
        }
        continue;
      }

      if (player.state === "death") {
        setMobState(m, "idle");
        advanceEnemyAnim(m, spec.actions.idle, dt);
        continue;
      }
      if (dist < m.aggro) m.facing = dx < 0 ? -1 : 1;
      m.stateTimer -= dt;

      if (m.flying) {
        const wantY = dist < m.aggro ? Math.max(115, Math.min(242, player.y - 68)) : (m.baseY + Math.sin(m.bobPhase) * 14);
        m.y += (wantY - m.y) * Math.min(1, dt * 2.5);
      }

      if (dist < m.atkRange && m.atkCooldown <= 0) {
        setMobState(m, "attack");
      } else if (dist < m.aggro && (!m.ranged || dist > 165)) {
        setMobState(m, "move");
        const hopMult = (m.kind === "abyss_slime") ? ((m.animFrame >= 4 && m.animFrame <= 8) ? 1.7 : 0.25) : 1.0;
        m.x = Math.max(m.minX, Math.min(m.maxX, m.x + m.facing * m.speed * hopMult * dt));
        advanceEnemyAnim(m, spec.actions.move, dt);
      } else {
        setMobState(m, "idle");
        advanceEnemyAnim(m, spec.actions.idle, dt);
      }
    }

    const playerIframes = player.dashTimer > 0 || player.invulnTimer > 0;
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (Math.random() < 0.45) {
        particles.push({ x: pr.x, y: pr.y, vx: (Math.random() - 0.5) * 28, vy: (Math.random() - 0.5) * 28, g: 0, life: 0.22, maxLife: 0.22, color: "#ff446e", size: 2 });
      }
      if (!playerIframes && player.state !== "death") {
        if (Math.abs(pr.x - player.x) < 22 && pr.y > player.y - 84 && pr.y < player.y) {
          triggerPlayerHurt(Math.sign(pr.vx) || -1, 1);
          projectiles.splice(i, 1);
          continue;
        }
      }
      if (pr.life <= 0 || pr.x < 0 || pr.x > WORLD_W || pr.y > GROUND_Y) {
        spawnSparks(pr.x, Math.min(pr.y, GROUND_Y - 2), 8, "#ff446e", "#ffd0d8", 110);
        projectiles.splice(i, 1);
      }
    }
  }

  function advanceEnemyAnim(m, act, dt) {
    m.animTime += dt;
    const raw = Math.floor(m.animTime * act.fps);
    const loopLen = act.loop ? Math.max(1, act.num_frames - 1) : act.num_frames;
    m.animFrame = act.loop ? (raw % loopLen) : Math.min(act.num_frames - 1, raw);
  }

  function updateBoss(dt) {
    const b = boss;
    if (!b || !hasBoss()) return;
    if (b.flashTimer > 0) b.flashTimer = Math.max(0, b.flashTimer - dt);
    if (b.hpTrail > b.hp) b.hpTrail = Math.max(b.hp, b.hpTrail - 72 * dt);

    if (b.dead) {
      b.deathFade = Math.max(0, b.deathFade - dt * 0.85);
      advanceAnim(b, assets.manifest.boss.actions.hit, dt);
      return;
    }

    const dx = player.x - b.x;
    const dist = Math.abs(dx);

    if (opts.bossMode === "dummy") {
      if (b.state === "hit") {
        b.stateTimer -= dt;
        b.x = Math.max(120, Math.min(WORLD_W - 120, b.x + b.vx * dt));
        b.vx *= Math.pow(0.03, dt);
        advanceAnim(b, assets.manifest.boss.actions.hit, dt);
        if (b.stateTimer <= 0) setBossState("idle");
      } else {
        b.facing = dx < 0 ? -1 : 1;
        setBossState("idle");
        advanceAnim(b, assets.manifest.boss.actions.idle, dt);
      }
      return;
    }

    if (b.state === "hit") {
      b.stateTimer -= dt;
      b.x = Math.max(120, Math.min(WORLD_W - 120, b.x + b.vx * dt));
      b.vx *= Math.pow(0.03, dt);
      advanceAnim(b, assets.manifest.boss.actions.hit, dt);
      if (b.stateTimer <= 0) {
        setBossState("idle");
        b.stateTimer = 0.55;
      }
      return;
    }

    if (b.state === "slam" || b.state === "cleave") {
      const act = assets.manifest.boss.actions[b.state];
      advanceAnim(b, act, dt);
      if (b.state === "cleave" && b.animFrame >= 6 && b.animFrame <= 12) {
        b.x = Math.max(120, Math.min(WORLD_W - 120, b.x + b.facing * 135 * dt));
      }
      if (b.state === "slam" && b.animFrame === 10 && !b.slamShockDone) {
        b.slamShockDone = true;
        playSfx("slam");
        addShake(7.5, 0.25);
        const ix = b.x + b.facing * 110;
        spawnSparks(ix, GROUND_Y - 6, 26, "#ff7755", "#ffe0a8", 220);
        // Blazing fiery ground shockwave light illuminating arches & stone bridge normals!
        addFlashLight(ix, GROUND_Y - 22, 138, 1.0, 0.44, 0.22, 3.6, 290, 0.36);
      }
      const isActive = b.state === "slam"
        ? (b.animFrame >= 9 && b.animFrame <= 13)
        : (b.animFrame >= 8 && b.animFrame <= 13);

      const playerIframes = player.dashTimer > 0 || player.invulnTimer > 0;
      if (isActive && !b.hitDealt && !playerIframes && player.state !== "death") {
        const reach = b.state === "cleave" ? 210 : 175;
        const hx0 = b.facing < 0 ? b.x - reach : b.x - 10;
        const hx1 = b.facing < 0 ? b.x + 10 : b.x + reach;
        const hy0 = b.state === "slam" ? GROUND_Y - 125 : GROUND_Y - 105;
        const hy1 = GROUND_Y;
        const px0 = player.x - 20, px1 = player.x + 20, py0 = player.y - 84, py1 = player.y;
        if (hx1 > px0 && hx0 < px1 && hy1 > py0 && hy0 < py1) {
          b.hitDealt = true;
          triggerPlayerHurt(b.facing, 1);
        }
      }

      if (b.animFrame >= act.frames - 1 && b.animTime >= act.frames / act.fps - 0.02) {
        setBossState("idle");
        b.stateTimer = 0.72;
      }
      return;
    }

    b.facing = dx < 0 ? -1 : 1;
    b.stateTimer -= dt;
    if (player.state === "death") {
      setBossState("idle");
      advanceAnim(b, assets.manifest.boss.actions.idle, dt);
      return;
    }

    if (b.state === "idle") {
      advanceAnim(b, assets.manifest.boss.actions.idle, dt);
      if (b.stateTimer <= 0) {
        if (dist < 195) {
          setBossState(Math.random() < 0.52 ? "slam" : "cleave");
        } else {
          setBossState("walk");
          b.stateTimer = 1.4;
        }
      }
    } else if (b.state === "walk") {
      b.x = Math.max(120, Math.min(WORLD_W - 120, b.x + b.facing * 72 * dt));
      advanceAnim(b, assets.manifest.boss.actions.walk, dt);
      if (dist < 170) {
        setBossState(Math.random() < 0.5 ? "slam" : "cleave");
      } else if (b.stateTimer <= 0) {
        setBossState("idle");
        b.stateTimer = 0.5;
      }
    }
  }

  function advanceAnim(ent, act, dt) {
    ent.animTime += dt;
    const raw = Math.floor(ent.animTime * act.fps);
    ent.animFrame = act.loop ? (raw % act.frames) : Math.min(act.frames - 1, raw);
  }

  function updateVfx(dt) {
    const bInfo = assets.manifest.vfx.dash_burst;
    for (let i = worldBursts.length - 1; i >= 0; i--) {
      const wb = worldBursts[i];
      wb.t += dt;
      wb.frame = Math.floor(wb.t * bInfo.fps);
      if (wb.frame >= bInfo.frames) worldBursts.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { particles.splice(i, 1); continue; }
      pt.vy += pt.g * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.y > GROUND_Y) { pt.y = GROUND_Y; pt.vy *= -0.35; pt.vx *= 0.6; }
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      const pp = popups[i];
      pp.life -= dt;
      pp.y += pp.vy * dt;
      pp.vy *= 0.92;
      if (pp.life <= 0) popups.splice(i, 1);
    }
    for (let i = flashLights.length - 1; i >= 0; i--) {
      flashLights[i].life -= dt;
      if (flashLights[i].life <= 0) flashLights.splice(i, 1);
    }
    for (const e of embers) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.phase += dt * 3;
      if (e.x < 0) e.x += WORLD_W;
      if (e.y < 10) e.y = GROUND_Y - 12;
    }
    // Emit subtle rising flame embers from each gothic brazier!
    const braz = assets.manifest.env?.brazier;
    if (braz && Math.random() < Math.min(0.65, dt * 36)) {
      const bx = BRAZIERS[Math.floor(Math.random() * BRAZIERS.length)];
      const fy = BRAZIER_Y - (braz.footY - braz.flameY);
      particles.push({
        x: bx + (Math.random() - 0.5) * 10,
        y: fy - 4,
        vx: (Math.random() - 0.5) * 18,
        vy: -24 - Math.random() * 28,
        g: -15,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        color: Math.random() < 0.5 ? "#ff6838" : "#ffd275",
        size: Math.random() < 0.75 ? 1 : 2,
      });
    }

    if (shakeT > 0) {
      shakeT = Math.max(0, shakeT - dt);
      if (shakeT === 0) shakeMag = 0;
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // COMPOSITE 3 PARALLAX G-BUFFERS (ALBEDO + NORMAL + DEPTH) -> WEBGL LIGHTING
  // ───────────────────────────────────────────────────────────────────────────
  function renderLitBackground(cx) {
    const env = assets.manifest.env;
    if (!env) return;

    const skyA = assets.img[env.far_sky.albedo];
    const skyN = assets.img[env.far_sky.normal];
    const skyD = assets.img[env.far_sky.depth];

    const archA = assets.img[env.mid_arches.albedo];
    const archN = assets.img[env.mid_arches.normal];
    const archD = assets.img[env.mid_arches.depth];

    const flrA = assets.img[env.bridge_floor.albedo];
    const flrN = assets.img[env.bridge_floor.normal];
    const flrD = assets.img[env.bridge_floor.depth];

    const platA = assets.img[env.platform.albedo];
    const platN = assets.img[env.platform.normal];
    const platD = assets.img[env.platform.depth];

    const brazA = assets.img[env.brazier.albedo];
    const brazN = assets.img[env.brazier.normal];
    const brazD = assets.img[env.brazier.depth];

    // Clear G-Buffers to deep night sky base
    gAlb.g.fillStyle = "#0b0d17";
    gAlb.g.fillRect(0, 0, W, H);
    gNor.g.fillStyle = "#8080ff";
    gNor.g.fillRect(0, 0, W, H);
    gDep.g.fillStyle = "#080808";
    gDep.g.fillRect(0, 0, W, H);

    // Helper to draw all 3 G-buffer maps at identical exact integer coordinates!
    const drawTri = (imA, imN, imD, dx, dy) => {
      const ix = Math.round(dx), iy = Math.round(dy);
      gAlb.g.drawImage(imA, ix, iy);
      gNor.g.drawImage(imN, ix, iy);
      gDep.g.drawImage(imD, ix, iy);
    };

    // Layer 0: Far Moonlit Sky & Cathedral Spires meeting the rear bridge curb (FLOOR_TOP_Y=282)
    const skyY = FLOOR_TOP_Y - env.far_sky.h; // 282 - 256 = 26
    const skyOff = Math.round(cx * 0.08) % env.far_sky.w;
    drawTri(skyA, skyN, skyD, -skyOff, skyY);
    if (skyOff > 0) drawTri(skyA, skyN, skyD, env.far_sky.w - skyOff, skyY);
    gAlb.g.fillStyle = "#0b0d17";
    gAlb.g.fillRect(0, 0, W, skyY + 1);

    // Layer 1: Transparent Gothic Cathedral Colonnade Arches seated cleanly behind the rear curb (y=282)
    const aw = env.mid_arches.w;
    const archScroll = Math.round(cx * 0.46);
    const startArch = -((archScroll % aw) + aw) % aw;
    const archY = FLOOR_TOP_Y - env.mid_arches.h; // 26
    gAlb.g.fillStyle = "#161826";
    gAlb.g.fillRect(0, 0, W, archY + 2);
    gAlb.g.fillStyle = "#262b42";
    gAlb.g.fillRect(0, archY - 2, W, 3);
    gNor.g.fillStyle = "#8070f8";
    gNor.g.fillRect(0, 0, W, archY + 2);
    gDep.g.fillStyle = "#888888";
    gDep.g.fillRect(0, 0, W, archY + 2);
    for (let x = startArch; x < W + aw; x += aw) {
      drawTri(archA, archN, archD, x, archY);
    }

    // Layer 2: 3/4 Elevated-Perspective Walkable Stone Bridge Floor (deck y=282..310, wall y=310..360!)
    const fw = env.bridge_floor.w;
    const flrScroll = Math.round(cx);
    const startFlr = -((flrScroll % fw) + fw) % fw;
    for (let x = startFlr; x < W + fw; x += fw) {
      drawTri(flrA, flrN, flrD, x, FLOOR_TOP_Y);
    }

    // Layer 3: Floating Carved Gothic Stone Platforms (1.0x world scroll!)
    for (const pl of PLATFORMS) {
      const sx = pl.x - cx - env.platform.leftX;
      if (sx + env.platform.w < -16 || sx > W + 16) continue;
      drawTri(platA, platN, platD, sx, pl.y - env.platform.topY);
    }

    // Layer 4: Standing Gothic Braziers along the rear bridge curb (BRAZIER_Y=290)
    for (const bx of BRAZIERS) {
      const sx = bx - cx - env.brazier.pivotX;
      if (sx + env.brazier.w < -16 || sx > W + 16) continue;
      drawTri(brazA, brazN, brazD, sx, BRAZIER_Y - env.brazier.footY);
    }

    // Assemble up to 8 real-time 3D dynamic point lights!
    const lights = [];

    // 1) Nearest visible Gothic Braziers (warm flickering orange-crimson firelight!)
    const flameYWorld = BRAZIER_Y - (env.brazier.footY - env.brazier.flameY);
    const sortedBraziers = BRAZIERS.map((bx, idx) => ({
      bx,
      idx,
      sx: bx - cx,
      distCenter: Math.abs((bx - cx) - W * 0.5),
    })).sort((a, b) => a.distCenter - b.distCenter);

    for (let i = 0; i < Math.min(3, sortedBraziers.length); i++) {
      const b = sortedBraziers[i];
      if (b.sx < -220 || b.sx > W + 220) continue;
      const flick = 0.88 + 0.14 * Math.sin(elapsedT * 11.3 + b.idx * 2.1) + 0.08 * Math.sin(elapsedT * 23.7 + b.idx);
      const jitterX = Math.sin(elapsedT * 15.0 + b.idx) * 2.0;
      const jitterY = Math.cos(elapsedT * 19.0 + b.idx) * 1.5;
      lights.push({
        x: b.sx + jitterX,
        y: flameYWorld + jitterY,
        z: 118,
        radius: 175,
        r: 1.0, g: 0.44, b: 0.18,
        intensity: 1.55 * flick,
      });
    }

    // 2) Player Dynamic Light (subtle rose-silver rapier aura -> BLAZING crimson-cyan on Dash!)
    if (player && player.state !== "death") {
      const isDash = player.dashTimer > 0;
      lights.push({
        x: player.x - cx + player.facing * (isDash ? 6 : 12),
        y: player.y - 34,
        z: 122,
        radius: isDash ? 175 : 100,
        r: isDash ? 1.0 : 0.92,
        g: isDash ? 0.36 : 0.72,
        b: isDash ? 0.62 : 0.88,
        intensity: isDash ? 1.85 : 0.55,
      });
    }

    // 3) Boss Abyssal Aura Light
    if (boss && hasBoss() && !boss.dead && Math.abs((boss.x - cx) - W * 0.5) < W * 0.85) {
      const slamWindup = boss.state === "slam" && boss.animFrame >= 4 && boss.animFrame <= 10;
      lights.push({
        x: boss.x - cx + boss.facing * 24,
        y: boss.y - 98,
        z: 125,
        radius: slamWindup ? 210 : 145,
        r: slamWindup ? 1.0 : 0.72,
        g: slamWindup ? 0.28 : 0.24,
        b: slamWindup ? 0.32 : 0.86,
        intensity: slamWindup ? 1.65 : 0.72,
      });
    }

    // 3.5) Flying Cultist Spell Orbs cast real-time crimson light across the normal-mapped arches!
    for (const pr of projectiles) {
      if (lights.length >= (opts.cursorTorch ? 7 : 8)) break;
      lights.push({
        x: pr.x - cx,
        y: pr.y,
        z: 126,
        radius: 135,
        r: 1.0, g: 0.22, b: 0.42,
        intensity: 1.85,
      });
    }

    // 4) Transient Combat Flash Lights (Dash Burst, Boss Slam Shockwave, Rapier Hit!)
    for (const fl of flashLights) {
      if (lights.length >= (opts.cursorTorch ? 7 : 8)) break;
      const fade = Math.max(0, fl.life / fl.maxLife);
      lights.push({
        x: fl.x - cx,
        y: fl.y,
        z: fl.z,
        radius: fl.radius,
        r: fl.r, g: fl.g, b: fl.b,
        intensity: fl.intensity * fade * fade,
      });
    }

    // 5) Optional Interactive Cursor Torch Light ([F] toggle)
    if (opts.cursorTorch && lights.length < 8) {
      lights.push({
        x: mouse.x,
        y: mouse.y,
        z: 132,
        radius: 210,
        r: 1.0, g: 0.86, b: 0.66,
        intensity: 2.15,
      });
    }

    if (lightRenderer) {
      const litCanvas = lightRenderer.render(gAlb.c, gNor.c, gDep.c, {
        moonDir: [0.36, -0.70, 0.60],
        moonCol: [0.80, 0.82, 1.0],
        moonInt: 0.70,
        ambient: [0.24, 0.25, 0.36],
        relief: 96.0,
        shadow: 0.50,
        spec: 0.48,
        fogAmt: 0.24,
        fogCol: [0.10, 0.11, 0.22],
        quantize: opts.quantize,
        viewMode: opts.viewMode,
        lights,
      });
      ctx.drawImage(litCanvas, 0, 0);
    } else {
      ctx.drawImage(gAlb.c, 0, 0);
    }

    // Drifting atmospheric embers (only in LIT / ALBEDO mode)
    if (opts.viewMode <= 1) {
      for (const e of embers) {
        const sx = Math.round(e.x - cx);
        if (sx < 0 || sx > W) continue;
        ctx.fillStyle = Math.sin(e.phase) > 0 ? "rgba(255,118,148,0.70)" : "rgba(255,212,145,0.50)";
        ctx.fillRect(sx, Math.round(e.y), e.size, e.size);
      }
    }
  }

  function drawSpriteUnified(spec, actionName, frame, worldX, worldY, facing, nativeFacing, alpha = 1.0, whiteFlash = false, rCamX = 0) {
    const act = spec.actions[actionName];
    const img = assets.img[act.file];
    if (!img) return;
    const sx = Math.round(worldX) - rCamX;
    const sy = Math.round(worldY);
    const flip = facing !== nativeFacing;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(sx, sy);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img, frame * spec.w, 0, spec.w, spec.h, -spec.pivotX, -spec.pivotY, spec.w, spec.h);
    if (whiteFlash) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.45;
      ctx.drawImage(img, frame * spec.w, 0, spec.w, spec.h, -spec.pivotX, -spec.pivotY, spec.w, spec.h);
    }
    ctx.restore();
  }

  function drawShadow(worldX, groundY, alt, radius, rCamX = 0) {
    const sx = Math.round(worldX) - rCamX;
    const fade = Math.max(0.22, 1.0 - alt / 220);
    const rx = Math.round(radius * fade);
    const ry = Math.max(2, Math.round(4 * fade));
    drawPixelEllipse(ctx, sx, Math.round(groundY) + 2, rx, ry, `rgba(4, 6, 12, ${(0.58 * fade).toFixed(2)})`);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // 100% MODEL-GENERATED 1x PIXEL-ART GOTHIC HUD
  // ───────────────────────────────────────────────────────────────────────────
  function drawHud() {
    const ui = assets.manifest.ui;
    if (!ui) return;

    // 1) Top-Left: Crimson Fencer Gothic Portrait Medallion + Ruby Hearts + Winged Dash Crest
    const portImg = assets.img[ui.portrait.file];
    const heartF = assets.img[ui.heart_full.file];
    const heartE = assets.img[ui.heart_empty.file];
    const dashIc = assets.img[ui.dash_icon.file];

    const px0 = 10, py0 = 8;
    // Slight hurt shake on portrait
    const hurtJit = player.hurtTimer > 0 ? Math.round(Math.sin(elapsedT * 65) * 2) : 0;
    ctx.drawImage(portImg, px0 + hurtJit, py0);

    // 5 Faceted Ruby Hearts right next to the medallion
    const hxStart = px0 + ui.portrait.w + 4;
    const hyStart = py0 + 3;
    for (let i = 0; i < player.maxHp; i++) {
      const hx = hxStart + i * 22;
      const filled = i < player.hp;
      ctx.drawImage(filled ? heartF : heartE, hx, filled ? hyStart : hyStart + 1);
    }

    // Winged Dash Speed Crest + Sleek Gothic Pixel Cooldown Bar
    const dx0 = hxStart;
    const dy0 = hyStart + 27;
    const cdFrac = 1 - Math.min(1, player.dashCooldown / DASH_CD);
    const dashReady = cdFrac >= 0.99;
    ctx.save();
    ctx.globalAlpha = dashReady ? 1.0 : 0.45;
    ctx.drawImage(dashIc, dx0, dy0);
    ctx.restore();

    // Ornate pixel gauge next to Dash Wing
    const gx = dx0 + ui.dash_icon.w + 3;
    const gy = dy0 + 9;
    const gw = 78, gh = 7;
    ctx.fillStyle = "#0a0c14";
    ctx.fillRect(gx - 2, gy - 2, gw + 4, gh + 4);
    ctx.fillStyle = "#525e80";
    ctx.fillRect(gx - 1, gy - 1, gw + 2, gh + 2);
    ctx.fillStyle = "#161a28";
    ctx.fillRect(gx, gy, gw, gh);
    const fillW = Math.round(gw * cdFrac);
    ctx.fillStyle = dashReady ? "#5fd8ff" : "#3a5c78";
    ctx.fillRect(gx, gy, fillW, gh);
    if (fillW > 0) {
      ctx.fillStyle = dashReady ? "#d8f6ff" : "#6c92b0";
      ctx.fillRect(gx, gy, fillW, 2);
    }

    // Active Lighting View badge (top-right, crisp 1x pixel bitmap font!)
    if (opts.viewMode !== 0) {
      const txt = `G-BUFFER: ${VIEW_LABELS[opts.viewMode]}`;
      const tw = measurePixelText(txt, 1) + 12;
      const bx = W - tw - 10;
      ctx.fillStyle = "#0a0d16";
      ctx.fillRect(bx, 10, tw, 15);
      ctx.fillStyle = "#6ed7ff";
      ctx.fillRect(bx, 10, tw, 1);
      ctx.fillRect(bx, 24, tw, 1);
      ctx.fillRect(bx, 10, 1, 15);
      ctx.fillRect(bx + tw - 1, 10, 1, 15);
      drawPixelText(ctx, txt, bx + 6, 14, "#eaf7ff", 1, "left", null);
    }

    // 2) Bottom-Center: Model-Generated Horned Gothic Boss HP Bar (shown in BOSS mode or once player nears Boss in ALL mode!)
    const showBossBar = boss && hasBoss() && !boss.dead && (opts.bossMode === "boss" || Math.abs(player.x - boss.x) < 520 || boss.hp < boss.maxHp);
    if (showBossBar) {
      const barImg = assets.img[ui.boss_bar.file];
      const bw = ui.boss_bar.w;
      const bh = ui.boss_bar.h;
      const bx = Math.round((W - bw) / 2);
      const by = H - bh + 1;
      const tr = ui.boss_bar.trough;

      // Boss Name in crisp 1x binary bitmap pixel font!
      const bTitle = "ABYSS HORNED KNIGHT";
      const btw = measurePixelText(bTitle, 1) + 12;
      ctx.fillStyle = "rgba(8, 10, 18, 0.84)";
      ctx.fillRect(Math.round(W / 2 - btw / 2), by + 7, btw, 11);
      drawPixelText(ctx, bTitle, W / 2, by + 9, "#f0eaf8", 1, "center", "#08090f");

      // Draw frame first, then fill recessed trough with pixel-perfect crimson + delayed gold damage trail!
      ctx.drawImage(barImg, bx, by);
      const tx = bx + tr.x + 1;
      const ty = by + tr.y + 1;
      const tw = tr.w - 2;
      const th = tr.h - 2;

      const trailFrac = Math.max(0, boss.hpTrail / boss.maxHp);
      const hpFrac = Math.max(0, boss.hp / boss.maxHp);

      ctx.fillStyle = "#180d14";
      ctx.fillRect(tx, ty, tw, th);
      ctx.fillStyle = "#e6a64c";
      ctx.fillRect(tx, ty, Math.round(tw * trailFrac), th);
      const fwHp = Math.round(tw * hpFrac);
      if (fwHp > 0) {
        ctx.fillStyle = "#b81d44";
        ctx.fillRect(tx, ty, fwHp, th);
        ctx.fillStyle = "#e63960";
        ctx.fillRect(tx, ty + 1, fwHp, Math.max(1, th - 4));
        ctx.fillStyle = "#ff9bb4";
        ctx.fillRect(tx, ty + 1, fwHp, 2);
      }
    }

    // 3) Center Victory / Defeat Overlay framed inside Model-Generated Gothic Plaque (crisp 1x/2x bitmap font!)
    if (banner) {
      const banImg = assets.img[ui.banner.file];
      const bx = Math.round((W - ui.banner.w) / 2);
      const by = Math.round((H - ui.banner.h) / 2) - 8;
      ctx.fillStyle = "rgba(6, 8, 14, 0.58)";
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(banImg, bx, by);
      drawPixelText(ctx, banner.title, W / 2, by + 15, banner.color, 2, "center", "#08090f");
      drawPixelText(ctx, banner.sub, W / 2, by + 36, "#d8dff2", 1, "center", "#08090f");
    }
  }

  function render() {
    // Snap camera to ONE exact integer pixel per frame so background, platforms, shadows & sprites NEVER swim by ±1px!
    const rCamX = Math.round(camX);

    ctx.save();
    if (shakeT > 0 && shakeMag > 0) {
      const ox = Math.round((Math.random() - 0.5) * 2 * shakeMag);
      const oy = Math.round((Math.random() - 0.5) * 2 * shakeMag);
      ctx.translate(ox, oy);
    }

    // 1) Real-Time WebGL Normal+Depth Lit Gothic Environment!
    renderLitBackground(rCamX);

    const fgAlphaScale = (opts.viewMode === 2 || opts.viewMode === 3) ? 0.25 : 1.0;

    // 2) Boss
    if (boss && hasBoss() && boss.deathFade > 0) {
      drawShadow(boss.x, GROUND_Y, 0, 58, rCamX);
      if (boss.state === "slam" && boss.animFrame >= 4 && boss.animFrame <= 9) {
        const tx = Math.round(boss.facing < 0 ? boss.x - 175 : boss.x - 10) - rCamX;
        ctx.fillStyle = "rgba(255, 65, 95, 0.28)";
        ctx.fillRect(tx, GROUND_Y - 3, 185, 5);
      }
      drawSpriteUnified(
        assets.manifest.boss,
        boss.state,
        boss.animFrame,
        boss.x,
        boss.y,
        boss.facing,
        -1,
        boss.deathFade * fgAlphaScale,
        boss.flashTimer > 0,
        rCamX
      );
      if (opts.showDebug) {
        const bx = Math.round(boss.x) - rCamX;
        ctx.fillStyle = "#ffd966";
        ctx.fillRect(bx - 52, boss.y - 188, 104, 1);
        ctx.fillRect(bx - 52, boss.y - 1, 104, 1);
        ctx.fillRect(bx - 52, boss.y - 188, 1, 188);
        ctx.fillRect(bx + 51, boss.y - 188, 1, 188);
        ctx.fillStyle = "#ff4466";
        ctx.fillRect(bx, boss.y - 196, 1, 200);
      }
    }

    // 2.5) 4 Gothic Enemy Mobs (unified pivot per enemy!)
    if (hasMobs() && assets.enemiesManifest) {
      for (const m of mobs) {
        if (m.deathFade <= 0) continue;
        const spec = assets.enemiesManifest.enemies[m.kind];
        const act = spec.actions[m.state];
        const img = assets.img[`enemies/${act.sheet_1x_rgba}`];
        if (!img) continue;

        let mShY = m.flying ? GROUND_Y : m.y;
        if (m.flying) {
          for (const pl of PLATFORMS) {
            if (m.x >= pl.x && m.x <= pl.x + pl.w && m.y < pl.y) mShY = Math.min(mShY, pl.y);
          }
        }
        drawShadow(m.x, mShY, Math.max(0, mShY - m.y), m.kind === "abyss_slime" ? 22 : 24, rCamX);

        const sx = Math.round(m.x) - rCamX;
        const sy = Math.round(m.y);
        const flip = m.facing !== -1;
        ctx.save();
        ctx.globalAlpha = m.deathFade * fgAlphaScale;
        ctx.translate(sx, sy);
        if (flip) ctx.scale(-1, 1);
        ctx.drawImage(
          img,
          m.animFrame * spec.frame_w_1x, 0, spec.frame_w_1x, spec.frame_h_1x,
          -spec.pivot_x_1x, -spec.pivot_y_1x, spec.frame_w_1x, spec.frame_h_1x
        );
        if (m.flashTimer > 0) {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.5;
          ctx.drawImage(
            img,
            m.animFrame * spec.frame_w_1x, 0, spec.frame_w_1x, spec.frame_h_1x,
            -spec.pivot_x_1x, -spec.pivot_y_1x, spec.frame_w_1x, spec.frame_h_1x
          );
        }
        ctx.restore();

        if (!m.dead && m.hp < m.maxHp) {
          const bw = 34, bx = sx - 17;
          const by = Math.round(m.flying ? sy - 38 : sy - m.hbH - 12);
          ctx.fillStyle = "#0a0c14";
          ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
          ctx.fillStyle = "#321824";
          ctx.fillRect(bx, by, bw, 3);
          ctx.fillStyle = "#e63e64";
          ctx.fillRect(bx, by, Math.round(bw * (m.hp / m.maxHp)), 3);
        }
      }
    }

    // 2.6) Cultist Mage Crimson Spell Orbs (crisp 1x pixel fireballs!)
    for (const pr of projectiles) {
      const sx = Math.round(pr.x) - rCamX;
      const sy = Math.round(pr.y);
      ctx.fillStyle = "rgba(255, 52, 92, 0.35)";
      ctx.fillRect(sx - 7, sy - 7, 14, 14);
      ctx.fillStyle = "#e62e58";
      ctx.fillRect(sx - 4, sy - 4, 8, 8);
      ctx.fillStyle = "#ffd6e0";
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    }

    // 3) World-space Dash Sonic Burst Rings
    const bSpec = assets.manifest.vfx.dash_burst;
    const bImg = assets.img[bSpec.file];
    for (const wb of worldBursts) {
      const sx = Math.round(wb.x) - rCamX;
      const sy = Math.round(wb.y);
      ctx.save();
      ctx.globalAlpha = fgAlphaScale;
      ctx.translate(sx, sy);
      if (wb.facing < 0) ctx.scale(-1, 1);
      ctx.drawImage(bImg, wb.frame * bSpec.w, 0, bSpec.w, bSpec.h, -(bSpec.w >> 1), -(bSpec.h >> 1), bSpec.w, bSpec.h);
      ctx.restore();
    }

    // 4) Player shadow & sprite
    let shadowY = GROUND_Y;
    for (const pl of PLATFORMS) {
      if (player.x >= pl.x - 8 && player.x <= pl.x + pl.w + 8 && player.y <= pl.y + 2) {
        shadowY = Math.min(shadowY, pl.y);
      }
    }
    drawShadow(player.x, shadowY, Math.max(0, shadowY - player.y), 15, rCamX);

    const blinkAlpha = (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 24) % 2 === 0) ? 0.45 : 1.0;
    const pAct = (player.state === "dash_glide" && opts.dashVfx) ? "dash_glide_vfx" : player.state;
    drawSpriteUnified(
      assets.manifest.fencer,
      pAct,
      player.animFrame,
      player.x,
      player.y,
      player.facing,
      1,
      blinkAlpha * fgAlphaScale,
      false,
      rCamX
    );

    if (opts.showDebug) {
      const px = Math.round(player.x) - rCamX;
      const py = Math.round(player.y);
      ctx.fillStyle = "rgba(255, 64, 96, 0.85)";
      ctx.fillRect(px, py - 140, 1, 150);
      ctx.fillStyle = "rgba(80, 240, 130, 0.85)";
      ctx.fillRect(px - 36, py, 72, 1);
      ctx.fillStyle = "#6ed7ff";
      ctx.fillRect(px - 20, py - 84, 40, 1);
      ctx.fillRect(px - 20, py - 1, 40, 1);
      ctx.fillRect(px - 20, py - 84, 1, 84);
      ctx.fillRect(px + 19, py - 84, 1, 84);
      if (player.atkTimer > 0) {
        const reach = player.atkVariant === "thrust_a" ? 128 : 108;
        const hx0 = player.facing > 0 ? px + 8 : px - reach;
        const hw = reach - 8;
        ctx.fillStyle = "#ff4b72";
        ctx.fillRect(hx0, py - 88, hw, 1);
        ctx.fillRect(hx0, py - 17, hw, 1);
        ctx.fillRect(hx0, py - 88, 1, 72);
        ctx.fillRect(hx0 + hw - 1, py - 88, 1, 72);
      }
    }

    // 5) Crisp 1x particles & crisp 1x bitmap pixel damage numbers
    for (const pt of particles) {
      const sx = Math.round(pt.x) - rCamX;
      if (sx < -4 || sx > W + 4) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / pt.maxLife)) * fgAlphaScale;
      ctx.fillStyle = pt.color;
      ctx.fillRect(sx, Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    for (const pp of popups) {
      ctx.globalAlpha = Math.max(0, Math.min(1, pp.life / pp.maxLife));
      drawPixelText(ctx, pp.text, Math.round(pp.x) - rCamX, Math.round(pp.y), pp.color, 1, "center", "#080a10");
    }
    ctx.globalAlpha = 1;

    // Optional cursor light crisp 1x pixel crosshair (zero AA arc!)
    if (opts.cursorTorch && mouse.inside) {
      const mx = Math.round(mouse.x), my = Math.round(mouse.y);
      ctx.fillStyle = "#ffe0a0";
      ctx.fillRect(mx - 4, my, 3, 1);
      ctx.fillRect(mx + 2, my, 3, 1);
      ctx.fillRect(mx, my - 4, 1, 3);
      ctx.fillRect(mx, my + 2, 1, 3);
    }

    ctx.restore();
    drawHud();
  }

  let lastTs = performance.now();
  function loop(ts) {
    const rawDt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    const dt = rawDt * opts.timeScale;
    elapsedT += dt;

    if (hitstop > 0) {
      hitstop = Math.max(0, hitstop - rawDt);
    } else {
      updatePlayer(dt);
      updateMobs(dt);
      updateBoss(dt);
      updateVfx(dt);

      const targetCam = Math.max(0, Math.min(WORLD_W - W, player.x + player.facing * 42 - W * 0.5));
      camX += (targetCam - camX) * Math.min(1, dt * 7.5);
    }

    render();

    if (readout && player) {
      readout.textContent = `PIXEL-PERFECT ${pixelScaleK}× (${W * pixelScaleK}×${H * pixelScaleK}) · ${VIEW_LABELS[opts.viewMode]} · ${player.state.toUpperCase()} [f${String(player.animFrame).padStart(2, "0")}]`;
    }
    pressed.clear();
    requestAnimationFrame(loop);
  }

  loadAllAssets().then(() => {
    fitCanvasInteger();
    resetGame();
    document.getElementById("loading").classList.add("hidden");
    requestAnimationFrame(loop);
  }).catch((err) => {
    console.error("Failed to load assets:", err);
    const title = document.querySelector(".loader-title");
    if (title) title.textContent = "ASSET LOAD ERROR — RUN VIA LOCAL HTTP SERVER";
  });
})();
