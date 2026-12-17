/* CRIMSON FENCER — Playable 2D Pixel-Art Action Platformer & Boss Arena
 * Zero-dependency HTML5 Canvas 2D + Web Audio Synth SFX
 * Logical 1x pixel space: 640x360 (scaled crisp nearest-neighbor)
 */
(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const W = 640;
  const H = 360;
  const WORLD_W = 1360;
  const GROUND_Y = 308;

  // Elevated stone platforms (one-way jump-through from below!)
  const PLATFORMS = [
    { x: 165, y: 214, w: 148 },
    { x: 560, y: 196, w: 176 },
    { x: 960, y: 214, w: 148 },
  ];

  // Runtime toggles
  const opts = {
    bossMode: "fight", // "fight" | "dummy" | "off"
    dashVfx: true,
    showDebug: false,
    timeScale: 1.0,
    sfx: true,
  };

  // Web Audio retro action synthesizer (zero external audio files!)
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

  // Asset loader
  const assets = { manifest: null, img: {} };
  async function loadAllAssets() {
    const res = await fetch("assets/game_manifest.json");
    const man = await res.json();
    assets.manifest = man;

    const files = new Set();
    for (const a of Object.values(man.fencer.actions)) files.add(a.file);
    for (const a of Object.values(man.boss.actions)) files.add(a.file);
    files.add(man.vfx.dash_burst.file);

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

  // Input state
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

  // UI button bindings
  const btnMode = document.getElementById("btn-mode");
  const btnVfx = document.getElementById("btn-vfx");
  const btnDebug = document.getElementById("btn-debug");
  const btnSlow = document.getElementById("btn-slow");
  const btnSfx = document.getElementById("btn-sfx");
  const btnReset = document.getElementById("btn-reset");
  const readout = document.getElementById("state-readout");

  function syncButtons() {
    btnMode.textContent = `Boss: ${opts.bossMode.toUpperCase()}`;
    btnMode.classList.toggle("active", opts.bossMode !== "off");
    btnVfx.textContent = `Dash VFX: ${opts.dashVfx ? "ON" : "OFF"}`;
    btnVfx.classList.toggle("active", opts.dashVfx);
    btnDebug.textContent = `Pivot/Box: ${opts.showDebug ? "ON" : "OFF"}`;
    btnDebug.classList.toggle("active", opts.showDebug);
    btnSlow.textContent = `Speed: ${opts.timeScale.toFixed(2).replace(/\.00$/, ".0")}×`;
    btnSlow.classList.toggle("active", opts.timeScale < 1.0);
    btnSfx.textContent = `SFX: ${opts.sfx ? "ON" : "OFF"}`;
    btnSfx.classList.toggle("active", opts.sfx);
  }
  function cycleBossMode() {
    opts.bossMode = opts.bossMode === "fight" ? "dummy" : opts.bossMode === "dummy" ? "off" : "fight";
    syncButtons();
  }
  function toggleDashVfx() { opts.dashVfx = !opts.dashVfx; syncButtons(); }
  function toggleDebug() { opts.showDebug = !opts.showDebug; syncButtons(); }
  function cycleSpeed() { opts.timeScale = opts.timeScale === 1.0 ? 0.5 : opts.timeScale === 0.5 ? 0.25 : 1.0; syncButtons(); }
  function toggleSfx() { opts.sfx = !opts.sfx; syncButtons(); }

  btnMode.onclick = cycleBossMode;
  btnVfx.onclick = toggleDashVfx;
  btnDebug.onclick = toggleDebug;
  btnSlow.onclick = cycleSpeed;
  btnSfx.onclick = toggleSfx;
  btnReset.onclick = () => resetGame();
  syncButtons();

  // World VFX & Particles (pure 1x pixel art!)
  let particles = [];
  let worldBursts = [];
  let popups = [];
  let embers = [];
  let hitstop = 0;
  let shakeMag = 0;
  let shakeT = 0;
  let camX = 0;
  let banner = null;

  for (let i = 0; i < 36; i++) {
    embers.push({
      x: Math.random() * WORLD_W,
      y: 40 + Math.random() * (GROUND_Y - 50),
      vx: -6 - Math.random() * 14,
      vy: -4 - Math.random() * 12,
      size: Math.random() < 0.7 ? 1 : 2,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function addShake(mag, dur = 0.14) {
    shakeMag = Math.max(shakeMag, mag);
    shakeT = Math.max(shakeT, dur);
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

  function makePlayer() {
    return {
      x: 340,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing: 1, // 1 = right, -1 = left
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
      x: 920,
      y: GROUND_Y,
      vx: 0,
      facing: -1, // -1 = left (native sprite facing!), 1 = right
      hp: 240,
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
    spawnSparks(player.x, player.y - 54, 14, "#ff4b72", "#ffffff", 180);
    spawnPopup(player.x, player.y - 102, `-${dmg}`, "#ff5e82");
    if (player.hp <= 0) {
      triggerPlayerDeath();
      return;
    }
    player.hurtTimer = 0.36;
    player.invulnTimer = 1.05;
    player.dashTimer = 0;
    player.atkTimer = 0;
    player.vx = knockDir * 170;
    player.vy = -140;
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
    banner = { title: "DEFEATED", sub: "Press [R] to Retry", color: "#ff5c80" };
  }

  function resetGame() {
    player = makePlayer();
    boss = makeBoss();
    particles = [];
    worldBursts = [];
    popups = [];
    hitstop = 0;
    shakeMag = 0;
    shakeT = 0;
    banner = null;
    camX = Math.max(0, Math.min(WORLD_W - W, player.x - W * 0.4));
  }

  // Physics constants (tuned for snappy Hollow Knight / Luna Nights feel!)
  const MOVE_SPEED = 195;
  const GROUND_ACCEL = 1900;
  const AIR_ACCEL = 1250;
  const GRAVITY = 1280;
  const FALL_GRAVITY = 1580;
  const MAX_FALL = 520;
  const JUMP_VEL = -465;
  const DOUBLE_JUMP_VEL = -420;
  const DASH_SPEED = 490;
  const DASH_DUR = 0.22;
  const DASH_CD = 0.34;

  function updatePlayer(dt) {
    const p = player;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);

    // Advance death animation
    if (p.state === "death") {
      p.vy = Math.min(MAX_FALL, p.vy + FALL_GRAVITY * dt);
      p.y += p.vy * dt;
      if (p.y >= GROUND_Y) { p.y = GROUND_Y; p.vy = 0; p.onGround = true; }
      advanceAnim(p, assets.manifest.fencer.actions.death, dt);
      return;
    }

    // Hurt stagger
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

    // Input direction
    let moveDir = 0;
    if (anyHeld(leftCodes)) moveDir -= 1;
    if (anyHeld(rightCodes)) moveDir += 1;

    // Coyote & Jump Buffer timers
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

    // ZERO-LAG DASH (works instantly from Idle, Run, Jump, Fall, or Attack cancel!)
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
      // Spawn world-space 4-frame 1x pixel sonic burst ring at takeoff point!
      if (opts.dashVfx) {
        worldBursts.push({
          x: p.x - p.dashDir * 14,
          y: p.y - 46,
          facing: p.dashDir,
          t: 0,
          frame: 0,
        });
      }
    }

    // Active Dash Physics
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      // Snappy burst-to-ease-out velocity curve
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

    // Attack Trigger (2-hit Rapier Thrust Combo: Thrust B quick -> Thrust A heavy)
    if ((anyPressed(atkCodes) || pressed.has("MouseLeft")) && p.atkTimer <= 0) {
      if (moveDir !== 0) p.facing = moveDir;
      p.atkCombo = (p.atkCombo + 1) % 2;
      p.atkVariant = p.atkCombo === 1 ? "thrust_b" : "thrust_a";
      const actInfo = assets.manifest.fencer.actions[p.atkVariant];
      p.atkTimer = actInfo.frames / actInfo.fps;
      p.atkHitDone = false;
      setPlayerState(p.atkVariant);
      playSfx("slash");
      // Slight forward lunge on attack!
      p.vx = p.facing * (p.atkVariant === "thrust_a" ? 135 : 95);
    }

    // Jump execution (ZERO ground-crouch lag: immediate Jump Rise on frame 0!)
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
      }
    }

    // Variable jump height cut when releasing Jump early
    if (!anyHeld(heldJumpCodes) && p.vy < -170) {
      p.vy *= 0.56;
    }

    // Horizontal acceleration
    if (p.atkTimer > 0) {
      p.atkTimer -= dt;
      p.vx *= Math.pow(0.02, dt);
      // Active thrust hitbox window (frames 3..7 for thrust_b, 5..12 for thrust_a)
      const activeHit = p.atkVariant === "thrust_b"
        ? (p.animFrame >= 2 && p.animFrame <= 7)
        : (p.animFrame >= 5 && p.animFrame <= 12);
      if (activeHit && !p.atkHitDone && boss && !boss.dead && opts.bossMode !== "off") {
        const reach = p.atkVariant === "thrust_a" ? 128 : 108;
        const hx0 = p.facing > 0 ? p.x + 8 : p.x - reach;
        const hx1 = p.facing > 0 ? p.x + reach : p.x - 8;
        const hy0 = p.y - 88;
        const hy1 = p.y - 16;
        // Boss hurtbox
        const bx0 = boss.x - 52, bx1 = boss.x + 52, by0 = boss.y - 188, by1 = boss.y;
        if (hx1 > bx0 && hx0 < bx1 && hy1 > by0 && hy0 < by1) {
          p.atkHitDone = true;
          const dmg = p.atkVariant === "thrust_a" ? 24 : 16;
          damageBoss(dmg, p.facing, (hx0 + hx1) * 0.5, p.y - 62);
        }
      }
    } else {
      if (moveDir !== 0) p.facing = moveDir;
      const targetVx = moveDir * MOVE_SPEED;
      const accel = p.onGround ? GROUND_ACCEL : AIR_ACCEL;
      if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
      else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);
    }

    // Gravity & vertical integration + one-way platform landing
    const prevY = p.y;
    const g = p.vy < 0 ? GRAVITY : FALL_GRAVITY;
    p.vy = Math.min(MAX_FALL, p.vy + g * dt);
    p.x = Math.max(36, Math.min(WORLD_W - 36, p.x + p.vx * dt));
    p.y += p.vy * dt;

    p.onGround = false;
    // Check one-way elevated platforms (falling onto them from above, unless holding Down/S)
    const dropThrough = keys.has("KeyS") || keys.has("ArrowDown");
    if (p.vy >= 0 && !dropThrough) {
      for (const pl of PLATFORMS) {
        if (p.x >= pl.x - 14 && p.x <= pl.x + pl.w + 14 && prevY <= pl.y + 4 && p.y >= pl.y) {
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

    // Animation state machine (clean zero-lag state transitions!)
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
    spawnPopup(sx, sy - 26, `${dmg}`, dmg >= 20 ? "#ffd966" : "#ffffff");

    if (boss.hp <= 0) {
      boss.dead = true;
      setBossState("hit");
      playSfx("slam");
      addShake(10, 0.45);
      spawnSparks(boss.x, boss.y - 90, 48, "#ff5577", "#ffcf70", 260);
      banner = { title: "BOSS VANQUISHED", sub: "Abyss Horned Knight Defeated · Press [R] to Rematch", color: "#ffd966" };
      return;
    }

    if (boss.poise <= 0) {
      boss.poise = boss.maxPoise;
      setBossState("hit");
      boss.stateTimer = 11 / 12;
      boss.vx = hitDir * 70;
      spawnPopup(boss.x, boss.y - 196, "STAGGER!", "#6ed7ff");
    }
  }

  function updateBoss(dt) {
    const b = boss;
    if (!b || opts.bossMode === "off") return;
    if (b.flashTimer > 0) b.flashTimer = Math.max(0, b.flashTimer - dt);

    if (b.dead) {
      b.deathFade = Math.max(0, b.deathFade - dt * 0.85);
      advanceAnim(b, assets.manifest.boss.actions.hit, dt);
      return;
    }

    const dx = player.x - b.x;
    const dist = Math.abs(dx);

    // Dummy mode: stays idle except for stagger flinch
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

    // Active Boss AI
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
      // Forward lunge during cleave frames 6..12
      if (b.state === "cleave" && b.animFrame >= 6 && b.animFrame <= 12) {
        b.x = Math.max(120, Math.min(WORLD_W - 120, b.x + b.facing * 135 * dt));
      }
      // Slam impact shockwave on frame 10!
      if (b.state === "slam" && b.animFrame === 10 && !b.slamShockDone) {
        b.slamShockDone = true;
        playSfx("slam");
        addShake(7.5, 0.25);
        spawnSparks(b.x + b.facing * 110, GROUND_Y - 6, 26, "#ff7755", "#ffe0a8", 220);
      }
      // Active boss weapon hitbox window
      const isActive = b.state === "slam"
        ? (b.animFrame >= 9 && b.animFrame <= 13)
        : (b.animFrame >= 8 && b.animFrame <= 13);

      // Dash grants crisp i-frames so you can dash straight through boss attacks!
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

    // Idle / Walk decision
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
    if (act.loop) {
      ent.animFrame = raw % act.frames;
    } else {
      ent.animFrame = Math.min(act.frames - 1, raw);
    }
  }

  function updateVfx(dt) {
    // World-space Dash Burst Rings
    const bInfo = assets.manifest.vfx.dash_burst;
    for (let i = worldBursts.length - 1; i >= 0; i--) {
      const wb = worldBursts[i];
      wb.t += dt;
      wb.frame = Math.floor(wb.t * bInfo.fps);
      if (wb.frame >= bInfo.frames) worldBursts.splice(i, 1);
    }
    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { particles.splice(i, 1); continue; }
      pt.vy += pt.g * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.y > GROUND_Y) { pt.y = GROUND_Y; pt.vy *= -0.35; pt.vx *= 0.6; }
    }
    // Floating damage numbers
    for (let i = popups.length - 1; i >= 0; i--) {
      const pp = popups[i];
      pp.life -= dt;
      pp.y += pp.vy * dt;
      pp.vy *= 0.92;
      if (pp.life <= 0) popups.splice(i, 1);
    }
    // Ambient embers
    for (const e of embers) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.phase += dt * 3;
      if (e.x < 0) e.x += WORLD_W;
      if (e.y < 10) e.y = GROUND_Y - 12;
    }
    if (shakeT > 0) {
      shakeT = Math.max(0, shakeT - dt);
      if (shakeT === 0) shakeMag = 0;
    }
  }

  // Rendering (100% crisp integer pixel coordinates!)
  function drawBackground(cx) {
    // Deep gothic night sky bands (pixel-banded gradient, zero blur!)
    const bands = ["#0d101b", "#111525", "#161b2f", "#1c2239", "#222944"];
    const bh = Math.ceil(GROUND_Y / bands.length);
    for (let i = 0; i < bands.length; i++) {
      ctx.fillStyle = bands[i];
      ctx.fillRect(0, i * bh, W, bh + 1);
    }

    // Crisp pixel Blood-Silver Moon (0.06x parallax)
    const mx = Math.round(480 - cx * 0.06);
    const my = 72;
    ctx.fillStyle = "rgba(235, 92, 126, 0.10)";
    ctx.fillRect(mx - 42, my - 42, 84, 84);
    ctx.fillStyle = "rgba(240, 214, 224, 0.14)";
    ctx.beginPath(); ctx.arc(mx, my, 32, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#efe7ee";
    ctx.beginPath(); ctx.arc(mx, my, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#161b2f";
    ctx.beginPath(); ctx.arc(mx + 8, my - 5, 20, 0, Math.PI * 2); ctx.fill();

    // Far cathedral spires & gothic arches (0.25x parallax)
    const farOff = Math.round(cx * 0.25);
    ctx.fillStyle = "#131727";
    for (let x = -120; x < W + 160; x += 120) {
      const px = x - (farOff % 120);
      ctx.fillRect(px, 88, 22, GROUND_Y - 88);
      ctx.fillRect(px + 22, 118, 98, 12);
      ctx.fillRect(px + 4, 58, 14, 30);
      ctx.fillRect(px + 8, 38, 6, 20);
    }

    // Mid cathedral pillars & stained crimson slit windows (0.5x parallax)
    const midOff = Math.round(cx * 0.5);
    for (let x = -180; x < W + 180; x += 160) {
      const px = x - (midOff % 160);
      ctx.fillStyle = "#1a2034";
      ctx.fillRect(px, 46, 30, GROUND_Y - 46);
      ctx.fillStyle = "#242c47";
      ctx.fillRect(px + 2, 46, 4, GROUND_Y - 46);
      // Glowing crimson gothic lancet window
      ctx.fillStyle = "#3a192a";
      ctx.fillRect(px + 72, 124, 18, 72);
      ctx.fillStyle = "#6c243c";
      ctx.fillRect(px + 76, 130, 10, 60);
      ctx.fillStyle = "#242c47";
      ctx.fillRect(px + 72, 158, 18, 3);
      ctx.fillRect(px + 80, 124, 2, 72);
    }

    // Stone bridge floor (1.0x world scroll!)
    ctx.fillStyle = "#151926";
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = "#485678";
    ctx.fillRect(0, GROUND_Y, W, 3);
    ctx.fillStyle = "#262f46";
    ctx.fillRect(0, GROUND_Y + 3, W, 4);
    for (let wx = 0; wx < WORLD_W; wx += 40) {
      const sx = Math.round(wx - cx);
      if (sx < -40 || sx > W + 40) continue;
      ctx.fillStyle = "#2f3a56";
      ctx.fillRect(sx, GROUND_Y + 7, 2, 16);
      ctx.fillStyle = "#1d2436";
      ctx.fillRect(sx + 20, GROUND_Y + 23, 2, 24);
    }
    // Arena boundary crimson braziers
    for (const bx of [32, WORLD_W - 32]) {
      const sx = Math.round(bx - cx);
      ctx.fillStyle = "#2c344d";
      ctx.fillRect(sx - 6, GROUND_Y - 38, 12, 38);
      ctx.fillStyle = "#e63e64";
      ctx.fillRect(sx - 4, GROUND_Y - 44, 8, 6);
      ctx.fillStyle = "#ffcf70";
      ctx.fillRect(sx - 2, GROUND_Y - 47, 4, 4);
    }

    // Elevated floating stone platforms
    for (const pl of PLATFORMS) {
      const sx = Math.round(pl.x - cx);
      if (sx + pl.w < 0 || sx > W) continue;
      ctx.fillStyle = "#1b2133";
      ctx.fillRect(sx, pl.y, pl.w, 12);
      ctx.fillStyle = "#5a6b96";
      ctx.fillRect(sx, pl.y, pl.w, 2);
      ctx.fillStyle = "#313c59";
      ctx.fillRect(sx + 4, pl.y + 12, pl.w - 8, 4);
      for (let tx = 16; tx < pl.w - 8; tx += 24) {
        ctx.fillStyle = "#2b344d";
        ctx.fillRect(sx + tx, pl.y + 3, 2, 8);
      }
    }

    // Drifting ambient embers
    for (const e of embers) {
      const sx = Math.round(e.x - cx);
      if (sx < 0 || sx > W) continue;
      ctx.fillStyle = Math.sin(e.phase) > 0 ? "rgba(255,110,145,0.65)" : "rgba(255,210,150,0.45)";
      ctx.fillRect(sx, Math.round(e.y), e.size, e.size);
    }
  }

  function drawSpriteUnified(spec, actionName, frame, worldX, worldY, facing, nativeFacing, alpha = 1.0, whiteFlash = false) {
    const act = spec.actions[actionName];
    const img = assets.img[act.file];
    if (!img) return;
    const sx = Math.round(worldX - camX);
    const sy = Math.round(worldY);
    const flip = facing !== nativeFacing;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(sx, sy);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(
      img,
      frame * spec.w, 0, spec.w, spec.h,
      -spec.pivotX, -spec.pivotY, spec.w, spec.h
    );
    if (whiteFlash) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.45;
      ctx.drawImage(
        img,
        frame * spec.w, 0, spec.w, spec.h,
        -spec.pivotX, -spec.pivotY, spec.w, spec.h
      );
    }
    ctx.restore();
  }

  function drawShadow(worldX, groundY, alt, radius) {
    const sx = Math.round(worldX - camX);
    const fade = Math.max(0.22, 1.0 - alt / 220);
    const rx = Math.round(radius * fade);
    const ry = Math.max(2, Math.round(4 * fade));
    ctx.fillStyle = `rgba(5, 7, 12, ${(0.55 * fade).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(sx, groundY + 1, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHud() {
    // Player Crimson Hearts (top-left)
    for (let i = 0; i < player.maxHp; i++) {
      const hx = 14 + i * 18;
      const hy = 12;
      const filled = i < player.hp;
      ctx.fillStyle = "#181d2b";
      ctx.fillRect(hx - 1, hy - 1, 14, 12);
      ctx.fillStyle = filled ? "#e63e64" : "#2c344a";
      ctx.fillRect(hx + 1, hy, 4, 4);
      ctx.fillRect(hx + 7, hy, 4, 4);
      ctx.fillRect(hx, hy + 2, 12, 4);
      ctx.fillRect(hx + 2, hy + 6, 8, 2);
      ctx.fillRect(hx + 4, hy + 8, 4, 2);
      if (filled) {
        ctx.fillStyle = "#ffadc2";
        ctx.fillRect(hx + 2, hy + 1, 2, 2);
      }
    }

    // Dash Cooldown & Air-Dash Indicator bar under hearts
    const cdFrac = 1 - Math.min(1, player.dashCooldown / DASH_CD);
    ctx.fillStyle = "#151a28";
    ctx.fillRect(14, 29, 76, 6);
    ctx.fillStyle = cdFrac >= 1 ? "#6ed7ff" : "#4b6d8a";
    ctx.fillRect(15, 30, Math.round(74 * cdFrac), 4);
    ctx.fillStyle = "#9fb0d0";
    ctx.font = "bold 8px monospace";
    ctx.fillText("DASH", 94, 35);

    // Souls-like Boss HP Bar (bottom center)
    if (boss && opts.bossMode !== "off" && !boss.dead) {
      const bw = 340, bh = 8;
      const bx = Math.round((W - bw) / 2);
      const by = H - 24;
      ctx.fillStyle = "#e8eaf5";
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillText(opts.bossMode === "dummy" ? "ABYSS HORNED KNIGHT (DUMMY)" : "ABYSS HORNED KNIGHT", W / 2, by - 5);
      ctx.textAlign = "left";

      ctx.fillStyle = "#121520";
      ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      ctx.fillStyle = "#2b1b26";
      ctx.fillRect(bx, by, bw, bh);
      const frac = Math.max(0, boss.hp / boss.maxHp);
      ctx.fillStyle = "#d93258";
      ctx.fillRect(bx, by, Math.round(bw * frac), bh);
      ctx.fillStyle = "#ff7c9c";
      ctx.fillRect(bx, by, Math.round(bw * frac), 2);
    }

    // Victory / Defeat Overlay Banner
    if (banner) {
      ctx.fillStyle = "rgba(8, 10, 16, 0.58)";
      ctx.fillRect(0, H / 2 - 40, W, 80);
      ctx.fillStyle = banner.color;
      ctx.font = "bold 24px monospace";
      ctx.textAlign = "center";
      ctx.fillText(banner.title, W / 2, H / 2 - 2);
      ctx.fillStyle = "#d6dcf0";
      ctx.font = "bold 10px monospace";
      ctx.fillText(banner.sub, W / 2, H / 2 + 20);
      ctx.textAlign = "left";
    }
  }

  function render() {
    ctx.save();
    if (shakeT > 0 && shakeMag > 0) {
      const ox = Math.round((Math.random() - 0.5) * 2 * shakeMag);
      const oy = Math.round((Math.random() - 0.5) * 2 * shakeMag);
      ctx.translate(ox, oy);
    }

    drawBackground(camX);

    // Boss (drawn behind player so player's crisp blade pops on top!)
    if (boss && opts.bossMode !== "off" && boss.deathFade > 0) {
      drawShadow(boss.x, GROUND_Y, 0, 58);
      // Crimson floor telegraph highlight during Slam windup (frames 4..9)!
      if (boss.state === "slam" && boss.animFrame >= 4 && boss.animFrame <= 9) {
        const tx = Math.round((boss.facing < 0 ? boss.x - 175 : boss.x - 10) - camX);
        ctx.fillStyle = "rgba(255, 65, 95, 0.24)";
        ctx.fillRect(tx, GROUND_Y - 4, 185, 6);
      }
      drawSpriteUnified(
        assets.manifest.boss,
        boss.state,
        boss.animFrame,
        boss.x,
        boss.y,
        boss.facing,
        -1,
        boss.deathFade,
        boss.flashTimer > 0
      );
      if (opts.showDebug) {
        const bx = Math.round(boss.x - camX);
        ctx.strokeStyle = "#ffd966";
        ctx.strokeRect(bx - 52, boss.y - 188, 104, 188);
        ctx.fillStyle = "#ff4466";
        ctx.fillRect(bx - 1, boss.y - 196, 2, 200);
      }
    }

    // World-space Dash Entry Burst Rings (behind player!)
    const bSpec = assets.manifest.vfx.dash_burst;
    const bImg = assets.img[bSpec.file];
    for (const wb of worldBursts) {
      const sx = Math.round(wb.x - camX);
      const sy = Math.round(wb.y);
      ctx.save();
      ctx.translate(sx, sy);
      if (wb.facing < 0) ctx.scale(-1, 1);
      ctx.drawImage(bImg, wb.frame * bSpec.w, 0, bSpec.w, bSpec.h, -bSpec.w / 2, -bSpec.h / 2, bSpec.w, bSpec.h);
      ctx.restore();
    }

    // Player shadow (casts onto platform if standing above one, else ground)
    let shadowY = GROUND_Y;
    for (const pl of PLATFORMS) {
      if (player.x >= pl.x - 10 && player.x <= pl.x + pl.w + 10 && player.y <= pl.y + 2) {
        shadowY = Math.min(shadowY, pl.y);
      }
    }
    drawShadow(player.x, shadowY, Math.max(0, shadowY - player.y), 24);

    // Player sprite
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
      blinkAlpha,
      false
    );

    if (opts.showDebug) {
      const px = Math.round(player.x - camX);
      const py = Math.round(player.y);
      // Red vertical PIVOT_X & Green horizontal GROUND_Y crosshair!
      ctx.fillStyle = "rgba(255, 64, 96, 0.85)";
      ctx.fillRect(px, py - 140, 1, 150);
      ctx.fillStyle = "rgba(80, 240, 130, 0.85)";
      ctx.fillRect(px - 36, py, 72, 1);
      // Hurtbox
      ctx.strokeStyle = "#6ed7ff";
      ctx.strokeRect(px - 20, py - 84, 40, 84);
      // Active attack hitbox
      if (player.atkTimer > 0) {
        const reach = player.atkVariant === "thrust_a" ? 128 : 108;
        const hx0 = player.facing > 0 ? px + 8 : px - reach;
        ctx.strokeStyle = "#ff4b72";
        ctx.strokeRect(hx0, py - 88, reach - 8, 72);
      }
    }

    // Crisp 1x particles
    for (const pt of particles) {
      const sx = Math.round(pt.x - camX);
      if (sx < -4 || sx > W + 4) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      ctx.fillStyle = pt.color;
      ctx.fillRect(sx, Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Floating damage numbers
    ctx.font = "bold 10px monospace";
    for (const pp of popups) {
      ctx.globalAlpha = Math.max(0, Math.min(1, pp.life / pp.maxLife));
      const sx = Math.round(pp.x - camX);
      const sy = Math.round(pp.y);
      ctx.fillStyle = "#080a10";
      ctx.fillText(pp.text, sx + 1, sy + 1);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, sx, sy);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
    drawHud();
  }

  let lastTs = performance.now();
  function loop(ts) {
    const rawDt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    const dt = rawDt * opts.timeScale;

    if (hitstop > 0) {
      hitstop = Math.max(0, hitstop - rawDt);
    } else {
      updatePlayer(dt);
      updateBoss(dt);
      updateVfx(dt);

      // Smooth camera with forward lookahead
      const targetCam = Math.max(0, Math.min(WORLD_W - W, player.x + player.facing * 42 - W * 0.5));
      camX += (targetCam - camX) * Math.min(1, dt * 7.5);
    }

    render();

    if (readout && player) {
      readout.textContent = `STATE: ${player.state.toUpperCase()} [f${String(player.animFrame).padStart(2, "0")}] · X:${Math.round(player.x)} Y:${Math.round(GROUND_Y - player.y)} · BOSS:${boss ? boss.state.toUpperCase() : "OFF"}`;
    }
    pressed.clear();
    requestAnimationFrame(loop);
  }

  // Boot!
  loadAllAssets().then(() => {
    resetGame();
    document.getElementById("loading").classList.add("hidden");
    requestAnimationFrame(loop);
  }).catch((err) => {
    console.error("Failed to load assets:", err);
    const title = document.querySelector(".loader-title");
    if (title) title.textContent = "ASSET LOAD ERROR — RUN VIA LOCAL HTTP SERVER";
  });
})();
