import { CASTLE_X, ENEMY_TYPES, GRAVITY, GROUND_Y, RIGHT_BARRIER_X, WORLD_H, WORLD_W } from './constants.js';

let nextId = 1;

export function resetEntityIds() {
  nextId = 1;
}

export class Enemy {
  constructor(type, tier, isHardcore) {
    const spec = ENEMY_TYPES[type];
    this.id = nextId++;
    this.type = type;
    this.spec = spec;

    // Scale HP, damage, and gold continuously across Siege Tiers (10+ scales exponentially, with Act IV acceleration past Tier 20)
    const earlyScale = 1 + Math.max(0, Math.min(tier, 10) - 1) * 0.16;
    const endlessExtra = Math.max(0, tier - 10);
    const deepExtra = Math.max(0, tier - 20);
    const hpRate = isHardcore ? 1.33 : 1.235;
    const dmgRate = isHardcore ? 1.22 : 1.16;
    const endlessHpMult =
      endlessExtra > 0 ? Math.pow(hpRate, endlessExtra) * (deepExtra > 0 ? Math.pow(1.055, deepExtra) : 1.0) : 1.0;
    const endlessDmgMult =
      endlessExtra > 0 ? Math.pow(dmgRate, endlessExtra) * (deepExtra > 0 ? Math.pow(1.03, deepExtra) : 1.0) : 1.0;
    const endlessGoldMult = endlessExtra > 0 ? Math.pow(1.08, endlessExtra) : 1.0;
    const endlessSpdMult = Math.min(1.5, 1 + endlessExtra * 0.03);
    const tierScale = earlyScale * endlessHpMult;
    const diffHp = isHardcore ? 1.12 : 1.0;
    const diffDmg = isHardcore ? 1.12 : 1.0;
    const diffSpd = isHardcore ? 1.05 : 1.0;

    this.maxHp = Math.round(spec.hp * tierScale * diffHp);
    this.hp = this.maxHp;
    this.shieldHp = spec.shieldHp ? Math.round(spec.shieldHp * tierScale * diffHp) : 0;
    this.speed = spec.speed * diffSpd * endlessSpdMult * (0.94 + Math.random() * 0.12);
    this.damage = Math.round(spec.damage * (1 + (Math.min(tier, 10) - 1) * 0.08) * endlessDmgMult * diffDmg);
    this.attackRate = spec.attackRate;
    // Spread ranged units across a staggered formation band so they never stack on the exact same pixel
    if (type === 'catapult') {
      this.range = spec.range + (Math.random() - 0.3) * 210;
    } else if (type === 'archer' || type === 'drummer') {
      this.range = spec.range + (Math.random() - 0.5) * 140;
    } else {
      this.range = spec.range + (Math.random() - 0.5) * 10;
    }
    this.gold = Math.max(5, Math.round(spec.gold * endlessGoldMult * (isHardcore ? 0.9 : 1.0)));
    this.score = isHardcore ? Math.round(spec.score * 1.5) : spec.score;

    this.x = WORLD_W + 30 + Math.random() * 35;
    this.y = spec.isFlying ? 120 + Math.random() * 120 : GROUND_Y;
    this.vx = 0;
    this.vy = 0;

    this.state = spec.isFlying ? 'glide' : 'march'; // glide | march | attack | climb | grabbed | flung | dead
    this.dropX = spec.isFlying ? CASTLE_X + 18 + Math.random() * 290 : 0;
    this.attackTimer = 0.25 + Math.random() * 0.35;
    this.animPhase = Math.random() * Math.PI * 2;
    this.swingAnim = 0;
    this.hitFlash = 0;
    this.burnTimer = 0;
    this.burnDps = 0;
    this.slowTimer = 0;
    this.ralliedTimer = 0;
    this.rallyImmuneTimer = 0;
    this.peakAirY = GROUND_Y;

    // Ragdoll / death properties
    this.deadTimer = 0;
    this.rotation = 0;
    this.vRot = 0;
    this.kegDetonated = false;
    this.wasGrabFlung = false;
  }

  get canBeGrabbed() {
    if (this.state === 'dead' || this.state === 'grabbed') return false;
    if (this.type === 'shieldbearer') return this.shieldHp <= 0;
    return !!this.spec.grabbable;
  }

  getHeadPos() {
    if (this.spec.headRadius <= 0) return null;
    const s = this.spec.scale || 1;
    return {
      x: this.x - 3 * s,
      y: this.y - 46 * s,
      r: this.spec.headRadius + 3, // slight generosity for satisfying headshots
    };
  }

  getBodyBounds() {
    const s = this.spec.scale || 1;
    if (this.spec.width) {
      const w = this.spec.width;
      return {
        left: this.x - w * 0.5,
        right: this.x + w * 0.5,
        top: this.y - this.spec.height,
        bottom: this.y,
      };
    }
    // Stick figures lean slightly forward (-3*s); include front kite shield when intact
    let left = this.x - 14 * s;
    const right = this.x + 12 * s;
    if (this.hasFrontShield()) {
      left = Math.min(left, this.x - 22 * s);
    }
    return {
      left,
      right,
      top: this.y - this.spec.height,
      bottom: this.y,
    };
  }

  getGliderWingBounds() {
    if (this.type !== 'glider' || this.state !== 'glide') return null;
    const s = this.spec.scale || 1;
    return {
      left: this.x - 34 * s,
      right: this.x + 32 * s,
      top: this.y - 66 * s,
      bottom: this.y - 48 * s,
    };
  }

  hasFrontShield() {
    return this.type === 'shieldbearer' && this.shieldHp > 0 && this.state !== 'flung' && this.state !== 'grabbed';
  }

  takeDamage(amount, { isHeadshot = false, knockbackX = 0, knockbackY = 0 } = {}) {
    if (this.state === 'dead') return false;
    this.hp -= amount;
    this.hitFlash = 0.14;
    if (knockbackX && !this.spec.isHeavy) {
      this.x = Math.min(RIGHT_BARRIER_X, this.x + knockbackX);
    }
    if (knockbackY && this.canBeGrabbed && this.state !== 'climb') {
      this.state = 'flung';
      this.wasGrabFlung = false;
      this.vy = knockbackY;
      this.vx = knockbackX * 2.2;
      this.peakAirY = this.y;
    }
    if (this.hp <= 0) {
      this.die(knockbackX || (isHeadshot ? 130 : 75), isHeadshot ? -190 : -110);
      return true;
    }
    return false;
  }

  die(launchVx = 80, launchVy = -140) {
    this.state = 'dead';
    this.hp = 0;
    this.vx = launchVx;
    this.vy = launchVy;
    this.vRot = (Math.random() > 0.5 ? 1 : -1) * (4 + Math.random() * 5);
    this.deadTimer = 1.6;
  }
}

export class Pikeman {
  constructor(slotIndex, isChampion = false) {
    this.id = nextId++;
    this.slotIndex = slotIndex;
    this.isChampion = isChampion;
    this.rallyX = isChampion ? CASTLE_X + 210 + (slotIndex - 8) * 34 : CASTLE_X + 38 + slotIndex * 22;
    this.x = CASTLE_X + 12;
    this.y = GROUND_Y;
    this.maxHp = isChampion ? 1200 : 150;
    this.hp = this.maxHp;
    this.damage = isChampion ? 115 : 26;
    this.speed = isChampion ? 84 : 96;
    this.attackRate = isChampion ? 1.05 : 0.78;
    this.attackTimer = 0;
    this.animPhase = Math.random() * Math.PI * 2;
    this.swingAnim = 0;
    this.hitFlash = 0;
    this.alive = true;
  }
}

export class Projectile {
  constructor({
    x,
    y,
    vx,
    vy,
    damage,
    owner = 'player', // player | tower | enemy
    kind = 'arrow', // arrow | fireArrow | boulder | enemyBoulder
    pierce = 0,
    radius = 6,
    source = null,
    attackerType = null,
  }) {
    this.id = nextId++;
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.vx = vx;
    this.vy = vy;
    this.damage = damage;
    this.owner = owner;
    this.kind = kind;
    this.pierce = pierce;
    this.radius = radius;
    this.source = source;
    this.attackerType = attackerType;
    this.hitIds = new Set();
    this.alive = true;
    this.stuck = false;
    this.stuckTimer = 0;
    this.angle = Math.atan2(vy, vx);
    this.trail = [];
  }

  update(dt, windAccel = 0) {
    if (this.stuck) {
      this.stuckTimer -= dt;
      if (this.stuckTimer <= 0) this.alive = false;
      return;
    }

    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 7) this.trail.shift();

    // Wind affects arrows (not heavy boulders or ballista bolts)
    if (this.kind === 'arrow' || this.kind === 'fireArrow') {
      this.vx += windAccel * dt;
    }

    this.prevX = this.x;
    this.prevY = this.y;
    this.vy += GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.angle = Math.atan2(this.vy, this.vx);

    if (this.y >= GROUND_Y) {
      this.y = GROUND_Y;
      if (this.kind === 'boulder' || this.kind === 'enemyBoulder' || this.kind === 'fireBomb') {
        this.alive = false;
        this.explodedOnGround = true;
      } else {
        this.stuck = true;
        this.stuckTimer = 2.4;
      }
    }

    if (this.x < -80 || this.x > WORLD_W + 140 || this.y > WORLD_H + 80) {
      this.alive = false;
    }
  }
}

export class TarPool {
  constructor(x, width, duration, dps) {
    this.x = x;
    this.width = width;
    this.duration = duration;
    this.dps = dps;
    this.tickPhase = 0;
  }
}

export class Particle {
  constructor({ x, y, vx, vy, size = 3, color = '#1e1b18', life = 0.6, gravity = 550 }) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.size = size;
    this.color = color;
    this.life = life;
    this.maxLife = life;
    this.gravity = gravity;
  }

  update(dt) {
    this.vy += this.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y > GROUND_Y && this.vy > 0) {
      this.y = GROUND_Y;
      this.vx *= 0.5;
      this.vy *= -0.25;
    }
    this.life -= dt;
  }
}

export class FloatingText {
  constructor(x, y, text, color = '#1e1b18', scale = 1.0) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.scale = scale;
    this.life = 0.95;
    this.maxLife = 0.95;
  }

  update(dt) {
    this.y -= 42 * dt;
    this.life -= dt;
  }
}
