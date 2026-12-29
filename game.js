'use strict';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = 800;
const H = 600;

// ── Input ─────────────────────────────────────────────────────────────────────
const keys = {};
const justPressed = {};

window.addEventListener('keydown', e => {
  justPressed[e.code] = !keys[e.code];
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
    e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

function pressed(code) {
  const val = justPressed[code];
  justPressed[code] = false;
  return val;
}

// ── Utils ─────────────────────────────────────────────────────────────────────
const wrap  = (v, max) => ((v % max) + max) % max;
const dist  = (a, b)   => Math.hypot(a.x - b.x, a.y - b.y);
const rand  = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));

const VELOCIDAD_DURATION = 5;    // segundos de doble empuje
const VELOCIDAD_MULT     = 2;
const VELOCIDAD_COOLDOWN = 3;    // segundos de recarga tras terminar
const TRIPLE_DURATION    = 5;    // segundos de triple disparo
const TRIPLE_SPREAD      = 0.15; // rad entre balas del abanico
const POWERUP_CHANCE     = 0.15;

const ESTRELLA_SPEED     = 260;
const ESTRELLA_TTL       = 6;
const ESTRELLA_POINTS    = 500;
const ESTRELLA_SPAWN_MIN = 8;
const ESTRELLA_SPAWN_MAX = 14;
const MAX_VIDAS          = 5;

const SHIELD_DURATION    = 6;    // segundos de escudo activo
const SHIELD_RADIUS      = 22;
const MAX_ESCUDO_CARGAS  = 3;

// ── Skins de la nave ──────────────────────────────────────────────────────────
const SKINS = [
  { nombre: 'CLÁSICA',  casco: '#ffffff', llama: 'rgba(255, 130, 0, 0.85)',  boost: '#00ffff', detalle: null,      brillo: 0  },
  { nombre: 'NEÓN',     casco: '#39ff14', llama: 'rgba(57, 255, 20, 0.85)',  boost: '#7dffea', detalle: '#39ff14', brillo: 8  },
  { nombre: 'INFERNO',  casco: '#ff6a00', llama: 'rgba(255, 210, 90, 0.9)',  boost: '#ffe066', detalle: '#ffd24a', brillo: 6  },
  { nombre: 'FANTASMA', casco: '#b388ff', llama: 'rgba(179, 136, 255, 0.85)', boost: '#f2e6ff', detalle: '#b388ff', brillo: 10 },
  { nombre: 'TITANIO',  casco: '#9fb3c8', llama: 'rgba(255, 170, 80, 0.85)', boost: '#e6f4ff', detalle: '#9fb3c8', brillo: 0  },
];

const SKIN_STORAGE_KEY = 'asteroids.skin';

let skinIndex = cargarSkin();
let skinNoticeTimer = 0;

function skinActual() {
  return SKINS[skinIndex];
}

function cargarSkin() {
  try {
    const guardada = parseInt(localStorage.getItem(SKIN_STORAGE_KEY), 10);
    if (Number.isInteger(guardada) && guardada >= 0 && guardada < SKINS.length) return guardada;
  } catch (e) {}
  return 0;
}

function guardarSkin(i) {
  try { localStorage.setItem(SKIN_STORAGE_KEY, String(i)); } catch (e) {}
}

function seleccionarSkin(i) {
  skinIndex = wrap(i, SKINS.length);
  skinNoticeTimer = 1.2;
  guardarSkin(skinIndex);
}

function colorConAlpha(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

// ── Bullet ────────────────────────────────────────────────────────────────────
class Bullet {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    const SPEED = 520;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
    this.ttl  = 1.1;
    this.radius = 2;
    this.dead = false;
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Asteroid ──────────────────────────────────────────────────────────────────
const RADII  = [0, 16, 30, 50];   // por tamaño 1, 2, 3
const SPEEDS = [0, 85, 55, 32];   // velocidad base por tamaño
const POINTS = [0, 100, 50, 20];  // puntos por tamaño

class Asteroid {
  constructor(x, y, size = 3) {
    this.x    = x;
    this.y    = y;
    this.size = size;
    this.radius = RADII[size];
    this.puntos = POINTS[size];
    this.esEspecial = false;
    this.dead = false;

    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);

    // Polígono irregular
    const n = randInt(8, 13);
    this.verts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1.0);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  update(dt) {
    this.x   = wrap(this.x + this.vx * dt, W);
    this.y   = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split() {
    if (this.size <= 1) return [];
    return [
      new Asteroid(this.x, this.y, this.size - 1),
      new Asteroid(this.x, this.y, this.size - 1),
    ];
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';
    ctx.beginPath();
    ctx.moveTo(this.verts[0][0], this.verts[0][1]);
    for (let i = 1; i < this.verts.length; i++)
      ctx.lineTo(this.verts[i][0], this.verts[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

class ShootingStar {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 14;
    this.puntos = ESTRELLA_POINTS;
    this.esEspecial = true;
    this.ttl = ESTRELLA_TTL;
    this.dead = false;
    this.trail = [];

    const angle = rand(0, Math.PI * 2);
    const speed = ESTRELLA_SPEED + rand(-30, 30);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rot = angle;
    this.rotSpeed = rand(-2, 2);
  }

  update(dt) {
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 12) this.trail.shift();
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  split() {
    return [];
  }

  draw() {
    if (this.ttl < 1.2 && Math.floor(this.ttl * 10) % 2 === 0) return;

    const fade = Math.min(1, this.ttl / 1.2);
    const alpha = fade * (0.75 + 0.25 * Math.sin(this.ttl * 18));
    ctx.save();

    for (let i = 1; i < this.trail.length; i++) {
      const p = this.trail[i - 1];
      const q = this.trail[i];
      if (Math.abs(p.x - q.x) > W / 2 || Math.abs(p.y - q.y) > H / 2) continue;
      const t = i / this.trail.length;
      ctx.strokeStyle = `rgba(255, 210, 90, ${(alpha * t * 0.7).toFixed(2)})`;
      ctx.lineWidth = 1 + t * 2.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    }

    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.shadowColor = '#ffd24a';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = `rgba(255, 224, 120, ${alpha.toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? this.radius : this.radius * 0.38;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 245, 190, ${(alpha * 0.85).toFixed(2)})`;
    ctx.fill();
    ctx.restore();
  }
}

// ── Ship ──────────────────────────────────────────────────────────────────────
class Ship {
  constructor() { this.reset(); }

  reset() {
    this.x      = W / 2;
    this.y      = H / 2;
    this.angle  = -Math.PI / 2;
    this.vx     = 0;
    this.vy     = 0;
    this.radius = 12;
    this.thrusting         = false;
    this.invincible        = 3;
    this.shootCooldown     = 0;
    this.velocidad         = 0;
    this.velocidadCooldown = 0;
    this.triple            = 0;
    this.escudo            = 0;
    this.escudoCargas      = 0;
    this.dead              = false;
  }

  activateVelocidad() {
    if (this.velocidad > 0 || this.velocidadCooldown > 0 || this.dead) return false;
    this.velocidad = VELOCIDAD_DURATION;
    return true;
  }

  activateTriple() {
    if (this.dead) return false;
    this.triple = TRIPLE_DURATION;
    return true;
  }

  activateEscudo() {
    if (this.escudo > 0 || this.escudoCargas <= 0 || this.dead) return false;
    this.escudoCargas--;
    this.escudo = SHIELD_DURATION;
    return true;
  }

  update(dt) {
    if (this.dead) return;
    if (this.invincible    > 0) this.invincible    -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.escudo        > 0) this.escudo        = Math.max(0, this.escudo - dt);
    if (this.velocidad > 0) {
      this.velocidad = Math.max(0, this.velocidad - dt);
      if (this.velocidad === 0) this.velocidadCooldown = VELOCIDAD_COOLDOWN;
    } else if (this.velocidadCooldown > 0) {
      this.velocidadCooldown = Math.max(0, this.velocidadCooldown - dt);
    }
    if (this.triple > 0) this.triple = Math.max(0, this.triple - dt);

    const ROT   = 3.5;   // rad/s
    const THRUST = 260;  // px/s²
    const DRAG   = 0.987;

    if (keys['ArrowLeft'])  this.angle -= ROT * dt;
    if (keys['ArrowRight']) this.angle += ROT * dt;

    this.thrusting = !!keys['ArrowUp'];
    if (this.thrusting) {
      const thrust = this.velocidad > 0 ? THRUST * VELOCIDAD_MULT : THRUST;
      this.vx += Math.cos(this.angle) * thrust * dt;
      this.vy += Math.sin(this.angle) * thrust * dt;
    }

    this.vx *= DRAG;
    this.vy *= DRAG;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot() {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = 21;
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    if (this.triple > 0) {
      return [
        new Bullet(ox, oy, this.angle - TRIPLE_SPREAD),
        new Bullet(ox, oy, this.angle),
        new Bullet(ox, oy, this.angle + TRIPLE_SPREAD),
      ];
    }
    return [new Bullet(ox, oy, this.angle)];
  }

  draw() {
    if (this.dead) return;
    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;

    const skin    = skinActual();
    const boosted = this.velocidad > 0;
    const triple  = this.triple > 0;
    const color   = boosted ? skin.boost : skin.casco;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.strokeStyle = color;
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';

    if (triple || skin.brillo > 0 || boosted) {
      ctx.shadowColor = triple ? '#ff7b54' : color;
      ctx.shadowBlur  = triple ? 12 : boosted ? 14 : skin.brillo;
    }

    // Silueta clásica: triángulo con muesca trasera
    ctx.beginPath();
    ctx.moveTo( 20,  0);   // nariz
    ctx.lineTo(-12, -9);   // ala izquierda
    ctx.lineTo( -7,  0);   // muesca trasera
    ctx.lineTo(-12,  9);   // ala derecha
    ctx.closePath();
    ctx.stroke();

    // Detalle interior de la skin
    if (skin.detalle) {
      ctx.strokeStyle = boosted ? skin.boost : skin.detalle;
      ctx.beginPath();
      ctx.moveTo( 11, 0);
      ctx.lineTo( -2, 0);
      ctx.stroke();
    }

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur  = 0;

    // Llama del propulsor
    if (this.thrusting && Math.random() > 0.35) {
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8 - rand(boosted ? 10 : 6, boosted ? 22 : 14), 0);
      ctx.lineTo(-8,  4);
      ctx.strokeStyle = boosted ? colorConAlpha(skin.boost, 0.9) : skin.llama;
      ctx.stroke();
    }

    ctx.restore();
  }

  drawShield() {
    if (this.dead || this.escudo <= 0) return;
    const pulse = 0.7 + 0.3 * Math.sin(this.escudo * 10);
    const alpha = this.escudo < 1 ? this.escudo * pulse : pulse;
    ctx.save();
    ctx.strokeStyle = `rgba(90, 170, 255, ${(alpha * 0.9).toFixed(2)})`;
    ctx.fillStyle   = `rgba(90, 170, 255, ${(alpha * 0.12).toFixed(2)})`;
    ctx.lineWidth   = 2;
    ctx.beginPath();
    ctx.arc(this.x, this.y, SHIELD_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

// ── Partículas (explosión) ────────────────────────────────────────────────────
class Particle {
  constructor(x, y, rgb = '255,255,255') {
    this.x  = x;
    this.y  = y;
    this.rgb = rgb;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx   = Math.cos(angle) * speed;
    this.vy   = Math.sin(angle) * speed;
    this.life = rand(0.4, 1.1);
    this.ttl  = this.life;
    this.dead = false;
  }

  update(dt) {
    this.x  += this.vx * dt;
    this.y  += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    const alpha = this.ttl / this.life;
    ctx.strokeStyle = `rgba(${this.rgb},${alpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
  }
}

// ── Power-ups ─────────────────────────────────────────────────────────────────
class PowerUp {
  constructor(x, y, tipo = 'velocidad') {
    this.x = x;
    this.y = y;
    this.tipo = tipo;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(15, 35);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.radius = 10;
    this.ttl = 9;
    this.dead = false;
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    if (this.ttl < 2 && Math.floor(this.ttl * 8) % 2 === 0) return;
    const esEscudo = this.tipo === 'escudo';
    const esTriple = this.tipo === 'triple';
    const color = esEscudo ? '#5af' : esTriple ? '#ff7b54' : '#0ff';
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.strokeStyle = color;
    ctx.lineWidth   = 1.5;
    ctx.beginPath();
    if (esEscudo) {
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    } else {
      ctx.moveTo(0, -this.radius);
      ctx.lineTo(this.radius, 0);
      ctx.lineTo(0, this.radius);
      ctx.lineTo(-this.radius, 0);
      ctx.closePath();
    }
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(esEscudo ? 'E' : esTriple ? 'T' : 'V', 0, 1);
    ctx.restore();
  }
}

// ── Estado del juego ──────────────────────────────────────────────────────────
let ship, bullets, asteroids, particles, powerUps;
let score, lives, level;
let state;      // 'playing' | 'dead' | 'gameover'
let deadTimer;
let estrellaTimer, bonusTimer, bonusText;

function spawnAsteroids(count) {
  const SAFE_DIST = 130;
  for (let i = 0; i < count; i++) {
    let x, y;
    do {
      x = rand(0, W);
      y = rand(0, H);
    } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
    asteroids.push(new Asteroid(x, y, 3));
  }
}

function spawnEstrella() {
  const SAFE_DIST = 160;
  let x, y;
  do {
    x = rand(0, W);
    y = rand(0, H);
  } while (Math.hypot(x - ship.x, y - ship.y) < SAFE_DIST);
  asteroids.push(new ShootingStar(x, y));
}

function initGame() {
  ship          = new Ship();
  bullets   = [];
  asteroids = [];
  particles = [];
  powerUps  = [];
  score  = 0;
  lives  = 3;
  level  = 1;
  state  = 'playing';
  estrellaTimer = rand(ESTRELLA_SPAWN_MIN, ESTRELLA_SPAWN_MAX);
  bonusTimer = 0;
  bonusText  = '';
  spawnAsteroids(4);
}

function nextLevel() {
  level++;
  bullets   = [];
  particles = [];
  powerUps  = [];
  estrellaTimer = rand(ESTRELLA_SPAWN_MIN, ESTRELLA_SPAWN_MAX);
  ship.reset();
  spawnAsteroids(3 + level);
}

function explode(x, y, count = 8, rgb = '255,255,255') {
  for (let i = 0; i < count; i++) particles.push(new Particle(x, y, rgb));
}

function killShip() {
  explode(ship.x, ship.y, 14);
  ship.dead = true;
  lives--;
  if (lives <= 0) {
    state = 'gameover';
  } else {
    state     = 'dead';
    deadTimer = 2;
  }
}

// ── Update ────────────────────────────────────────────────────────────────────
function update(dt) {
  if (bonusTimer > 0) bonusTimer = Math.max(0, bonusTimer - dt);
  if (skinNoticeTimer > 0) skinNoticeTimer = Math.max(0, skinNoticeTimer - dt);

  if (pressed('KeyS')) seleccionarSkin((skinIndex + 1) % SKINS.length);
  for (let i = 0; i < SKINS.length; i++) {
    if (pressed(`Digit${i + 1}`)) seleccionarSkin(i);
  }

  if (state === 'gameover') {
    if (pressed('Space')) initGame();
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    powerUps.forEach(p => p.update(dt));
    powerUps = powerUps.filter(p => !p.dead);
    return;
  }

  if (state === 'dead') {
    deadTimer -= dt;
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    powerUps.forEach(p => p.update(dt));
    powerUps = powerUps.filter(p => !p.dead);
    asteroids.forEach(a => a.update(dt));
    if (deadTimer <= 0) { state = 'playing'; ship.reset(); }
    return;
  }

  estrellaTimer -= dt;
  if (estrellaTimer <= 0) {
    if (asteroids.length > 1 && !asteroids.some(a => a.esEspecial)) spawnEstrella();
    estrellaTimer = asteroids.length > 1
      ? rand(ESTRELLA_SPAWN_MIN, ESTRELLA_SPAWN_MAX)
      : 2;
  }

  // Disparar
  if (pressed('Space')) {
    bullets.push(...ship.tryShoot());
  }

  // Activar escudo
  const shiftLeft  = pressed('ShiftLeft');
  const shiftRight = pressed('ShiftRight');
  if (shiftLeft || shiftRight) ship.activateEscudo();

  ship.update(dt);
  bullets.forEach(b => b.update(dt));
  asteroids.forEach(a => a.update(dt));
  particles.forEach(p => p.update(dt));
  powerUps.forEach(p => p.update(dt));

  bullets   = bullets.filter(b => !b.dead);
  particles = particles.filter(p => !p.dead);
  powerUps  = powerUps.filter(p => !p.dead);

  // Bala vs asteroide
  const newAsteroids = [];
  for (const b of bullets) {
    for (const a of asteroids) {
      if (!a.dead && !b.dead && dist(b, a) < a.radius) {
        b.dead = true;
        a.dead = true;
        score += a.puntos;
        if (a.esEspecial) {
          explode(a.x, a.y, 16, '255,210,90');
          if (lives < MAX_VIDAS) {
            lives++;
            bonusText = `ESTRELLA FUGAZ  +${ESTRELLA_POINTS}  +1 VIDA`;
          } else {
            bonusText = `ESTRELLA FUGAZ  +${ESTRELLA_POINTS}  VIDAS AL MÁXIMO`;
          }
          bonusTimer = 2.5;
        } else {
          explode(a.x, a.y, a.size * 5);
          if (Math.random() < POWERUP_CHANCE && powerUps.length === 0) {
            const tipos = [];
            if (ship.velocidad <= 0 && ship.velocidadCooldown <= 0) tipos.push('velocidad');
            if (ship.triple <= 0) tipos.push('triple');
            if (ship.escudoCargas < MAX_ESCUDO_CARGAS) tipos.push('escudo');
            if (tipos.length > 0)
              powerUps.push(new PowerUp(a.x, a.y, tipos[randInt(0, tipos.length - 1)]));
          }
        }
        newAsteroids.push(...a.split());
      }
    }
  }
  asteroids = asteroids.filter(a => !a.dead).concat(newAsteroids);
  bullets   = bullets.filter(b => !b.dead);

  // Nave vs power-ups
  for (const p of powerUps) {
    if (!p.dead && dist(ship, p) < ship.radius + p.radius) {
      p.dead = true;
      if (p.tipo === 'triple') ship.activateTriple();
      else if (p.tipo === 'escudo') {
        if (ship.escudoCargas < MAX_ESCUDO_CARGAS) ship.escudoCargas++;
      } else {
        ship.activateVelocidad();
      }
    }
  }
  powerUps = powerUps.filter(p => !p.dead);

  // Nave vs asteroide
  for (const a of asteroids) {
    if (a.dead) continue;
    if (ship.escudo > 0 && dist(ship, a) < SHIELD_RADIUS + a.radius * 0.82) {
      a.dead = true;
      explode(a.x, a.y, a.esEspecial ? 16 : a.size * 5,
        a.esEspecial ? '255,210,90' : '90,170,255');
    } else if (ship.invincible <= 0 &&
               dist(ship, a) < ship.radius + a.radius * 0.82) {
      killShip();
      break;
    }
  }
  asteroids = asteroids.filter(a => !a.dead);

  // Nivel completado
  if (asteroids.length === 0) nextLevel();
}

// ── Draw ──────────────────────────────────────────────────────────────────────
function drawLifeIcon(x, y) {
  const skin = skinActual();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.strokeStyle = skin.casco;
  ctx.lineWidth   = 1.2;
  ctx.lineJoin    = 'round';
  ctx.beginPath();
  ctx.moveTo( 9,  0);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-3,  0);
  ctx.lineTo(-6,  5);
  ctx.closePath();
  ctx.stroke();
  if (skin.detalle) {
    ctx.strokeStyle = skin.detalle;
    ctx.beginPath();
    ctx.moveTo( 5, 0);
    ctx.lineTo(-1, 0);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHUD() {
  ctx.fillStyle = '#fff';
  ctx.font = '15px monospace';

  ctx.textAlign = 'left';
  ctx.fillText(`SCORE  ${score}`, 14, 26);

  ctx.textAlign = 'center';
  ctx.fillText(`NIVEL ${level}`, W / 2, 26);

  for (let i = 0; i < lives; i++)
    drawLifeIcon(W - 16 - i * 22, 18);

  ctx.textAlign = 'left';
  if (ship.velocidad > 0) {
    ctx.fillStyle = '#0ff';
    ctx.fillText(`VELOCIDAD  ${ship.velocidad.toFixed(1)}s`, 14, 46);
  } else if (ship.velocidadCooldown > 0) {
    ctx.fillStyle = 'rgba(0, 255, 255, 0.45)';
    ctx.fillText(`VELOCIDAD  RECARGANDO ${ship.velocidadCooldown.toFixed(1)}s`, 14, 46);
  }
  if (ship.triple > 0) {
    ctx.fillStyle = '#ff7b54';
    ctx.fillText(`TRIPLE  ${ship.triple.toFixed(1)}s`, 14, 66);
  }

  if (ship.escudo > 0) {
    ctx.fillStyle = '#5af';
    ctx.fillText(`ESCUDO  ${ship.escudo.toFixed(1)}s  (${ship.escudoCargas}/${MAX_ESCUDO_CARGAS})`, 14, 86);
  } else if (ship.escudoCargas > 0) {
    ctx.fillStyle = '#5af';
    ctx.fillText(`ESCUDO  ${ship.escudoCargas}/${MAX_ESCUDO_CARGAS}  (SHIFT)`, 14, 86);
  }

  if (bonusTimer > 0) {
    ctx.fillStyle = '#ffd24a';
    ctx.fillText(bonusText, W / 2, 48);
  }

  const skin = skinActual();
  ctx.textAlign = 'left';
  ctx.globalAlpha = skinNoticeTimer > 0 ? 1 : 0.55;
  ctx.fillStyle = skin.casco;
  ctx.fillText(`SKIN ${skinIndex + 1}/${SKINS.length}  ${skin.nombre}  [S]`, 14, H - 16);
  ctx.globalAlpha = 1;
}

function drawOverlay(title, sub) {
  ctx.textAlign   = 'center';
  ctx.fillStyle   = '#fff';
  ctx.font        = 'bold 46px monospace';
  ctx.fillText(title, W / 2, H / 2 - 18);
  ctx.font        = '18px monospace';
  ctx.fillStyle   = 'rgba(255,255,255,0.65)';
  ctx.fillText(sub, W / 2, H / 2 + 22);
}

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  particles.forEach(p => p.draw());
  asteroids.forEach(a => a.draw());
  bullets.forEach(b => b.draw());
  powerUps.forEach(p => p.draw());
  ship.draw();
  ship.drawShield();

  drawHUD();

  if (state === 'gameover')
    drawOverlay('GAME OVER', `PUNTAJE: ${score}   —   ESPACIO PARA REINICIAR`);
}

// ── Loop principal ────────────────────────────────────────────────────────────
let lastTime = null;

function loop(ts) {
  const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
  lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

initGame();
requestAnimationFrame(loop);
