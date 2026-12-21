// Mechanical skill controllers driving the real Game input API.
import { CASTLE_TOP_Y, CASTLE_X, GROUND_Y, WORLD_W } from '../src/constants.js';
import { getBowBaseSpeed, getOverdrawWindow } from '../src/upgrades.js';

export const SKILL_PROFILES = {
  pure_afk: {
    id: 'pure_afk',
    useBow: false,
    useFling: false,
    useAbilities: false,
    useFocus: false,
  },
  idle_commander: {
    id: 'idle_commander',
    useBow: false,
    useFling: false,
    useAbilities: true,
    useFocus: true,
    abilityReactionDelay: 0.4,
  },
  casual: {
    id: 'casual',
    useBow: true,
    useFling: true,
    useAbilities: true,
    useFocus: false,
    shotPause: 0.55,
    aimJitterX: 24,
    aimJitterY: 18,
    leadAccuracy: 0.35,
    headshotAttemptRate: 0.18,
    kegAttemptRate: 0.15,
    overdrawSkill: 0.22,
    smartTargeting: false,
    flingInterval: 8.0,
    flingMaxTier: 8,
    abilityReactionDelay: 1.6,
  },
  skilled: {
    id: 'skilled',
    useBow: true,
    useFling: true,
    useAbilities: true,
    useFocus: true,
    shotPause: 0.14,
    aimJitterX: 6.0,
    aimJitterY: 4.5,
    leadAccuracy: 0.86,
    headshotAttemptRate: 0.65,
    kegAttemptRate: 0.65,
    overdrawSkill: 0.78,
    smartTargeting: true,
    flingInterval: 4.5,
    flingMaxTier: 12,
    abilityReactionDelay: 0.35,
  },
  pro_sharpshooter: {
    id: 'pro_sharpshooter',
    useBow: true,
    useFling: true,
    useAbilities: true,
    useFocus: true,
    shotPause: 0.05,
    aimJitterX: 2.2,
    aimJitterY: 1.8,
    leadAccuracy: 0.96,
    headshotAttemptRate: 0.90,
    kegAttemptRate: 0.88,
    overdrawSkill: 0.95,
    smartTargeting: true,
    flingInterval: 3.5,
    flingMaxTier: 12,
    abilityReactionDelay: 0.15,
  },
  tas_ceiling: {
    id: 'tas_ceiling',
    useBow: true,
    useFling: true,
    useAbilities: true,
    useFocus: true,
    shotPause: 0.0,
    aimJitterX: 0.0,
    aimJitterY: 0.0,
    leadAccuracy: 1.0,
    headshotAttemptRate: 1.0,
    kegAttemptRate: 1.0,
    overdrawSkill: 1.0,
    smartTargeting: true,
    flingInterval: 3.0,
    flingMaxTier: 14,
    abilityReactionDelay: 0.05,
  },
};

function gaussianish() {
  // Sum of 3 uniforms centered at 0, approx std ~ 0.5
  return (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
}

export class CombatController {
  constructor(profileOrId) {
    this.profile = typeof profileOrId === 'string' ? SKILL_PROFILES[profileOrId] : profileOrId;
    if (!this.profile) throw new Error(`Unknown skill profile: ${profileOrId}`);
    this.pauseTimer = 0;
    this.flingCooldown = 1.5;
    this.abilityCheckTimer = 0;
    this.focusCheckTimer = 0;
    this.shotPlan = null; // { targetId, aimHead, aimKeg, hitOverdraw, releasePower, jitterX, jitterY }
    this.flingState = null; // { enemy, ticksRemaining, startX, startY }
  }

  update(game, dt) {
    if (game.phase !== 'playing' || game.paused) return;
    const p = this.profile;

    // 1. Active Grab & Fling drag sequence (6 ticks = 0.1s simulated drag)
    if (this.flingState) {
      this._stepFling(game);
      return;
    }
    if (this.flingCooldown > 0) this.flingCooldown -= dt;

    // 2. AI Focus Fire switching
    if (p.useFocus) {
      this.focusCheckTimer -= dt;
      if (this.focusCheckTimer <= 0) {
        this.focusCheckTimer = 0.6;
        this._updateFocusFire(game);
      }
    }

    // 3. Siege Powers (Q/W/E/R)
    if (p.useAbilities) {
      this.abilityCheckTimer -= dt;
      if (this.abilityCheckTimer <= 0) {
        this.abilityCheckTimer = p.abilityReactionDelay || 0.4;
        this._updateAbilities(game);
      }
    }

    // 4. Optional tactical Grab & Fling (Climbers on wall, Sappers close to gate, early Footmen)
    if (p.useFling && !game.isDrawingBow && this.flingCooldown <= 0 && game.tier <= (p.flingMaxTier || 10)) {
      const flingTarget = this._pickFlingTarget(game);
      if (flingTarget) {
        this._startFling(game, flingTarget);
        return;
      }
    }

    // 5. Longbow combat loop
    if (!p.useBow) return;

    if (this.pauseTimer > 0) {
      this.pauseTimer -= dt;
      return;
    }

    if (!game.isDrawingBow) {
      const target = this._pickBowTarget(game);
      if (!target) return;
      this.shotPlan = this._makeShotPlan(game, target);
      const pos = this._computeAimPoint(game, target, this.shotPlan);
      game.startBowDraw(pos);
      return;
    }

    // Currently drawing bow — track target and decide when to release
    let target = game.enemies.find((e) => e.id === this.shotPlan?.targetId && e.state !== 'dead' && e.x < WORLD_W - 12);
    if (!target) {
      target = this._pickBowTarget(game);
      if (!target) {
        game.releaseBowDraw();
        this.shotPlan = null;
        this.pauseTimer = p.shotPause;
        return;
      }
      this.shotPlan = this._makeShotPlan(game, target);
    }

    const aimPos = this._computeAimPoint(game, target, this.shotPlan);
    game.onPointerMove(aimPos);

    let shouldRelease = false;
    if (this.shotPlan.hitOverdraw) {
      if (game.isOverdrawSweetSpot()) {
        shouldRelease = true;
      }
    } else if (game.bowPower >= this.shotPlan.releasePower) {
      // Wait past overdraw window if simulating a missed Overdraw on a full draw
      if (this.shotPlan.releasePower >= 0.96 && !game.hasGuaranteedOverdraw()) {
        const win = getOverdrawWindow(game.upgrades.sharpshooter || 0);
        if (game.overdrawTimer > win + 0.04) shouldRelease = true;
      } else {
        shouldRelease = true;
      }
    }

    if (shouldRelease) {
      game.releaseBowDraw();
      this.shotPlan = null;
      this.pauseTimer = p.shotPause * (0.75 + Math.random() * 0.5);
    }
  }

  _pickBowTarget(game) {
    const live = game.enemies.filter(
      (e) => e.state !== 'dead' && e.state !== 'grabbed' && e.state !== 'flung' && e.x < WORLD_W - 14
    );
    if (live.length === 0) return null;

    if (!this.profile.smartTargeting) {
      // Casual player mostly shoots the closest enemy (mildly noticing bosses/sappers)
      let best = live[0];
      let bestScore = -Infinity;
      for (const e of live) {
        let sc = (WORLD_W - e.x) * 0.6;
        if (e.type === 'sapper' && e.x < CASTLE_X + 350) sc += 180;
        if (e.type === 'warlord') sc += 120;
        if (sc > bestScore) {
          bestScore = sc;
          best = e;
        }
      }
      return best;
    }

    // Smart threat prioritization (balances imminent wall attackers with high-value specialists)
    // Pro/TAS players avoid wasting arrows on targets already doomed by in-flight arrows
    let pool = live;
    if (this.profile.id === 'pro_sharpshooter' || this.profile.id === 'tas_ceiling') {
      const incoming = new Map();
      for (const proj of game.projectiles) {
        if (!proj.alive || proj.stuck || proj.owner === 'enemy' || proj.targetEnemyId == null) continue;
        incoming.set(proj.targetEnemyId, (incoming.get(proj.targetEnemyId) || 0) + proj.damage * 1.5);
      }
      const notDoomed = live.filter((e) => (incoming.get(e.id) || 0) < e.hp + (e.shieldHp || 0));
      if (notDoomed.length > 0) pool = notDoomed;
    }

    let best = pool[0];
    let bestScore = -Infinity;
    for (const e of pool) {
      let sc = (WORLD_W - e.x) * 0.45;
      // Strongly prioritize enemies actively attacking the castle wall or about to breach
      if (e.state === 'attack' && e.x < CASTLE_X + 120) sc += 460;
      else if (e.x < CASTLE_X + 160) sc += 240;

      if ((e.type === 'climber' || e.type === 'glider') && e.state === 'climb') sc += 950;
      else if (e.type === 'sapper' && !e.kegDetonated) sc += 640 + (e.x < CASTLE_X + 340 ? 380 : 0);
      else if (e.type === 'drummer') sc += 580;
      else if (e.type === 'catapult') sc += 540 + (e.state === 'attack' ? 240 : 0);
      else if (e.type === 'glider') sc += 480;
      else if (e.type === 'climber') sc += 450;
      else if (e.type === 'warlord') sc += 430;
      else if (e.type === 'archer') sc += 320 + (e.state === 'attack' ? 140 : 0);
      else if (e.type === 'juggernaut') sc += 350;
      else if (e.type === 'lancer') sc += 320 + (e.x < CASTLE_X + 340 ? 220 : 0);
      else if (e.type === 'ram') sc += 310;
      else if (e.type === 'shieldbearer' && e.hasFrontShield() && e.x > CASTLE_X + 140) sc -= 80;

      if (sc > bestScore) {
        bestScore = sc;
        best = e;
      }
    }
    return best;
  }

  _makeShotPlan(game, target) {
    const p = this.profile;
    const guaranteedOverdraw = game.hasGuaranteedOverdraw();
    const hitOverdraw = guaranteedOverdraw || Math.random() < p.overdrawSkill;
    const aimKeg = target.type === 'sapper' && !target.kegDetonated && Math.random() < p.kegAttemptRate;
    const aimHead = !aimKeg && target.spec.headRadius > 0 && Math.random() < p.headshotAttemptRate;
    const releasePower = hitOverdraw ? 0.96 : p.id === 'casual' ? 0.56 + Math.random() * 0.34 : 0.78 + Math.random() * 0.2;
    return {
      targetId: target.id,
      aimHead,
      aimKeg,
      hitOverdraw,
      releasePower,
      jitterX: gaussianish() * p.aimJitterX,
      jitterY: gaussianish() * p.aimJitterY,
    };
  }

  _computeAimPoint(game, target, plan) {
    const origin = game.getBowOrigin();
    let baseX = target.x;
    // Lower torso aim for non-headshots avoids accidental downward-arc head sweeps
    let baseY = target.y - target.spec.height * (this.profile.id === 'casual' ? 0.32 : 0.42);

    if (plan.aimKeg && target.type === 'sapper') {
      baseX = target.x - 3;
      baseY = target.y - 56;
    } else if (plan.aimHead) {
      const head = target.getHeadPos();
      if (head) {
        baseX = head.x;
        baseY = head.y + 1.5;
      }
    }

    // Exact 3-pass ballistic lead prediction using Game's actual parabolic + wind launch angle
    const { vx, vy } = game.getEnemyVelocity(target);
    const condArrowSpeed = game.condition?.arrowSpeedMult || 1.0;
    const v =
      getBowBaseSpeed(game.upgrades.bowPower) * (0.42 + Math.max(game.bowPower, plan.releasePower) * 0.72) * condArrowSpeed;
    const wind = game.condition?.wind || 0;
    let tx = baseX;
    let ty = baseY;
    for (let iter = 0; iter < 3; iter++) {
      const rawDx = Math.max(8, tx - origin.x);
      const dy = ty - origin.y;
      let dx = rawDx;
      let angle = Math.atan2(dy, dx);
      for (let k = 0; k < 2; k++) {
        const a = (980 * dx * dx) / (2 * v * v);
        if (a < 1e-4) break;
        const disc = dx * dx - 4 * a * (a - dy);
        const u = disc >= 0 ? (-dx + Math.sqrt(disc)) / (2 * a) : -dx / (2 * a);
        angle = Math.atan(u);
        if (wind === 0) break;
        const tApprox = rawDx / Math.max(120, v * Math.max(0.15, Math.cos(angle)));
        dx = Math.max(8, rawDx - 0.5 * wind * tApprox * tApprox);
      }
      const flightTime = Math.min(1.4, rawDx / Math.max(120, v * Math.max(0.15, Math.cos(angle))));
      tx = baseX + vx * flightTime * this.profile.leadAccuracy;
      ty = baseY + vy * flightTime * this.profile.leadAccuracy;
    }

    return {
      x: Math.max(CASTLE_X + 4, Math.min(WORLD_W - 10, tx + plan.jitterX)),
      y: Math.max(40, Math.min(GROUND_Y - 4, ty + plan.jitterY)),
    };
  }

  _pickFlingTarget(game) {
    // Only fling high-leverage grabbable threats when close to wall or climbing
    let best = null;
    let bestScore = 0;
    for (const e of game.enemies) {
      if (!e.canBeGrabbed || e.state === 'flung' || e.x > CASTLE_X + 360) continue;
      let sc = 0;
      if (e.state === 'climb') sc = 100;
      else if (e.type === 'sapper' && e.x < CASTLE_X + 200) sc = 90;
      else if (e.x < CASTLE_X + 160 && e.hp > 30) sc = 45;
      if (sc > bestScore) {
        bestScore = sc;
        best = e;
      }
    }
    return best;
  }

  _startFling(game, enemy) {
    const startX = enemy.x;
    const startY = enemy.y - enemy.spec.height * 0.5;
    game.onPointerDown({ x: startX, y: startY }, 2);
    if (game.grabbedEnemy === enemy) {
      this.flingState = { enemy, ticksLeft: 6, step: 0, startX, startY };
    } else {
      this.flingCooldown = 1.5;
    }
  }

  _stepFling(game) {
    const st = this.flingState;
    if (!st || !game.grabbedEnemy || game.grabbedEnemy.state === 'dead') {
      this.flingState = null;
      this.flingCooldown = this.profile.flingInterval || 5.0;
      return;
    }
    st.step++;
    // Flick skyward and rightward to drop onto enemy formation
    const wx = Math.min(WORLD_W - 80, st.startX + st.step * 24);
    const wy = Math.max(60, st.startY - st.step * 34);
    game.onPointerMove({ x: wx, y: wy });
    st.ticksLeft--;
    if (st.ticksLeft <= 0) {
      game.onPointerUp(2);
      this.flingState = null;
      this.flingCooldown = this.profile.flingInterval || 5.0;
    }
  }

  _updateFocusFire(game) {
    const live = game.enemies.filter((e) => e.state !== 'dead' && e.x < WORLD_W - 15);
    if (live.length === 0) return;

    const hasGlider = live.some((e) => e.type === 'glider' && e.x < CASTLE_X + 520);
    const hasDrummer = live.some((e) => e.type === 'drummer');
    const hasCatapult = live.some((e) => e.type === 'catapult' && e.state === 'attack');
    const hasUrgentRunner = live.some(
      (e) => (e.type === 'sapper' || e.type === 'climber') && (e.x < CASTLE_X + 260 || e.state === 'climb')
    );
    const hasHeavyAtGate = live.some(
      (e) => (e.type === 'warlord' || e.type === 'juggernaut' || e.type === 'ram') && e.x < CASTLE_X + 280
    );

    let mode = 'auto';
    if (hasUrgentRunner) mode = 'runners';
    else if (hasDrummer && (game.upgrades.belltower || 0) === 0) mode = 'drummers';
    else if (hasGlider) mode = 'air';
    else if (hasCatapult) mode = 'catapult';
    else if (hasHeavyAtGate) mode = 'bosses';
    game.setFocusTarget(mode);
  }

  _updateAbilities(game) {
    const live = game.enemies.filter((e) => e.state !== 'dead' && e.x < WORLD_W - 20);
    if (live.length === 0) return;

    // W: Boiling Tar at gate whenever ground enemies are approaching/at the gate
    if (game.isAbilityUnlocked('tar') && game.cooldowns.tar <= 0) {
      const nearGate = live.filter(
        (e) => e.state !== 'glide' && e.state !== 'climb' && e.x <= CASTLE_X + 240
      ).length;
      if (nearGate >= 2 || live.some((e) => e.spec.isHeavy && e.x <= CASTLE_X + 250)) {
        game.activateAbility('tar', true);
      }
    }

    // R: Gate Slam when climbers are on wall or multiple foes crowd gate
    if (game.isAbilityUnlocked('gateslam') && game.cooldowns.gateslam <= 0) {
      const climbers = live.filter((e) => e.state === 'climb').length;
      const gateCrowders = live.filter((e) => e.x <= CASTLE_X + 240).length;
      if (climbers >= 1 || gateCrowders >= 3) {
        game.activateAbility('gateslam', true);
      }
    }

    // E: Catapult onto densest grounded armored/heavy cluster (casual aims at frontmost enemy)
    if (game.isAbilityUnlocked('catapult') && game.cooldowns.catapult <= 0) {
      const grounded = live.filter((e) => e.state !== 'glide' && e.state !== 'flung' && e.state !== 'climb');
      if (grounded.length >= 2 || grounded.some((e) => e.spec.isHeavy || e.type === 'lancer')) {
        const bestX = this.profile.smartTargeting
          ? this._findBestClusterX(grounded, 120, (e) =>
              e.spec.isHeavy ? 4 : e.spec.arrowResist || e.shieldHp > 0 ? 2.5 : 1
            )
          : grounded.reduce((min, e) => (e.x < min.x ? e : min), grounded[0]).x;
        if (bestX != null) {
          game.executeTargetedAbility('catapult', bestX);
        }
      }
    }

    // Q: Fire Volley onto densest cluster (casual aims at frontmost enemy)
    if (game.isAbilityUnlocked('volley') && game.cooldowns.volley <= 0) {
      if (live.length >= 3) {
        const bestX = this.profile.smartTargeting
          ? this._findBestClusterX(live, 110, (e) => (e.type === 'drummer' || e.type === 'catapult' ? 2 : 1))
          : live.reduce((min, e) => (e.x < min.x ? e : min), live[0]).x;
        if (bestX != null) {
          game.executeTargetedAbility('volley', bestX);
        }
      }
    }
  }

  _findBestClusterX(enemies, radius, weightFn) {
    if (enemies.length === 0) return null;
    let bestX = enemies[0].x;
    let bestScore = -1;
    for (const e of enemies) {
      let sc = 0;
      for (const o of enemies) {
        if (Math.abs(o.x - e.x) <= radius) sc += weightFn(o);
      }
      if (sc > bestScore) {
        bestScore = sc;
        bestX = e.x;
      }
    }
    return bestX;
  }
}
