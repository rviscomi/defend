import {
  ABILITY_BASE,
  CASTLE_TOP_Y,
  CASTLE_X,
  formatCompact,
  GRAVITY,
  GROUND_Y,
  RIGHT_BARRIER_X,
  SIEGE_CONDITIONS,
  TIER_DURATION,
  WORLD_W,
} from './constants.js';
import { sound } from './audio.js';
import { Enemy, FloatingText, Particle, Pikeman, Projectile, TarPool } from './entities.js';
import { clearSavedRunData, loadRecordData, loadSavedRunData, saveRecordData, saveRunData } from './storage.js';
import {
  createInitialUpgrades,
  getAbilityCooldown,
  getAbilityPowerMult,
  getAegisDamageMult,
  getAegisHpMult,
  getAegisShockBaseDmg,
  getBallistaBaseDmg,
  getBallistaCooldown,
  getBallistaPierce,
  getBelltowerBaseDmg,
  getBelltowerCooldown,
  getBelltowerHealCutPct,
  getBelltowerRangedStagger,
  getBelltowerSlowDuration,
  getBowBaseSpeed,
  getBowChargeRate,
  getBowDamageMult,
  getBowShotCount,
  getBrazierFireMult,
  getBrazierTarDurationBonus,
  getCatapultBoulderCount,
  getComboBountyBonus,
  getGateSpikesBaseDmg,
  getHeadshotMult,
  getMasonsHealPctPerSec,
  getMasonsRepairDelay,
  getMasonsTickInterval,
  getMaxChampions,
  getMoatBaseDps,
  getMoatSlowPct,
  getMoatWidth,
  getMortarBaseDmg,
  getMortarCooldown,
  getMortarRadius,
  getOverdrawWindow,
  getParapetShieldPct,
  getPikemanRankMult,
  getSunfireBaseDps,
  getSunfireBeamCount,
  getTowerArcherBaseHp,
  getTowerArcherCooldown,
  getTowerArcherRankMult,
  getTreasuryGoldMult,
  getTreasuryTierBonus,
  getUpgradeCostFor,
  getUpgradeSellValueFor,
  getVeteranMult,
  getWallFortifyMult,
  getWallRangedDrPct,
  hasBowFireArrows,
  PERFECT_OVERDRAW_RANK,
  UPGRADE_BY_ID,
  UPGRADE_DEFS,
} from './upgrades.js';
import {
  getBossCountForTier,
  getConditionForTier,
  getSpawnInterval,
  getTierFromTime,
  getTierSubtitle,
  pickEnemyType,
} from './waves.js';

const GAME_SPEED_STEPS = [1, 2, 4, 8];
const BOW_BASE_POWER = 0.35;

function buildTowerArcherSlots(hasTower) {
  const towerFootY = hasTower ? CASTLE_TOP_Y - 95 : CASTLE_TOP_Y;
  const coords = [
    [CASTLE_X - 62, CASTLE_TOP_Y],
    [CASTLE_X - 96, CASTLE_TOP_Y],
    [40, towerFootY],
    [76, towerFootY],
    [CASTLE_X - 128, CASTLE_TOP_Y],
    [58, towerFootY],
    [CASTLE_X - 154, CASTLE_TOP_Y],
    [CASTLE_X - 42, CASTLE_TOP_Y],
    // Mid-wall timber hoarding gallery slots (9-12)
    [CASTLE_X - 32, CASTLE_TOP_Y + 80],
    [CASTLE_X - 66, CASTLE_TOP_Y + 80],
    [CASTLE_X - 100, CASTLE_TOP_Y + 80],
    [CASTLE_X - 134, CASTLE_TOP_Y + 80],
  ];
  return Object.freeze(coords.map(([x, footY]) => Object.freeze({ x, y: footY - 28, footY })));
}

const TOWER_SLOTS_BASE = buildTowerArcherSlots(false);
const TOWER_SLOTS_WITH_TOWER = buildTowerArcherSlots(true);

export class Game {
  constructor(callbacks, options = {}) {
    this.callbacks = callbacks; // { onHudUpdate, onWaveBanner, onGameEnd }
    this.headless = Boolean(options.headless);
    this.nowMs =
      typeof options.nowMs === 'function'
        ? options.nowMs
        : () => (this.headless ? this.elapsed * 1000 : performance.now());
    this.telemetry = options.telemetry || null;
    this.reset('standard', true);
  }

  _applyEnemyDamage(enemy, amount, source, opts = undefined) {
    const prevHp = enemy.hp;
    const killed = enemy.takeDamage(amount, opts);
    if (this.telemetry?.onDamageDealt) {
      const effective = Math.max(0, prevHp - enemy.hp);
      this.telemetry.onDamageDealt(source, effective, amount, enemy, killed, Boolean(opts?.isHeadshot));
    }
    return killed;
  }

  reset(difficulty = 'standard', stayOnTitle = false) {
    this.difficulty = difficulty;
    this.isHardcore = difficulty === 'hardcore';
    this.phase = stayOnTitle ? 'title' : 'playing'; // title | playing | defeat
    this.paused = false;

    this.elapsed = 0;
    this.tier = 1;
    this.spawnTimer = 0.7;
    this.pendingBosses = 0;
    this.bossSpawnTimer = 0;
    this.autoSaveTimer = 0;

    this.castleMaxHp = this.isHardcore ? 460 : 500;
    this.castleHp = this.castleMaxHp;
    this.gold = this.isHardcore ? 85 : 100;
    this.unlimitedGold = false;
    this.score = 0;

    this.kills = 0;
    this.headshots = 0;
    this.flings = 0;
    this.arrowsFired = 0;
    this.arrowsHit = 0;

    this.combo = 0;
    this.comboTimer = 0;

    this.upgrades = createInitialUpgrades();
    this.consumableUses = {};
    this.recentUpgrades = [];

    this.condition = SIEGE_CONDITIONS.calm;
    this.warhornTimer = 0;
    this.ballistaTimer = 2.0;
    this.ballistaAngle = 0;
    this.mortarTimer = 2.8;
    this.bellTimer = 3.5;
    this.bellSwing = 0;
    this.bellWaves = []; // expanding toll rings [{ x, y, radius, maxRadius, life, maxLife }]
    this.moatTick = 0;
    this.sunfireBeams = []; // active visual beams [{ x, y, life }]
    this.sunfireTick = 0;
    this.overdrawTimer = 0;

    this.activeTool = 'bow'; // Longbow is always primary; Right-Click handles Grab & Fling
    this.targetingAbility = null; // null | 'volley' | 'catapult'
    this.focusTarget = 'auto'; // 'auto' | 'air' | 'drummers' | 'runners' | 'bosses' | 'catapult'
    this.gameSpeed = 1;
    this.cooldowns = { volley: 0, tar: 0, catapult: 0, gateslam: 0 };
    this.shockwaves = [];

    // Aim & pointer state
    this.pointerWorld = { x: 640, y: 400 };
    this.bowAimAngle = -0.25;
    this.isDrawingBow = false;
    this.bowPower = BOW_BASE_POWER;

    // Grab & fling state
    this.grabbedEnemy = null;
    this.hoveredEnemy = null;
    this.grabSamples = [];

    // Entities
    this.enemies = [];
    this.pikemen = [];
    this.projectiles = [];
    this.tarPools = [];
    this.particles = [];
    this.floatingTexts = [];
    this.towerArchers = [];
    this.masonTimer = 0;
    this.wallDamageCooldown = 0;

    // Feedback
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.wallHitFlash = 0;

    if (!stayOnTitle) {
      this.startRun();
    }
    this.callbacks.onHudUpdate(this);
  }

  getContinuousTier() {
    return 1 + Math.max(0, this.elapsed) / TIER_DURATION;
  }

  getBowOrigin() {
    return { x: CASTLE_X - 12, y: CASTLE_TOP_Y - 36 };
  }

  getBowSpeed() {
    const baseSpeed = getBowBaseSpeed(this.upgrades.bowPower);
    const condArrowSpeed = this.condition?.arrowSpeedMult || 1.0;
    return baseSpeed * (0.42 + this.bowPower * 0.72) * condArrowSpeed;
  }

  getBowLaunchVelocity() {
    const speed = this.getBowSpeed();
    return {
      vx: Math.cos(this.bowAimAngle) * speed,
      vy: Math.sin(this.bowAimAngle) * speed,
    };
  }

  getAbilityCooldownMax(key) {
    return getAbilityCooldown(ABILITY_BASE[key].cooldown, this.upgrades.abilities);
  }

  getVeteranMultiplier() {
    return getVeteranMult(this.upgrades.veteran || 0);
  }

  computeCastleMaxHp() {
    const base = this.isHardcore ? 460 : 500;
    const fort = getWallFortifyMult(this.upgrades.wallFortify || 0);
    const aegisLvl = this.upgrades.aegis || 0;
    const aegisMult = getAegisHpMult(aegisLvl);
    const aegisFlat = aegisLvl > 0 ? 350 : 0;
    return Math.round(base * fort * aegisMult) + aegisFlat;
  }

  getBrazierFireMult() {
    return getBrazierFireMult(this.upgrades.brazier || 0);
  }

  getAegisDamageMult() {
    return getAegisDamageMult(this.upgrades.aegis || 0);
  }

  getDefenderHaste() {
    return this.warhornTimer > 0 ? 1.4 : 1.0;
  }

  hasGuaranteedOverdraw() {
    return (this.upgrades.sharpshooter || 0) >= PERFECT_OVERDRAW_RANK;
  }

  isOverdrawSweetSpot() {
    if (!this.isDrawingBow || this.bowPower < 0.96) return false;
    if (this.hasGuaranteedOverdraw()) return true;
    const windowSec = getOverdrawWindow(this.upgrades.sharpshooter || 0);
    return this.overdrawTimer > 0 && this.overdrawTimer <= windowSec;
  }

  getHeadshotMultiplier() {
    return getHeadshotMult(this.upgrades.sharpshooter || 0);
  }

  getUpgradeCost(id) {
    const def = UPGRADE_BY_ID.get(id);
    return getUpgradeCostFor(def, this.upgrades[id] || 0, this.tier, this.consumableUses?.[id] || 0);
  }

  getUpgradeSellValue(id) {
    const def = UPGRADE_BY_ID.get(id);
    return getUpgradeSellValueFor(def, this.upgrades[id] || 0);
  }

  sellUpgrade(id) {
    const def = UPGRADE_BY_ID.get(id);
    if (!def || def.isConsumable) return false;
    const lvl = this.upgrades[id] || 0;
    if (lvl <= 0) return false;

    const refund = getUpgradeSellValueFor(def, lvl);
    this.upgrades[id] = lvl - 1;
    this.gold += refund;
    this.telemetry?.onGoldEarned?.('sell', refund, id);

    if (id === 'wallFortify' || id === 'aegis') {
      this.castleMaxHp = this.computeCastleMaxHp();
      this.castleHp = Math.min(this.castleHp, this.castleMaxHp);
    } else if (id === 'barracks') {
      this.syncPikemen();
    } else if (id === 'veteran') {
      this.syncPikemen();
      this.syncTowerArchers();
    } else if (id === 'towerArchers') {
      this.syncTowerArchers();
    }

    sound.playCoin();
    this.saveRun();
    this.callbacks.onHudUpdate(this);
    return true;
  }

  enableUnlimitedGold() {
    this.unlimitedGold = true;
    this.gold = Math.max(this.gold, 999999999);
    sound.playVictory();
    this.saveRun();
    this.callbacks.onWaveBanner('KONAMI CODE!', 'Unlimited Gold & Tier Warp Unlocked');
    this.callbacks.onHudUpdate(this);
  }

  warpToTier(tierNum) {
    if (!this.unlimitedGold) return false;
    const target = Math.max(1, Math.min(999, Math.floor(Number(tierNum) || 1)));
    this.tier = target;
    this.elapsed = (target - 1) * TIER_DURATION;
    this.condition = SIEGE_CONDITIONS[getConditionForTier(target)] || SIEGE_CONDITIONS.calm;
    this.spawnTimer = 0.45;
    this.pendingBosses = getBossCountForTier(target);
    this.bossSpawnTimer = 2.0;
    this.paused = false;
    this.castleHp = this.castleMaxHp;
    sound.playWaveHorn();
    this.saveRun();
    const condLabel = this.condition.label ? ` · ${this.condition.label}` : '';
    this.callbacks.onWaveBanner(`TIER ${target}`, `${getTierSubtitle(target)}${condLabel}`);
    this.callbacks.onHudUpdate(this);
    return true;
  }

  isAbilityUnlocked(key) {
    const cfg = ABILITY_BASE[key];
    if (!cfg) return false;
    if (this.unlimitedGold) return true;
    return this.tier >= (cfg.unlockTier || 1);
  }

  isUpgradeUnlocked(id) {
    const def = UPGRADE_BY_ID.get(id);
    if (!def) return false;
    if (this.unlimitedGold) return true;
    if ((this.upgrades[id] || 0) > 0) return true;
    return this.tier >= (def.unlockTier || 1);
  }

  hasInjuredDefender() {
    return (
      this.pikemen.some((p) => p.alive && p.hp < p.maxHp) ||
      this.towerArchers.some((a) => a.alive && a.hp < a.maxHp)
    );
  }

  canAffordAnyUpgrade() {
    if (this.canHireArcher() && (this.unlimitedGold || this.gold >= this.getHireArcherCost())) return true;
    if (this.canHirePikeman() && (this.unlimitedGold || this.gold >= this.getHirePikemanCost())) return true;
    if (this.canHireChampion() && (this.unlimitedGold || this.gold >= this.getHireChampionCost())) return true;
    for (const def of UPGRADE_DEFS) {
      const lvl = this.upgrades[def.id] || 0;
      const unlocked = this.unlimitedGold || lvl > 0 || this.tier >= (def.unlockTier || 1);
      if (!unlocked) continue;
      if (def.combatOnly && this.phase !== 'playing') continue;
      if (def.id === 'repair' && this.castleHp >= this.castleMaxHp) continue;
      if (def.id === 'healDefenders' && !this.hasInjuredDefender()) continue;
      const cost = getUpgradeCostFor(def, lvl, this.tier, this.consumableUses?.[def.id] || 0);
      if (!Number.isFinite(cost)) continue;
      if (this.unlimitedGold || this.gold >= cost) return true;
    }
    return false;
  }

  buyUpgrade(id) {
    const def = UPGRADE_BY_ID.get(id);
    if (!def) return false;
    if (!this.isUpgradeUnlocked(id)) return false;
    if (def.combatOnly && this.phase !== 'playing') return false;
    const lvl = this.upgrades[id] || 0;
    if (def.maxLevel && lvl >= def.maxLevel) return false;
    if (id === 'repair' && this.castleHp >= this.castleMaxHp) return false;
    if (id === 'healDefenders' && !this.hasInjuredDefender()) return false;

    const uses = this.consumableUses?.[id] || 0;
    const cost = getUpgradeCostFor(def, lvl, this.tier, uses);
    if (!Number.isFinite(cost)) return false;
    if (!this.unlimitedGold && this.gold < cost) return false;

    if (!this.unlimitedGold) {
      this.gold -= cost;
    }
    if (def.isConsumable) {
      this.consumableUses[id] = uses + 1;
    } else {
      this.upgrades[id] = lvl + 1;
    }
    this.telemetry?.onGoldSpent?.(def.isConsumable ? 'consumable' : 'upgrade', id, cost, this.upgrades[id] || 0);

    if (id === 'wallFortify') {
      const prevMax = this.castleMaxHp;
      this.castleMaxHp = this.computeCastleMaxHp();
      const gain = Math.max(120, this.castleMaxHp - prevMax);
      const prevHp = this.castleHp;
      this.castleHp = Math.min(this.castleMaxHp, this.castleHp + gain);
      this.telemetry?.onWallHealed?.('wallFortify', this.castleHp - prevHp);
    } else if (id === 'repair') {
      const heal = Math.max(140, Math.round(this.castleMaxHp * 0.25));
      const prevHp = this.castleHp;
      this.castleHp = Math.min(this.castleMaxHp, this.castleHp + heal);
      this.telemetry?.onWallHealed?.('repair', this.castleHp - prevHp);
    } else if (id === 'healDefenders') {
      let healedCount = 0;
      const slots = this.getTowerArcherSlots();
      for (const p of this.pikemen) {
        if (!p.alive || p.hp >= p.maxHp) continue;
        const gain = Math.max(40, Math.round(p.maxHp * 0.5));
        p.hp = Math.min(p.maxHp, p.hp + gain);
        this.spawnSparks(p.x, p.y - 28, '#2ea89b', 8);
        healedCount++;
      }
      for (let i = 0; i < this.towerArchers.length; i++) {
        const a = this.towerArchers[i];
        if (!a.alive || a.hp >= a.maxHp) continue;
        const gain = Math.max(40, Math.round(a.maxHp * 0.5));
        a.hp = Math.min(a.maxHp, a.hp + gain);
        const slot = slots[i];
        if (slot) this.spawnSparks(slot.x, slot.y - 6, '#2ea89b', 7);
        healedCount++;
      }
      if (healedCount > 0) {
        this.floatingTexts.push(
          new FloatingText(CASTLE_X + 35, CASTLE_TOP_Y - 58, `HEALING WARD! (${healedCount})`, '#21867a', 1.15)
        );
      }
    } else if (id === 'warhorn') {
      this.cooldowns.volley *= 0.6;
      this.cooldowns.tar *= 0.6;
      this.cooldowns.catapult *= 0.6;
      this.cooldowns.gateslam *= 0.6;
      this.warhornTimer = 15.0;
      sound.playWaveHorn();
      this.floatingTexts.push(new FloatingText(CASTLE_X + 20, CASTLE_TOP_Y - 50, 'WARHORN SURGE!', '#c98a1c', 1.25));
    } else if (id === 'aegis') {
      const prevMax = this.castleMaxHp;
      this.castleMaxHp = this.computeCastleMaxHp();
      const prevHp = this.castleHp;
      this.castleHp = Math.min(this.castleMaxHp, this.castleHp + Math.max(400, this.castleMaxHp - prevMax));
      this.telemetry?.onWallHealed?.('aegis', this.castleHp - prevHp);
      sound.playVictory();
      this.floatingTexts.push(new FloatingText(CASTLE_X + 10, CASTLE_TOP_Y - 60, 'AEGIS WARD FORGED!', '#28568a', 1.3));
    } else if (id === 'cataclysm') {
      this.triggerCataclysm();
    } else if (id === 'barracks') {
      // First training rank includes a starter pikeman if the gate is empty
      if (lvl === 0 && this.getLivingPikemenCount() === 0) {
        this.addRegularPikeman();
      }
      this.syncPikemen();
    } else if (id === 'veteran') {
      this.syncPikemen();
      this.syncTowerArchers();
    } else if (id === 'towerArchers') {
      // First training rank includes a starter archer if the battlements are empty
      if (lvl === 0 && this.getLivingArchersCount() === 0) {
        this.addTowerArcher();
      }
      this.syncTowerArchers();
    }

    this.recordRecentUpgrade(id);
    sound.playCoin();
    this.saveRun();
    this.callbacks.onHudUpdate(this);
    return true;
  }

  recordRecentUpgrade(id) {
    if (!UPGRADE_BY_ID.has(id)) return;
    const idx = this.recentUpgrades.indexOf(id);
    if (idx === 0) return;
    if (idx !== -1) this.recentUpgrades.splice(idx, 1);
    this.recentUpgrades.unshift(id);
  }

  addRegularPikeman() {
    const dead = this.pikemen.find((p) => !p.alive && !p.isChampion);
    if (dead) {
      dead.alive = true;
      dead.hp = dead.maxHp;
      dead.hitFlash = 0;
      dead.x = CASTLE_X + 14;
      return dead;
    }
    const regularCount = this.pikemen.filter((p) => !p.isChampion).length;
    if (regularCount >= 8) return null;
    const p = new Pikeman(regularCount, false);
    this.pikemen.push(p);
    this.syncPikemen();
    return p;
  }

  addChampion() {
    const cap = this.getMaxChampions();
    const dead = this.pikemen.find((p) => !p.alive && p.isChampion);
    if (dead) {
      dead.alive = true;
      dead.hp = dead.maxHp;
      dead.hitFlash = 0;
      dead.x = CASTLE_X + 36;
      return dead;
    }
    const champCount = this.pikemen.filter((p) => p.isChampion).length;
    if (champCount >= cap) return null;
    const p = new Pikeman(8 + champCount, true);
    this.pikemen.push(p);
    this.syncPikemen();
    return p;
  }

  getMaxChampions() {
    return getMaxChampions(this.upgrades.barracks || 0);
  }

  getLivingEnemyCount() {
    let n = 0;
    for (const e of this.enemies) {
      if (e.state !== 'dead') n++;
    }
    return n;
  }

  getLivingPikemenCount() {
    let n = 0;
    for (const p of this.pikemen) {
      if (p.alive && !p.isChampion) n++;
    }
    return n;
  }

  getLivingChampionsCount() {
    let n = 0;
    for (const p of this.pikemen) {
      if (p.alive && p.isChampion) n++;
    }
    return n;
  }

  getLivingArchersCount() {
    let n = 0;
    for (const a of this.towerArchers) {
      if (a.alive) n++;
    }
    return n;
  }

  canHireArcher() {
    return this.getLivingArchersCount() < 12;
  }

  canHirePikeman() {
    return this.getLivingPikemenCount() < 8;
  }

  canHireChampion() {
    return this.getLivingChampionsCount() < this.getMaxChampions();
  }

  getHireArcherCost() {
    return Math.round(35 * Math.pow(1.13, this.getLivingArchersCount()) * Math.pow(1.11, Math.max(0, this.tier - 1)));
  }

  getHirePikemanCost() {
    return Math.round(35 * Math.pow(1.13, this.getLivingPikemenCount()) * Math.pow(1.11, Math.max(0, this.tier - 1)));
  }

  getHireChampionCost() {
    return Math.round(250 * Math.pow(1.12, Math.max(0, this.tier - 1)));
  }

  addTowerArcher() {
    const lvl = this.upgrades.towerArchers || 0;
    const vet = this.getVeteranMultiplier();
    const maxHp = Math.round(getTowerArcherBaseHp(lvl) * vet);
    const dead = this.towerArchers.find((a) => !a.alive);
    if (dead) {
      dead.alive = true;
      dead.hp = maxHp;
      dead.maxHp = maxHp;
      dead.hitFlash = 0;
      dead.fireTimer = 0.3 + Math.random() * 1.1;
      return dead;
    }
    if (this.towerArchers.length >= 12) return null;
    const a = { alive: true, hp: maxHp, maxHp, hitFlash: 0, fireTimer: 0.3 + Math.random() * 1.1 };
    this.towerArchers.push(a);
    return a;
  }

  hireDefender(kind) {
    const cfg = {
      towerArchers: {
        canHire: () => this.canHireArcher(),
        getCost: () => this.getHireArcherCost(),
        add: () => {
          this.addTowerArcher();
          this.syncTowerArchers();
        },
      },
      barracks: {
        canHire: () => this.canHirePikeman(),
        getCost: () => this.getHirePikemanCost(),
        add: () => this.addRegularPikeman(),
      },
      champion: {
        canHire: () => this.canHireChampion(),
        getCost: () => this.getHireChampionCost(),
        add: () => this.addChampion(),
      },
    }[kind];
    if (!cfg || !cfg.canHire()) return false;
    const cost = cfg.getCost();
    if (!this.unlimitedGold && this.gold < cost) return false;
    if (!this.unlimitedGold) this.gold -= cost;
    cfg.add();
    this.recordRecentUpgrade(kind === 'champion' ? 'barracks' : kind);
    this.telemetry?.onGoldSpent?.('hire', kind, cost, 0);
    sound.playCoin();
    this.saveRun();
    this.callbacks.onHudUpdate(this);
    return true;
  }

  announceQuickBuy(label, color = '#9c670b') {
    if (this.phase !== 'playing') return;
    this.floatingTexts.push(new FloatingText(CASTLE_X + 35, CASTLE_TOP_Y - 54, label, color, 1.05));
  }

  syncPikemen() {
    const lvl = this.upgrades.barracks;
    const maxChamps = this.getMaxChampions();
    const vet = this.getVeteranMultiplier();
    const rankMult = getPikemanRankMult(lvl);

    const regulars = this.pikemen.filter((p) => !p.isChampion).slice(0, 8);
    const champs = this.pikemen.filter((p) => p.isChampion).slice(0, maxChamps);
    this.pikemen = [...regulars, ...champs];

    for (const p of this.pikemen) {
      const prevMax = p.maxHp;
      const hpBase = p.isChampion ? 1200 : 150;
      const dmgBase = p.isChampion ? 115 : 26;
      p.maxHp = Math.round(hpBase * rankMult * vet);
      p.hp = p.alive ? Math.min(p.maxHp, p.hp + Math.max(0, p.maxHp - prevMax)) : 0;
      p.damage = Math.round(dmgBase * rankMult * vet);
      p.attackRate = p.isChampion
        ? Math.max(0.7, 1.05 - Math.min(0.35, lvl * 0.02))
        : Math.max(0.5, 0.78 - Math.min(0.28, lvl * 0.025));
    }
  }

  startRun() {
    this.phase = 'playing';
    this.paused = false;
    sound.playWaveHorn();
    this.saveRun();
    this.callbacks.onWaveBanner('ENDLESS SIEGE', 'Hold the keep — press U anytime to upgrade');
    this.callbacks.onHudUpdate(this);
  }

  handleTierAdvance(newTier) {
    this.tier = newTier;
    this.condition = SIEGE_CONDITIONS[getConditionForTier(newTier)] || SIEGE_CONDITIONS.calm;

    // Periodic Treasury bounty keeps the economy flowing seamlessly with no wave breaks
    const treasuryBonus = getTreasuryTierBonus(this.upgrades.treasury || 0);
    const baseBonus = 20 + newTier * 7;
    const bonus = baseBonus + treasuryBonus;
    this.gold += bonus;
    this.telemetry?.onGoldEarned?.('tierBonus', baseBonus);
    if (treasuryBonus > 0) this.telemetry?.onGoldEarned?.('treasuryTierBonus', treasuryBonus);
    this.telemetry?.onTierAdvance?.(newTier, this.condition.id);
    this.score += 300 * newTier;
    this.floatingTexts.push(
      new FloatingText(CASTLE_X + 60, CASTLE_TOP_Y - 76, `+${formatCompact(bonus)}g`, '#9c670b', 1.05)
    );

    const bosses = getBossCountForTier(newTier);
    if (bosses > 0) {
      this.pendingBosses += bosses;
      this.bossSpawnTimer = 2.0;
    }

    this.saveRecord();
    this.saveRun();
  }

  update(dt) {
    if (this.phase === 'title' || this.phase === 'defeat' || this.paused) {
      return;
    }

    const baseDt = Math.min(dt, 0.05);
    const speed = this.phase === 'playing' ? this.gameSpeed : 1;
    const totalDt = baseDt * speed;
    const maxSubStep = 1 / 60;
    const steps = Math.max(1, Math.ceil(totalDt / maxSubStep));
    const subDt = totalDt / steps;

    for (let i = 0; i < steps; i++) {
      if (i > 0 && this.phase !== 'playing') break;
      this._updateStep(subDt);
    }

    this.callbacks.onHudUpdate(this);
  }

  _updateStep(step) {
    this.elapsed += step;

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - step);
    if (this.wallHitFlash > 0) this.wallHitFlash = Math.max(0, this.wallHitFlash - step * 3);

    // Cooldowns (Warhorn accelerates Siege Power cooldown recovery by 2.5×)
    const cdStep = step * (this.warhornTimer > 0 ? 2.5 : 1.0);
    for (const key of Object.keys(this.cooldowns)) {
      if (this.cooldowns[key] > 0) {
        this.cooldowns[key] = Math.max(0, this.cooldowns[key] - cdStep);
      }
    }

    // Combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= step;
      if (this.comboTimer <= 0) {
        this.combo = 0;
      }
    }

    // Warhorn buff timer
    if (this.warhornTimer > 0) {
      this.warhornTimer = Math.max(0, this.warhornTimer - step);
    }

    // Bow draw charging + Overdraw sweet spot
    if (this.isDrawingBow) {
      const chargeRate = getBowChargeRate(this.upgrades.bowPower) * this.getDefenderHaste();
      this.bowPower = Math.min(1, this.bowPower + step * chargeRate);
      if (this.bowPower >= 0.96) {
        this.overdrawTimer += step;
      }
      this.updateBowAim(this.pointerWorld);
    } else {
      this.overdrawTimer = 0;
    }

    // Continuous Endless Siege tier escalation & enemy spawning
    if (this.phase === 'playing') {
      const nextTier = getTierFromTime(this.elapsed);
      if (nextTier > this.tier) {
        this.handleTierAdvance(nextTier);
      }

      const continuousTier = this.getContinuousTier();
      this.spawnTimer -= step;
      if (this.spawnTimer <= 0) {
        const aliveCounts = {};
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          aliveCounts[e.type] = (aliveCounts[e.type] || 0) + 1;
        }
        const type = pickEnemyType(this.tier, aliveCounts);
        const enemy = new Enemy(type, continuousTier, this.isHardcore);
        this.enemies.push(enemy);
        this.telemetry?.onEnemySpawned?.(enemy);
        this.spawnTimer = getSpawnInterval(this.elapsed, this.isHardcore);
      }

      if (this.pendingBosses > 0) {
        this.bossSpawnTimer -= step;
        if (this.bossSpawnTimer <= 0) {
          this.pendingBosses--;
          this.bossSpawnTimer = 6.5;
          const boss = new Enemy('warlord', continuousTier, this.isHardcore);
          this.enemies.push(boss);
          this.telemetry?.onEnemySpawned?.(boss);
        }
      }

      this.autoSaveTimer += step;
      if (this.autoSaveTimer >= 10) {
        this.autoSaveTimer = 0;
        this.saveRun();
      }
    }

    // Passive Mason repair (delay & tick interval both get faster as Masons rank up!)
    if (this.wallDamageCooldown > 0) {
      this.wallDamageCooldown = Math.max(0, this.wallDamageCooldown - step);
    }
    if (this.upgrades.masons > 0 && this.wallDamageCooldown <= 0 && this.castleHp < this.castleMaxHp && this.phase === 'playing') {
      const mLvl = this.upgrades.masons;
      const tickInterval = getMasonsTickInterval(mLvl);
      this.masonTimer += step;
      if (this.masonTimer >= tickInterval) {
        this.masonTimer -= tickInterval;
        const healPerSec = Math.max(mLvl * 3, this.castleMaxHp * (getMasonsHealPctPerSec(mLvl) / 100));
        const heal = Math.max(1, Math.round(healPerSec * tickInterval));
        const prevHp = this.castleHp;
        this.castleHp = Math.min(this.castleMaxHp, this.castleHp + heal);
        this.telemetry?.onWallHealed?.('masons', this.castleHp - prevHp);
      }
    }

    this.updateTowerArchers(step);
    this.updateBallista(step);
    this.updateMortar(step);
    this.updateSunfire(step);
    this.updateBelltower(step);
    this.updateMoat(step);
    this.updateTarPools(step);
    this.updatePikemen(step);
    this.updateEnemies(step);
    this.updateProjectiles(step);
    this.updateParticlesAndText(step);
  }

  setGameSpeed(speed) {
    const next = GAME_SPEED_STEPS.includes(speed) ? speed : 1;
    if (this.gameSpeed === next) return this.gameSpeed;
    this.gameSpeed = next;
    if (this.phase === 'playing') {
      this.floatingTexts.push(
        new FloatingText(CASTLE_X + 110, CASTLE_TOP_Y - 12, `SPEED: ${next}×`, next > 1 ? '#a66f14' : '#594f44', 0.95)
      );
    }
    this.saveRun();
    this.callbacks.onHudUpdate(this);
    return this.gameSpeed;
  }

  cycleGameSpeed() {
    const idx = GAME_SPEED_STEPS.indexOf(this.gameSpeed);
    const next = GAME_SPEED_STEPS[(idx + 1) % GAME_SPEED_STEPS.length];
    return this.setGameSpeed(next);
  }

  setFocusTarget(mode) {
    const labels = {
      auto: 'FOCUS: AUTO',
      air: 'FOCUS: AIR',
      drummers: 'FOCUS: DRUMMERS',
      runners: 'FOCUS: FAST THREATS',
      bosses: 'FOCUS: HEAVY',
      catapult: 'FOCUS: CATAPULTS',
    };
    if (!labels[mode]) return this.focusTarget;
    if (this.focusTarget === mode) return this.focusTarget;
    this.focusTarget = mode;
    if (this.phase === 'playing') {
      this.floatingTexts.push(
        new FloatingText(
          CASTLE_X + 10,
          CASTLE_TOP_Y - 58,
          labels[mode],
          mode === 'auto' ? '#274f7d' : '#a93226',
          1.1
        )
      );
    }
    this.saveRun();
    this.callbacks.onHudUpdate(this);
    return this.focusTarget;
  }

  getFocusCandidates(liveEnemies, { allowArcherFallback = true } = {}) {
    if (this.focusTarget === 'auto') return [];
    const matcher = {
      air: (e) => e.type === 'glider',
      drummers: (e) => e.type === 'drummer',
      runners: (e) => e.type === 'sapper' || e.type === 'climber' || e.type === 'lancer',
      bosses: (e) => e.type === 'warlord' || e.type === 'juggernaut' || e.type === 'ram',
      catapult: (e) => e.type === 'catapult',
    }[this.focusTarget];
    if (!matcher) return [];
    let matches = liveEnemies.filter(matcher);
    if (matches.length === 0 && this.focusTarget === 'drummers' && allowArcherFallback) {
      matches = liveEnemies.filter((e) => e.type === 'archer');
    }
    return matches;
  }

  getTowerArcherSlots() {
    return this.upgrades.wallFortify >= 1 ? TOWER_SLOTS_WITH_TOWER : TOWER_SLOTS_BASE;
  }

  syncTowerArchers() {
    const lvl = this.upgrades.towerArchers || 0;
    const vet = this.getVeteranMultiplier();
    const maxHp = Math.round(getTowerArcherBaseHp(lvl) * vet);

    if (this.towerArchers.length > 12) {
      this.towerArchers.length = 12;
    }
    for (const a of this.towerArchers) {
      const prevMax = a.maxHp || maxHp;
      a.maxHp = maxHp;
      if (a.alive) {
        a.hp = Math.min(maxHp, a.hp + Math.max(0, maxHp - prevMax));
      } else {
        a.hp = 0;
      }
    }
  }

  getFallenPikemenCount() {
    let n = 0;
    for (const p of this.pikemen) {
      if (!p.alive) n++;
    }
    return n;
  }

  getFallenArchersCount() {
    let n = 0;
    for (const a of this.towerArchers) {
      if (!a.alive) n++;
    }
    return n;
  }

  isGroundedEnemy(e) {
    return (
      e.state !== 'dead' &&
      e.state !== 'grabbed' &&
      e.state !== 'flung' &&
      e.state !== 'climb' &&
      e.state !== 'glide'
    );
  }

  getMoatSlowMult(e) {
    const lvl = this.upgrades.moat || 0;
    if (lvl > 0 && e.state === 'march' && e.x >= CASTLE_X && e.x <= this.getMoatRight()) {
      return 1 - getMoatSlowPct(lvl) / 100;
    }
    return 1.0;
  }

  getEnemySlowMult(e) {
    return Math.min(e.slowTimer > 0 ? 0.48 : 1.0, this.getMoatSlowMult(e));
  }

  getEnemyMoveSpeed(e) {
    const slowMult = this.getEnemySlowMult(e);
    const rallyMult = e.ralliedTimer > 0 ? 1.28 : 1.0;
    const condSpeed = this.condition.speedMult || 1.0;
    return e.speed * slowMult * rallyMult * condSpeed;
  }

  getEnemyVelocity(e) {
    if (e.state === 'march' || e.state === 'glide') {
      return { vx: -this.getEnemyMoveSpeed(e), vy: 0 };
    }
    if (e.state === 'climb' && e.y > CASTLE_TOP_Y + 8) {
      return { vx: 0, vy: -(e.spec.climbSpeed || 42) * this.getEnemySlowMult(e) };
    }
    return { vx: 0, vy: 0 };
  }

  damageTowerArcher(index, amount, attackerType = 'unknown') {
    const a = this.towerArchers[index];
    if (!a || !a.alive) return false;
    const isRanged = attackerType === 'archer' || attackerType === 'catapult';
    const parapetMult = isRanged ? 1 - getParapetShieldPct(this.upgrades.wallFortify || 0) / 100 : 1.0;
    const reduced = Math.max(1, Math.round(amount * parapetMult));
    const prevHp = a.hp;
    a.hp -= reduced;
    a.hitFlash = 0.2;
    const slot = this.getTowerArcherSlots()[index];
    const died = a.hp <= 0;
    this.telemetry?.onDefenderDamaged?.('towerArcher', Math.min(prevHp, reduced), attackerType, died);
    if (died) {
      a.hp = 0;
      a.alive = false;
      if (slot) {
        this.spawnSparks(slot.x, slot.y + 8, '#28568a', 10);
        this.floatingTexts.push(new FloatingText(slot.x + 8, slot.y - 16, 'ARCHER DOWN!', '#c2352b', 0.95));
      }
      this.callbacks.onHudUpdate(this);
      return true;
    }
    return false;
  }

  computeArcherThreatScore(e, isFocused = false) {
    let score = (WORLD_W - e.x) * 0.25;

    if ((e.type === 'climber' || e.type === 'glider') && e.state === 'climb' && e.y <= CASTLE_TOP_Y + 12) {
      score += 1400;
    } else if (e.type === 'sapper') {
      score += 520 + (e.x < CASTLE_X + 260 ? 880 : 0);
    } else if (e.type === 'catapult') {
      score += 440 + (e.state === 'attack' ? 240 : 0);
    } else if (e.type === 'climber') {
      score += 420 + (e.state === 'climb' ? 180 : 0);
    } else if (e.type === 'glider') {
      score += 400;
    } else if (e.type === 'drummer') {
      score += 360;
    } else if (e.type === 'archer') {
      score += 320 + (e.state === 'attack' ? 160 : 0);
    } else if (e.type === 'lancer') {
      score += 220;
    } else if (e.type === 'warlord') {
      score += 210;
    } else if (e.type === 'ram') {
      score += 180;
    } else {
      score += 120;
    }

    // Penalize shielded and arrow-resistant tanks so archers prioritize soft high-value threats
    if (e.hasFrontShield()) score -= 140;
    if (e.spec.arrowResist) score -= Math.round(e.spec.arrowResist * 200);

    // Apply AI Focus Fire doctrine as a strong priority bonus while allowing immediate wall/gate emergencies through
    if (isFocused) score += 850;

    return score;
  }

  pickArcherTarget(liveEnemies, incomingDmgMap, focusSet = null) {
    if (liveEnemies.length === 0) return null;

    const resolvedFocus = focusSet ?? new Set(this.getFocusCandidates(liveEnemies));

    // Prefer targets that aren't already doomed by in-flight arrows, spilling over to other enemies if all focused targets are doomed
    const notDoomed = liveEnemies.filter((e) => (incomingDmgMap.get(e.id) || 0) < e.hp + (e.shieldHp || 0));
    const candidates = notDoomed.length > 0 ? notDoomed : liveEnemies;

    let best = candidates[0];
    let bestScore = this.computeArcherThreatScore(best, resolvedFocus.has(best));
    for (let i = 1; i < candidates.length; i++) {
      const cur = candidates[i];
      const sc = this.computeArcherThreatScore(cur, resolvedFocus.has(cur));
      if (sc > bestScore) {
        bestScore = sc;
        best = cur;
      }
    }
    return best;
  }

  updateTowerArchers(dt) {
    const lvl = this.upgrades.towerArchers;
    const count = Math.min(12, this.towerArchers.length);
    if (count <= 0 || this.phase !== 'playing') return;

    for (const a of this.towerArchers) {
      if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt);
    }

    // Exclude dead, grabbed, and airborne flung enemies (fall back to flung only if nothing else exists)
    const onField = this.enemies.filter(
      (e) => e.state !== 'dead' && e.state !== 'grabbed' && e.x < WORLD_W - 20
    );
    if (onField.length === 0) return;
    const groundedOrActive = onField.filter((e) => e.state !== 'flung');
    const liveEnemies = groundedOrActive.length > 0 ? groundedOrActive : onField;

    // Build incoming damage map from in-flight projectiles so archers avoid overkill
    const incomingDmgMap = new Map();
    for (const p of this.projectiles) {
      if (!p.alive || p.stuck || p.owner === 'enemy' || p.targetEnemyId == null) continue;
      incomingDmgMap.set(p.targetEnemyId, (incomingDmgMap.get(p.targetEnemyId) || 0) + p.damage);
    }

    const slots = this.getTowerArcherSlots();
    const haste = this.getDefenderHaste();
    const vet = this.getVeteranMultiplier();
    const hasBrazier = this.upgrades.brazier > 0;
    const brazierBonus = this.getBrazierFireMult();
    const rankMult = getTowerArcherRankMult(lvl);
    const bowScale = Math.pow(1.1, this.upgrades.bowPower);
    const arrowDmg = Math.round(18 * bowScale * vet * brazierBonus * rankMult);
    const cooldownBase = getTowerArcherCooldown(lvl);
    const towerArrowSpeed = 760 * (this.condition?.arrowSpeedMult || 1.0);

    let focusSet = null;
    for (let i = 0; i < count; i++) {
      const archer = this.towerArchers[i];
      if (!archer || !archer.alive) continue;
      archer.fireTimer -= dt * haste;
      if (archer.fireTimer <= 0) {
        archer.fireTimer = cooldownBase + Math.random() * 0.25;
        if (!focusSet) focusSet = new Set(this.getFocusCandidates(liveEnemies));
        const target = this.pickArcherTarget(liveEnemies, incomingDmgMap, focusSet);
        if (!target) continue;

        const slot = slots[i];
        const aimY = target.y - target.spec.height * 0.6;

        // 2-pass lead prediction using actual flightTime for marching, gliding, and climbing enemies
        const { vx: targetVx, vy: targetVy } = this.getEnemyVelocity(target);

        let flightTime = Math.max(0.28, Math.min(1.15, Math.hypot(target.x - slot.x, aimY - slot.y) / towerArrowSpeed));
        let dx = target.x + targetVx * flightTime - slot.x;
        let dy = aimY + targetVy * flightTime - slot.y;
        flightTime = Math.max(0.28, Math.min(1.15, Math.hypot(dx, dy) / towerArrowSpeed));
        dx = target.x + targetVx * flightTime - slot.x;
        dy = aimY + targetVy * flightTime - slot.y;

        const vx = dx / flightTime - 0.5 * this.condition.wind * flightTime + (Math.random() - 0.5) * 24;
        const vy = (dy - 0.5 * GRAVITY * flightTime * flightTime) / flightTime + (Math.random() - 0.5) * 18;

        const proj = new Projectile({
          x: slot.x,
          y: slot.y,
          vx,
          vy,
          damage: arrowDmg,
          owner: 'tower',
          kind: hasBrazier ? 'fireArrow' : 'arrow',
          source: 'towerArcher',
        });
        proj.targetEnemyId = target.id;
        this.projectiles.push(proj);

        // Register expected damage immediately so subsequent archers this tick avoid overkilling
        const effDmg = !target.armorBroken && target.spec.arrowResist ? Math.round(arrowDmg * (1 - target.spec.arrowResist)) : arrowDmg;
        incomingDmgMap.set(target.id, (incomingDmgMap.get(target.id) || 0) + Math.max(1, effDmg));
      }
    }
  }

  updateBallista(dt) {
    const lvl = this.upgrades.ballista;
    if (lvl <= 0 || this.phase !== 'playing') return;

    const liveEnemies = this.enemies.filter((e) => e.state !== 'dead' && e.x < WORLD_W - 15);
    if (liveEnemies.length === 0) return;

    // Prioritize heavy siege targets (or active AI Focus Fire doctrine; don't divert heavy bolts to weak archers)
    const focusPool = this.getFocusCandidates(liveEnemies, { allowArcherFallback: false });
    const pool = focusPool.length > 0 ? focusPool : liveEnemies;
    const target = pool.reduce((best, cur) => {
      const prio = (e) =>
        e.type === 'warlord'
          ? 520
          : e.type === 'juggernaut'
            ? 460
            : e.type === 'ram'
              ? 420
              : e.type === 'catapult'
                ? 360
                : e.type === 'drummer'
                  ? 320
                  : e.type === 'lancer'
                    ? 260
                    : 0;
      const scCur = prio(cur) - cur.x * 0.25;
      const scBest = prio(best) - best.x * 0.25;
      return scCur > scBest ? cur : best;
    }, pool[0]);

    const originX = CASTLE_X - 38;
    const originY = CASTLE_TOP_Y - 6;
    const speed = 1180;
    const baseAimY = target.y - target.spec.height * 0.52;

    // Predictive ballistic solver: lead moving target & solve exact gravity arc
    let dx = Math.max(20, target.x - originX);
    let dy = baseAimY - originY;
    let angle = Math.atan2(dy, dx);

    const { vx: targetVx, vy: targetVy } = this.getEnemyVelocity(target);
    for (let iter = 0; iter < 3; iter++) {
      const t = Math.hypot(dx, dy) / speed;
      const leadX = targetVx !== 0 ? Math.max(CASTLE_X + 18, target.x + targetVx * t) : target.x;
      const leadY = targetVy !== 0 ? Math.max(CASTLE_TOP_Y + 10, baseAimY + targetVy * t) : baseAimY;
      dx = Math.max(20, leadX - originX);
      dy = leadY - originY;
      const a = (GRAVITY * dx * dx) / (2 * speed * speed);
      const disc = dx * dx - 4 * a * (a - dy);
      const u = disc >= 0 ? (-dx + Math.sqrt(disc)) / (2 * a) : -dx / (2 * a);
      angle = Math.atan(u);
    }

    this.ballistaAngle = Math.max(-1.1, Math.min(1.35, angle));

    this.ballistaTimer -= dt * this.getDefenderHaste();
    if (this.ballistaTimer <= 0) {
      this.ballistaTimer = getBallistaCooldown(lvl);
      const vet = this.getVeteranMultiplier();
      this.projectiles.push(
        new Projectile({
          x: originX + Math.cos(this.ballistaAngle) * 18,
          y: originY + Math.sin(this.ballistaAngle) * 18,
          vx: Math.cos(this.ballistaAngle) * speed,
          vy: Math.sin(this.ballistaAngle) * speed,
          damage: Math.round(getBallistaBaseDmg(lvl) * vet),
          owner: 'tower',
          kind: 'ballistaBolt',
          pierce: getBallistaPierce(lvl),
          radius: 9,
          source: 'ballista',
        })
      );
      sound.playWallHit(false);
    }
  }

  updateMortar(dt) {
    const lvl = this.upgrades.mortar;
    if (lvl <= 0 || this.phase !== 'playing') return;

    // Only target grounded enemies so Mortar never wastes bombs on airborne Sky Raiders or wall climbers
    const liveEnemies = this.enemies.filter((e) => this.isGroundedEnemy(e) && e.x < WORLD_W - 20);
    if (liveEnemies.length === 0) return;

    this.mortarTimer -= dt * this.getDefenderHaste();
    if (this.mortarTimer <= 0) {
      this.mortarTimer = getMortarCooldown(lvl);
      // Target the densest enemy cluster (prioritizing active AI Focus Fire doctrine when on ground)
      const focusPool = this.getFocusCandidates(liveEnemies);
      const candidates = focusPool.length > 0 ? focusPool : liveEnemies;
      let bestTarget = candidates[0];
      let bestNeighbors = -1;
      for (const e of candidates) {
        let count = 0;
        for (const other of liveEnemies) {
          if (Math.abs(other.x - e.x) <= 95) count++;
        }
        if (count > bestNeighbors) {
          bestNeighbors = count;
          bestTarget = e;
        }
      }

      const startX = CASTLE_X - 88;
      const startY = CASTLE_TOP_Y - 10;
      const leadX = bestTarget.state === 'march' ? this.getEnemyMoveSpeed(bestTarget) * 0.42 : 0;
      const tx = Math.max(CASTLE_X + 60, bestTarget.x - leadX);
      const t = 0.72;
      const vx = (tx - startX) / t;
      const vy = (GROUND_Y - startY - 0.5 * GRAVITY * t * t) / t;
      const vet = this.getVeteranMultiplier();

      this.projectiles.push(
        new Projectile({
          x: startX,
          y: startY,
          vx,
          vy,
          damage: Math.round(getMortarBaseDmg(lvl) * vet * this.getBrazierFireMult()),
          owner: 'tower',
          kind: 'fireBomb',
          radius: 10,
          source: 'mortar',
        })
      );
      sound.playExplosion(false);
    }
  }

  updateSunfire(dt) {
    for (let i = this.sunfireBeams.length - 1; i >= 0; i--) {
      this.sunfireBeams[i].life -= dt;
      if (this.sunfireBeams[i].life <= 0) this.sunfireBeams.splice(i, 1);
    }

    const lvl = this.upgrades.sunfire;
    if (lvl <= 0 || this.phase !== 'playing') return;

    this.sunfireTick -= dt * this.getDefenderHaste();
    if (this.sunfireTick <= 0) {
      this.sunfireTick = 0.25;
      const allLive = this.enemies.filter((e) => e.state !== 'dead' && e.x <= WORLD_W - 10);
      const focusSet = new Set(this.getFocusCandidates(allLive));
      const live = allLive.sort((a, b) => {
        if (focusSet.size > 0) {
          const af = focusSet.has(a) ? 1 : 0;
          const bf = focusSet.has(b) ? 1 : 0;
          if (af !== bf) return bf - af;
        }
        return b.hp - a.hp;
      });

      const beamCount = getSunfireBeamCount(lvl);
      const dps = getSunfireBaseDps(lvl) * this.getVeteranMultiplier() * this.getBrazierFireMult();

      for (let i = 0; i < Math.min(beamCount, live.length); i++) {
        const target = live[i];
        const tx = target.x;
        const ty = target.y - target.spec.height * 0.55;
        this.sunfireBeams.push({ x: tx, y: ty, life: 0.26 });
        target.burnTimer = Math.max(target.burnTimer, 2.0);
        target.burnDps = Math.max(target.burnDps, dps * 0.12);
        if (target.shieldHp > 0) target.shieldHp = Math.max(0, target.shieldHp - 25);
        const killed = this._applyEnemyDamage(target, Math.round(dps * 0.25), 'sunfire');
        this.spawnSparks(tx, ty, '#e9b23b', 3);
        if (killed) this.onEnemyKilled(target, false);
      }
    }
  }

  triggerCataclysm() {
    const vet = this.getVeteranMultiplier();
    const abilityScale = getAbilityPowerMult(this.upgrades.abilities) * this.getBrazierFireMult();
    const totalScale = vet * abilityScale;
    sound.playExplosion(true);
    this.triggerShake(14, 0.5);
    this.floatingTexts.push(new FloatingText(WORLD_W * 0.52, 180, 'RAIN OF RUIN!', '#c2352b', 1.5));

    for (let i = 0; i < 18; i++) {
      const dropX = CASTLE_X + 80 + (i / 17) * (WORLD_W - CASTLE_X - 130) + (Math.random() - 0.5) * 35;
      const isBoulder = i % 2 === 0;
      this.projectiles.push(
        new Projectile({
          x: dropX - 180 - Math.random() * 90,
          y: -40 - Math.random() * 260,
          vx: 260 + Math.random() * 80,
          vy: 420 + Math.random() * 160,
          damage: Math.round((isBoulder ? 420 : 240) * totalScale),
          owner: 'ability',
          kind: isBoulder ? 'fireBomb' : 'fireArrow',
          pierce: 0,
          radius: isBoulder ? 12 : 6,
          source: 'cataclysm',
        })
      );
    }
  }

  updateBelltower(dt) {
    if (this.bellSwing > 0) this.bellSwing = Math.max(0, this.bellSwing - dt * 2.2);
    for (let i = this.bellWaves.length - 1; i >= 0; i--) {
      const bw = this.bellWaves[i];
      bw.life -= dt;
      const p = 1 - Math.max(0, bw.life / bw.maxLife);
      bw.radius = 20 + (bw.maxRadius - 20) * (1 - Math.pow(1 - p, 2));
      if (bw.life <= 0) this.bellWaves.splice(i, 1);
    }

    const lvl = this.upgrades.belltower;
    if (lvl <= 0 || this.phase !== 'playing') return;

    const live = this.enemies.filter((e) => e.state !== 'dead' && e.x <= WORLD_W - 10);
    if (live.length === 0) return;

    this.bellTimer -= dt * this.getDefenderHaste();
    if (this.bellTimer <= 0) {
      this.bellTimer = getBelltowerCooldown(lvl);
      this.bellSwing = 1.0;
      const bellX = 132;
      const bellY = CASTLE_TOP_Y - 125;
      this.bellWaves.push({ x: bellX, y: bellY, radius: 24, maxRadius: 980, life: 0.75, maxLife: 0.75 });
      sound.playWaveHorn();

      const baseDmg = getBelltowerBaseDmg(lvl) * this.getVeteranMultiplier();
      const slowDur = getBelltowerSlowDuration(lvl);
      const rangedStagger = getBelltowerRangedStagger(lvl);

      for (const e of live) {
        // Strips War Drum & Warlord rally buffs and staggers ranged siege across the entire battlefield!
        e.ralliedTimer = 0;
        e.rallyImmuneTimer = Math.max(e.rallyImmuneTimer, slowDur);
        e.slowTimer = Math.max(e.slowTimer, slowDur);
        if (e.type === 'archer' || e.type === 'catapult') {
          e.attackTimer = Math.max(e.attackTimer, rangedStagger);
        }
        const typeMult = e.type === 'drummer' ? 2.5 : e.type === 'archer' || e.type === 'catapult' ? 2.0 : 1.0;
        const killed = this._applyEnemyDamage(e, Math.round(baseDmg * typeMult), 'belltower');
        if (killed) this.onEnemyKilled(e, false);
      }
      this.floatingTexts.push(new FloatingText(bellX + 80, bellY, 'DREAD TOLL!', '#274f7d', 1.05));
    }
  }

  getMoatWidth() {
    return getMoatWidth(this.upgrades.moat || 0);
  }

  getMoatRight() {
    return CASTLE_X + this.getMoatWidth();
  }

  getTarPoolWidth() {
    return Math.max(185, this.getMoatWidth());
  }

  updateMoat(dt) {
    const lvl = this.upgrades.moat;
    if (lvl <= 0 || this.phase !== 'playing') return;

    this.moatTick += dt;
    if (this.moatTick < 0.35) return;
    this.moatTick -= 0.35;

    const dps = getMoatBaseDps(lvl) * this.getVeteranMultiplier();
    const moatRight = this.getMoatRight();
    for (const e of this.enemies) {
      if (!this.isGroundedEnemy(e)) continue;
      if (e.x >= CASTLE_X && e.x <= moatRight) {
        const killed = this._applyEnemyDamage(e, Math.round(dps * 0.35), 'moat');
        if (killed) this.onEnemyKilled(e, false);
      }
    }
  }

  updateTarPools(dt) {
    const tarW = this.getTarPoolWidth();
    for (let i = this.tarPools.length - 1; i >= 0; i--) {
      const pool = this.tarPools[i];
      pool.x = CASTLE_X + 2;
      pool.width = Math.max(pool.width, tarW);
      pool.duration -= dt;
      pool.tickPhase += dt;
      if (pool.tickPhase >= 0.35) {
        pool.tickPhase -= 0.35;
        const poolRight = Math.max(pool.x + pool.width, this.getMoatRight());
        for (const e of this.enemies) {
          if (!this.isGroundedEnemy(e)) continue;
          if (e.x >= CASTLE_X && e.x <= poolRight) {
            e.burnTimer = Math.max(e.burnTimer, 1.0);
            e.burnDps = Math.max(e.burnDps, pool.dps * 0.25);
            e.slowTimer = Math.max(e.slowTimer, 0.8);
            const killed = this._applyEnemyDamage(e, pool.dps * 0.35, 'tar');
            if (killed) this.onEnemyKilled(e, false);
          }
        }
      }
      if (pool.duration <= 0) {
        this.tarPools.splice(i, 1);
      }
    }
  }

  updatePikemen(dt) {
    const hasMoat = this.upgrades.moat > 0;
    const moatRight = hasMoat ? this.getMoatRight() : 0;

    for (const p of this.pikemen) {
      if (!p.alive) continue;

      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
      if (p.swingAnim > 0) p.swingAnim = Math.max(0, p.swingAnim - dt * 3.5);
      if (p.attackTimer > 0) p.attackTimer -= dt;
      // Giant Royal Champions regenerate 4% Max HP/sec
      if (p.isChampion && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.04 * dt);
      }

      // Hold a forward line inside/just past the moat without shrinking frontline reach when the moat is narrow
      const maxAdvanceX = hasMoat
        ? Math.max(CASTLE_X + 165, moatRight - (p.isChampion ? 56 : 42))
        : CASTLE_X + 260;
      const detectLimitX = hasMoat ? Math.max(CASTLE_X + 240, moatRight + 24) : CASTLE_X + 340;
      const rallyX = hasMoat
        ? p.isChampion
          ? Math.max(CASTLE_X + 22, maxAdvanceX - (p.slotIndex - 8) * 18)
          : CASTLE_X + 22 + (p.slotIndex / 7) * Math.max(0, maxAdvanceX - (CASTLE_X + 22))
        : p.rallyX;

      // Find nearest grounded enemy in front of castle (or inside the moat)
      let target = null;
      let bestDist = Infinity;
      for (const e of this.enemies) {
        if (!this.isGroundedEnemy(e)) continue;
        if (e.x > detectLimitX) continue;
        const d = Math.abs(e.x - p.x);
        if (d < bestDist) {
          bestDist = d;
          target = e;
        }
      }

      const reach = p.isChampion ? 68 : 50;
      if (target && bestDist <= reach) {
        if (p.attackTimer <= 0) {
          p.attackTimer = p.attackRate / this.getDefenderHaste();
          p.swingAnim = 1;
          if (p.isChampion) {
            // Giant Royal Champion AoE halberd cleave hits EVERY enemy within 72px!
            this.spawnSparks(p.x + 28, p.y - 34, '#e9b23b', 9);
            this.triggerShake(4, 0.12);
            for (const e of this.enemies) {
              if (!this.isGroundedEnemy(e)) continue;
              if (e.x >= p.x - 12 && e.x <= p.x + 76) {
                e.slowTimer = Math.max(e.slowTimer, 1.3);
                const killed = this._applyEnemyDamage(e, p.damage, 'champion', {
                  knockbackX: 34,
                  knockbackY: e.canBeGrabbed ? -170 : 0,
                });
                if (killed) this.onEnemyKilled(e, false);
              }
            }
          } else {
            // Pike thrust slows & shoves back charging Lancers and melee foes!
            target.slowTimer = Math.max(target.slowTimer, 0.85);
            const killed = this._applyEnemyDamage(target, p.damage, 'pikeman', { knockbackX: 16 });
            this.spawnSparks(target.x - 10, target.y - 26, '#1e1b18', 4);
            if (killed) this.onEnemyKilled(target, false);
          }
        }
      } else {
        const destX = target ? Math.min(maxAdvanceX, target.x - 36) : rallyX;
        const diff = destX - p.x;
        if (Math.abs(diff) > 3) {
          p.x += Math.sign(diff) * Math.min(Math.abs(diff), p.speed * dt);
          p.animPhase += dt * 9;
        }
      }
    }
  }

  updateEnemies(dt) {
    // Clear grabbedEnemy if it died while held (prevents zombie resurrection on release)
    if (this.grabbedEnemy && this.grabbedEnemy.state === 'dead') {
      this.grabbedEnemy = null;
      this.grabSamples = [];
    }

    // Check if any Warlord is alive to grant rally speed aura
    const warlords = this.enemies.filter((e) => e.type === 'warlord' && e.state !== 'dead');
    // Track per-pikeman melee block capacity (4 per Pikeman, 10 per Champion) so overwhelmed lines leak gradually
    for (const p of this.pikemen) {
      p._engagedCount = 0;
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.swingAnim > 0) e.swingAnim = Math.max(0, e.swingAnim - dt * 3.0);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.ralliedTimer > 0) e.ralliedTimer = Math.max(0, e.ralliedTimer - dt);
      if (e.rallyImmuneTimer > 0) e.rallyImmuneTimer = Math.max(0, e.rallyImmuneTimer - dt);

      // Actual burn DoT while ignited
      if (e.burnTimer > 0 && e.state !== 'dead') {
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        if (e.burnDps > 0) {
          const killed = this._applyEnemyDamage(e, e.burnDps * dt, 'burn');
          if (killed) {
            this.onEnemyKilled(e, false);
          }
        }
        if (e.burnTimer <= 0) e.burnDps = 0;
      }

      if (e.state === 'dead') {
        e.deadTimer -= dt;
        e.vy += GRAVITY * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.rotation += e.vRot * dt;
        if (e.y >= GROUND_Y) {
          e.y = GROUND_Y;
          e.vx *= 0.72;
          e.vy *= -0.25;
          e.vRot *= 0.6;
        }
        if (e.deadTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.state === 'grabbed') {
        e.rotation = Math.sin(this.elapsed * 18) * 0.25;
        continue;
      }

      if (e.state === 'flung') {
        e.vy += GRAVITY * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.rotation += e.vRot * dt;
        if (e.y < e.peakAirY) e.peakAirY = e.y;

        if (e.x < CASTLE_X + 12) {
          e.x = CASTLE_X + 12;
          e.vx = Math.abs(e.vx) * 0.4;
        } else if (e.x > RIGHT_BARRIER_X) {
          e.x = RIGHT_BARRIER_X;
          e.vx = -Math.abs(e.vx) * 0.4;
        }

        if (e.y >= GROUND_Y) {
          e.y = GROUND_Y;
          const dropHeight = GROUND_Y - e.peakAirY;
          const impactSpeed = Math.abs(e.vy);
          e.vx = 0;
          e.vy = 0;
          e.rotation = 0;
          e.state = 'march';

          if (dropHeight > 95 || impactSpeed > 440) {
            const vet = this.getVeteranMultiplier();
            const flatFallDmg = Math.round((dropHeight * 0.55 + impactSpeed * 0.14) * vet);
            let fallDmg = flatFallDmg;
            if (e.wasGrabFlung) {
              const pctFallDmg = Math.round(e.maxHp * Math.min(0.38, 0.14 + dropHeight / 1500));
              fallDmg = Math.max(flatFallDmg, pctFallDmg);
            }
            e.wasGrabFlung = false;
            sound.playSplat();
            this.spawnSparks(e.x, GROUND_Y - 6, '#1e1b18', 10);
            this.triggerShake(5, 0.18);
            const killed = this._applyEnemyDamage(e, fallDmg, 'fling', { knockbackX: 0 });
            this.floatingTexts.push(new FloatingText(e.x, e.y - 45, `SLAM! -${formatCompact(fallDmg)}`, '#c2352b', 1.05));
            if (killed) {
              this.flings++;
              this.onEnemyKilled(e, false, 'FLUNG!');
            }
            // Splash damage to nearby foes
            for (const other of this.enemies) {
              if (other === e || other.state === 'dead') continue;
              if (Math.abs(other.x - e.x) < 48 && Math.abs(other.y - GROUND_Y) < 35) {
                const splashMult = !other.armorBroken && other.spec.splashResist ? 1 - other.spec.splashResist : 1.0;
                const splashKill = this._applyEnemyDamage(
                  other,
                  Math.max(1, Math.round(fallDmg * 0.35 * splashMult)),
                  'fling',
                  { knockbackX: 25 }
                );
                if (splashKill) this.onEnemyKilled(other, false);
              }
            }
          }
        }
        continue;
      }

      // Warlord rally aura (suppressed while Belltower rally immunity is active)
      if (e.rallyImmuneTimer <= 0) {
        for (const wl of warlords) {
          if (wl !== e && Math.abs(wl.x - e.x) < 170) {
            e.ralliedTimer = 0.5;
          }
        }
      }

      const slowMult = this.getEnemySlowMult(e);
      const moveSpeed = this.getEnemyMoveSpeed(e);

      // Sky Raider gliding in from upper sky, then dropping onto mid-field or battlements!
      if (e.state === 'glide') {
        e.animPhase += dt * 7;
        e.x -= moveSpeed * dt;
        // Gently swoop downward toward castle/drop zone
        const targetY = e.x <= e.dropX ? GROUND_Y : CASTLE_TOP_Y - 40 + Math.sin(this.elapsed * 3.5 + e.id) * 28;
        e.y += Math.sign(targetY - e.y) * Math.min(Math.abs(targetY - e.y), 95 * dt);

        if (e.x <= CASTLE_X + 14) {
          // Landed directly on the battlements!
          e.x = CASTLE_X + 10;
          e.y = CASTLE_TOP_Y + 8;
          e.state = 'climb'; // attacks from the top of the wall
        } else if (e.x <= e.dropX && e.y >= GROUND_Y - 10) {
          e.y = GROUND_Y;
          e.state = 'march';
        }
        continue;
      }

      // Climber scaling the wall
      if ((e.type === 'climber' || e.type === 'glider') && e.state === 'climb') {
        e.animPhase += dt * 10;
        if (e.y > CASTLE_TOP_Y + 8) {
          e.y -= (e.spec.climbSpeed || 42) * slowMult * dt;
        } else {
          e.y = CASTLE_TOP_Y + 8;
          e.attackTimer -= dt;
          if (e.attackTimer <= 0) {
            e.attackTimer = e.attackRate;
            e.swingAnim = 1;
            const dmg = Math.round(e.damage * (this.condition.dmgMult || 1.0));
            const aliveArchers = this.towerArchers
              .map((a, idx) => (a.alive ? idx : -1))
              .filter((idx) => idx >= 0);
            if (aliveArchers.length > 0) {
              const targetIdx = aliveArchers[Math.floor(Math.random() * aliveArchers.length)];
              this.damageTowerArcher(targetIdx, dmg, e.type);
            } else {
              this.damageCastle(dmg, false, e);
            }
          }
        }
        continue;
      }

      // Check engagement with friendly Pikeman (melee enemies only, respecting block capacity)
      let blockingPikeman = null;
      if (e.type !== 'archer' && e.type !== 'catapult' && e.type !== 'climber' && e.type !== 'drummer') {
        for (const p of this.pikemen) {
          if (!p.alive) continue;
          const cap = p.isChampion ? 10 : 4;
          if ((p._engagedCount || 0) >= cap) continue;
          if (e.x > p.x && e.x - p.x <= 34) {
            blockingPikeman = p;
            p._engagedCount = (p._engagedCount || 0) + 1;
            break;
          }
        }
      }

      if (blockingPikeman) {
        if (e.type === 'sapper') {
          const prevHp = blockingPikeman.hp;
          const blastTaken = Math.max(
            1,
            Math.round(blockingPikeman.maxHp * (blockingPikeman.isChampion ? 0.15 : 0.35))
          );
          blockingPikeman.hp -= blastTaken;
          blockingPikeman.hitFlash = 0.2;
          const died = blockingPikeman.hp <= 0;
          this.telemetry?.onDefenderDamaged?.(
            blockingPikeman.isChampion ? 'champion' : 'pikeman',
            Math.min(prevHp, blastTaken),
            'sapper',
            died
          );
          if (died) {
            blockingPikeman.alive = false;
            blockingPikeman.hp = 0;
            this.spawnSparks(blockingPikeman.x, blockingPikeman.y - 24, blockingPikeman.isChampion ? '#e9b23b' : '#28568a', 12);
            this.floatingTexts.push(
              new FloatingText(
                blockingPikeman.x,
                blockingPikeman.y - 54,
                blockingPikeman.isChampion ? 'CHAMPION DOWN!' : 'PIKEMAN DOWN!',
                '#c2352b',
                1.0
              )
            );
            this.callbacks.onHudUpdate(this);
          }
          this.detonateSapper(e, false);
          continue;
        }
        e.state = 'attack';
        e.attackTimer -= dt;
        if (e.attackTimer <= 0) {
          e.attackTimer = e.attackRate;
          e.swingAnim = 1;
          // Champion has 65% heavy plate mitigation + 12% Max HP per-hit cap (never 2-shot in deep Endless!)
          const dmgMult = blockingPikeman.isChampion ? 0.35 : 0.65;
          const rawTaken = Math.max(1, Math.round(e.damage * dmgMult));
          const hitCap = Math.max(1, Math.round(blockingPikeman.maxHp * (blockingPikeman.isChampion ? 0.12 : 0.28)));
          const taken = Math.min(rawTaken, hitCap);
          const prevHp = blockingPikeman.hp;
          blockingPikeman.hp -= taken;
          blockingPikeman.hitFlash = 0.16;
          const died = blockingPikeman.hp <= 0;
          this.telemetry?.onDefenderDamaged?.(
            blockingPikeman.isChampion ? 'champion' : 'pikeman',
            Math.min(prevHp, taken),
            e.type,
            died
          );
          if (died) {
            blockingPikeman.alive = false;
            blockingPikeman.hp = 0;
            this.spawnSparks(blockingPikeman.x, blockingPikeman.y - 24, blockingPikeman.isChampion ? '#e9b23b' : '#28568a', 12);
            this.floatingTexts.push(
              new FloatingText(
                blockingPikeman.x,
                blockingPikeman.y - 54,
                blockingPikeman.isChampion ? 'CHAMPION DOWN!' : 'PIKEMAN DOWN!',
                '#c2352b',
                1.0
              )
            );
            this.callbacks.onHudUpdate(this);
          }
        }
        continue;
      }

      // Check castle stop distance (keep catapults & ranged units inside the visible battlefield)
      const rawStopX = CASTLE_X + e.range + (e.spec.width ? e.spec.width * 0.45 : 8);
      const stopX = Math.min(WORLD_W - 65, rawStopX);
      if (e.x > stopX) {
        e.state = 'march';
        e.x -= moveSpeed * dt;
        e.animPhase += dt * (moveSpeed * 0.14);
      } else {
        if (e.type === 'climber') {
          e.state = 'climb';
          e.x = CASTLE_X + 8;
          continue;
        }
        if (e.type === 'sapper') {
          this.detonateSapper(e, true);
          continue;
        }

        e.state = 'attack';
        const rangedHaste =
          (e.type === 'archer' || e.type === 'catapult') && this.condition.rangedHaste ? this.condition.rangedHaste : 1.0;
        e.attackTimer -= dt * rangedHaste;
        if (e.attackTimer <= 0) {
          e.attackTimer = e.attackRate;
          e.swingAnim = 1;
          if (e.type === 'archer') {
            this.fireEnemyArrow(e);
          } else if (e.type === 'catapult') {
            this.fireEnemyBoulder(e);
          } else if (e.type === 'drummer') {
            this.pulseDrummerAura(e);
          } else {
            const dmg = Math.round(e.damage * (this.condition.dmgMult || 1.0));
            this.damageCastle(dmg, e.type === 'ram' || e.type === 'warlord', e);
          }
        }
      }
    }
  }

  fireEnemyArrow(e) {
    const startX = e.x - 14;
    const startY = e.y - 35;
    const targetX = CASTLE_X - 10;
    const targetY = CASTLE_TOP_Y + 40 + Math.random() * 140;
    const t = 0.85;
    const vx = (targetX - startX) / t;
    const vy = (targetY - startY - 0.5 * GRAVITY * t * t) / t;
    this.projectiles.push(
      new Projectile({
        x: startX,
        y: startY,
        vx,
        vy,
        damage: e.damage,
        owner: 'enemy',
        kind: 'arrow',
        attackerType: e.type,
      })
    );
  }

  fireEnemyBoulder(e) {
    const startX = e.x - 12;
    const startY = e.y - 52;
    const targetX = CASTLE_X - 12;
    const targetY = CASTLE_TOP_Y + 70;
    const t = 1.45;
    const vx = (targetX - startX) / t;
    const vy = (targetY - startY - 0.5 * GRAVITY * t * t) / t;
    sound.playWallHit(false);
    this.projectiles.push(
      new Projectile({
        x: startX,
        y: startY,
        vx,
        vy,
        damage: e.damage,
        owner: 'enemy',
        kind: 'enemyBoulder',
        radius: 11,
        attackerType: e.type,
      })
    );
  }

  pulseDrummerAura(drummer) {
    const r = drummer.spec.auraRadius || 210;
    const bellLvl = this.upgrades.belltower || 0;
    // Dread Belltower suppresses War Drum healing (40% at Rank 1 up to 95%) & strips rally haste at Rank 1+
    const healSuppress = getBelltowerHealCutPct(bellLvl) / 100;
    const healFrac = 0.12 * (1 - healSuppress);
    this.spawnSparks(drummer.x, drummer.y - 34, bellLvl > 0 ? '#274f7d' : '#7a2570', 10);

    for (const ally of this.enemies) {
      // Drummers cannot heal other Drummers (prevents endless mutual-healing stalls)
      if (ally === drummer || ally.state === 'dead' || ally.type === 'drummer') continue;
      if (Math.hypot(ally.x - drummer.x, ally.y - drummer.y) <= r) {
        if (bellLvl <= 0 && ally.rallyImmuneTimer <= 0) {
          ally.ralliedTimer = Math.max(ally.ralliedTimer, 2.4);
        }
        const heal = Math.round(ally.maxHp * healFrac);
        if (heal > 0 && ally.hp < ally.maxHp) {
          ally.hp = Math.min(ally.maxHp, ally.hp + heal);
        }
      }
    }
    const tag = bellLvl > 0 ? 'DRUM JAMMED!' : 'WAR DRUM!';
    this.floatingTexts.push(new FloatingText(drummer.x, drummer.y - 64, tag, bellLvl > 0 ? '#274f7d' : '#7a2570', 0.9));
  }

  detonateSapper(sapper, hitWall) {
    if (sapper.kegDetonated) return;
    sapper.kegDetonated = true;
    sound.playExplosion(true);
    this.triggerShake(11, 0.35);
    this.spawnSparks(sapper.x, sapper.y - 36, '#d96b1f', 22);
    this.spawnSparks(sapper.x, sapper.y - 36, '#1e1b18', 14);

    if (hitWall) {
      const dmg = Math.round(sapper.damage * (this.condition.dmgMult || 1.0));
      this.damageCastle(dmg, true, sapper);
      this.floatingTexts.push(new FloatingText(CASTLE_X + 10, GROUND_Y - 80, `BOOM! -${dmg}`, '#c2352b', 1.25));
    } else {
      // Friendly fire explosion rewards keg sniping but caps % Max HP against deep Endless scaling
      const radius = sapper.spec.blastRadius || 110;
      const baseDmg = sapper.spec.blastEnemyDamage || 85;
      const vet = this.getVeteranMultiplier();
      const playerCap = Math.round(
        320 * vet * Math.pow(1.18, (this.upgrades.bowPower || 0) + (this.upgrades.abilities || 0) * 0.5)
      );
      let chainKills = 0;
      this.floatingTexts.push(new FloatingText(sapper.x, sapper.y - 65, 'KEG BLAST!', '#d96b1f', 1.2));
      for (const other of this.enemies) {
        if (other === sapper || other.state === 'dead') continue;
        if (Math.hypot(other.x - sapper.x, other.y - sapper.y) <= radius) {
          const splashMult = !other.armorBroken && other.spec.splashResist ? 1 - other.spec.splashResist : 1.0;
          const pctFrac = other.spec.isHeavy ? 0.12 : 0.28;
          const scaledPctDmg = Math.min(Math.round(other.maxHp * pctFrac), playerCap);
          const blastDmg = Math.max(1, Math.round(Math.max(baseDmg * vet, scaledPctDmg) * splashMult));
          const killed = this._applyEnemyDamage(other, blastDmg, 'sapperChain', { knockbackX: 45, knockbackY: -240 });
          if (killed) {
            chainKills++;
            this.onEnemyKilled(other, false);
          }
        }
      }
      if (chainKills >= 2) {
        const bonusGold = chainKills * 10;
        this.gold += bonusGold;
        this.telemetry?.onGoldEarned?.('chainBlast', bonusGold);
        this.score += chainKills * 250;
        this.floatingTexts.push(
          new FloatingText(sapper.x, sapper.y - 92, `CHAIN BLAST x${chainKills}! +${bonusGold}g`, '#c98a1c', 1.25)
        );
      }
    }

    sapper.die(60, -240);
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const wasStuck = p.stuck;
      p.update(dt, this.condition.wind || 0);

      if (!wasStuck && p.alive) {
        if (p.owner === 'enemy') {
          // Check hit on castle wall (and Tower Archers stationed on the parapet!)
          if (p.x <= CASTLE_X && p.y >= CASTLE_TOP_Y - 20) {
            const slots = this.getTowerArcherSlots();
            if (p.kind === 'enemyBoulder') {
              for (let ai = 0; ai < this.towerArchers.length; ai++) {
                if (!this.towerArchers[ai].alive || !slots[ai]) continue;
                const d = Math.hypot(slots[ai].x - p.x, slots[ai].y - p.y);
                if (d <= 95) {
                  this.damageTowerArcher(ai, p.damage, p.attackerType || 'catapult');
                }
              }
              this.damageCastle(p.damage, true, null, p.attackerType || 'catapult');
            } else {
              let hitIdx = -1;
              let bestD = 70;
              for (let ai = 0; ai < this.towerArchers.length; ai++) {
                if (!this.towerArchers[ai].alive || !slots[ai]) continue;
                const d = Math.hypot(slots[ai].x - p.x, slots[ai].y - p.y);
                if (d < bestD) {
                  bestD = d;
                  hitIdx = ai;
                }
              }
              if (hitIdx >= 0) {
                this.damageTowerArcher(hitIdx, p.damage, p.attackerType || 'archer');
              } else {
                this.damageCastle(p.damage, false, null, p.attackerType || 'archer');
              }
            }
            this.spawnSparks(CASTLE_X, p.y, '#4a433a', p.kind === 'enemyBoulder' ? 14 : 5);
            p.alive = false;
          }
        } else {
          // Player or tower projectile hitting enemies
          this.checkFriendlyProjectileHit(p);
        }
      }

      if (p.explodedOnGround && (p.kind === 'boulder' || p.kind === 'fireBomb')) {
        this.explodePlayerBoulder(p.x, GROUND_Y, p.damage, p.kind === 'fireBomb', p.source);
      }

      if (!p.alive) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  _segDistSqToPoint(x1, y1, x2, y2, px, py) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    let t = lenSq > 0 ? ((px - x1) * dx + (py - y1) * dy) / lenSq : 0;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const cx = x1 + t * dx - px;
    const cy = y1 + t * dy - py;
    return cx * cx + cy * cy;
  }

  _segIntersectsBox(x1, y1, x2, y2, left, right, top, bottom) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    let tMin = 0;
    let tMax = 1;

    if (dx === 0) {
      if (x1 < left || x1 > right) return false;
    } else {
      let t1 = (left - x1) / dx;
      let t2 = (right - x1) / dx;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return false;
    }

    if (dy === 0) {
      if (y1 < top || y1 > bottom) return false;
    } else {
      let t1 = (top - y1) / dy;
      let t2 = (bottom - y1) / dy;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return false;
    }

    return true;
  }

  checkFriendlyProjectileHit(p) {
    const x1 = p.prevX ?? p.x;
    const y1 = p.prevY ?? p.y;
    const x2 = p.x;
    const y2 = p.y;

    const isArrow = p.kind === 'arrow' || p.kind === 'fireArrow';
    let targets = this.enemies;
    if (isArrow && p.targetEnemyId != null) {
      // Only let aimed/tower arrows fly past front blockers while still approaching their intended target;
      // once past the target (e.g. a miss), fall back to all enemies so arrows never ghost through the crowd behind.
      const targeted = this.enemies.find((en) => en.id === p.targetEnemyId && en.state !== 'dead');
      if (targeted) {
        const tb = targeted.getBodyBounds();
        const approaching = p.vx >= 0 ? x1 <= tb.right : x1 >= tb.left;
        if (approaching && tb.left <= WORLD_W - 4) {
          targets = [targeted];
        } else {
          p.targetEnemyId = null;
        }
      } else {
        p.targetEnemyId = null;
      }
    }

    for (const e of targets) {
      if (e.state === 'dead' || p.hitIds.has(e.id)) continue;

      const { left: bLeft, right: bRight, top: bTop, bottom: bBottom } = e.getBodyBounds();
      // Prevent spawn-camping invisible enemies before they enter the battlefield
      if (bLeft > WORLD_W - 4) continue;

      if (p.kind === 'boulder' || p.kind === 'fireBomb') {
        // Pass through airborne Sky Raiders / flung enemies so heavy ordnance always detonates on the ground horde
        if (e.state === 'glide' || e.state === 'flung' || e.state === 'grabbed') continue;
        if (this._segIntersectsBox(x1, y1, x2, y2, bLeft - p.radius, bRight + p.radius, bTop - p.radius, bBottom + p.radius)) {
          this.explodePlayerBoulder(p.x, p.y, p.damage, p.kind === 'fireBomb', p.source);
          p.alive = false;
          return;
        }
        continue;
      }

      // Check sapper powder keg chain-explosion (4× crit damage; instant detonation if lethal!)
      if (e.type === 'sapper' && !e.kegDetonated) {
        const kx = e.x - 3;
        const ky = e.y - 56;
        if (this._segDistSqToPoint(x1, y1, x2, y2, kx, ky) <= 16 * 16) {
          p.alive = false;
          if (p.owner === 'player' && p.hitIds.size === 0) {
            this.arrowsHit++;
            this.addCombo();
          }
          p.hitIds.add(e.id);
          const projSrc = p.source || (p.owner === 'player' ? 'bow' : p.owner === 'tower' ? 'towerArcher' : 'volley');
          const kegDmg = Math.max(Math.round(p.damage * 4.0), Math.round(e.maxHp * 0.45));
          if (kegDmg >= e.hp) {
            const sapperHp = e.hp;
            this.detonateSapper(e, false);
            this.telemetry?.onDamageDealt?.(projSrc, sapperHp, kegDmg, e, true, true);
            this.onEnemyKilled(e, true, 'KEG SHOT!');
          } else {
            this._applyEnemyDamage(e, kegDmg, projSrc, { isHeadshot: true, knockbackX: 18 });
            this.floatingTexts.push(new FloatingText(e.x, e.y - 68, `KEG CRACK! -${formatCompact(kegDmg)}`, '#d96b1f', 1.0));
          }
          return;
        }
      }

      // Check headshot first (segment-swept so high-velocity arrows never tunnel)
      let isHeadshot = false;
      let hit = false;

      const head = e.getHeadPos();
      if (head && this._segDistSqToPoint(x1, y1, x2, y2, head.x, head.y) <= head.r * head.r) {
        isHeadshot = true;
        hit = true;
      }
      if (!hit) {
        // Exact swept segment-vs-AABB intersection so fast or diagonal arrows never tunnel through enemies
        const pad = p.kind === 'ballistaBolt' ? p.radius * 0.5 : 2;
        if (this._segIntersectsBox(x1, y1, x2, y2, bLeft - pad, bRight + pad, bTop - pad, bBottom + pad)) {
          hit = true;
        } else {
          const wing = e.getGliderWingBounds();
          if (wing && this._segIntersectsBox(x1, y1, x2, y2, wing.left, wing.right, wing.top, wing.bottom)) {
            hit = true;
          }
        }
      }

      if (!hit) continue;

      // Shieldbearer frontal block (flat shots blocked; steep arcs, fire arrows & ballista bolts bypass/shatter!)
      if (e.hasFrontShield() && !isHeadshot && p.kind !== 'ballistaBolt' && p.vy < 240 && p.x < e.x) {
        const shieldDmg = Math.round(p.damage * (p.kind === 'fireArrow' ? 1.4 : 0.75));
        e.shieldHp = Math.max(0, e.shieldHp - shieldDmg);
        sound.playShieldBlock();
        this.spawnSparks(e.x - 18, p.y, '#8b633c', 6);
        this.floatingTexts.push(
          new FloatingText(e.x - 16, e.y - 48, e.shieldHp === 0 ? 'SHIELD BROKEN!' : 'BLOCKED', '#7a4b25', 0.85)
        );
        p.alive = false;
        return;
      }

      p.hitIds.add(e.id);
      if (p.owner === 'player') {
        if (p.hitIds.size === 1) this.arrowsHit++;
        this.addCombo();
      }

      const siegeMult =
        p.kind === 'ballistaBolt' && (e.spec.isHeavy || e.type === 'catapult')
          ? 2.2
          : p.kind === 'fireArrow' && e.spec.isHeavy
            ? 1.25
            : 1.0;

      // Ballista bolts shatter front shields and heavy armor!
      if (p.kind === 'ballistaBolt') {
        if (e.shieldHp > 0) e.shieldHp = 0;
        if (!e.armorBroken && (e.spec.arrowResist || e.spec.splashResist)) {
          e.armorBroken = true;
        }
      }

      // Armored units (and scaling Climbers) resist body arrow spam; headshots, Ballista, and armor-shattered foes bypass it!
      let armorMult = 1.0;
      if (!isHeadshot && !e.armorBroken && (p.kind === 'arrow' || p.kind === 'fireArrow')) {
        if (e.spec.arrowResist) {
          armorMult = 1 - e.spec.arrowResist;
        } else if (e.state === 'climb' && e.spec.climbArrowResist) {
          armorMult = 1 - e.spec.climbArrowResist;
        }
      }

      const headshotMult = isHeadshot ? this.getHeadshotMultiplier() : 1.0;
      const dmg = Math.max(1, Math.round(p.damage * headshotMult * siegeMult * armorMult));
      const projSource =
        p.source ||
        (p.kind === 'ballistaBolt'
          ? 'ballista'
          : p.owner === 'player'
            ? 'bow'
            : p.owner === 'tower'
              ? 'towerArcher'
              : 'volley');
      const killed = this._applyEnemyDamage(e, dmg, projSource, { isHeadshot, knockbackX: isHeadshot ? 14 : 6 });
      if (p.kind === 'fireArrow') {
        e.burnTimer = Math.max(e.burnTimer, 2.4);
        e.burnDps = Math.max(e.burnDps, dmg * 0.14);
      }

      // Shooting a Sky Raider out of the air drops them for fall damage!
      if (!killed && e.state === 'glide') {
        e.state = 'flung';
        e.vx = 40;
        e.vy = -60;
        e.vRot = 7;
        e.peakAirY = e.y;
      }

      // Explosive fire-arrow visual burst (arrows only damage the single target they strike)
      if (p.kind === 'fireArrow' && p.explosive) {
        this.spawnSparks(p.x, p.y, '#d96b1f', 10);
      }

      sound.playArrowHit(isHeadshot);
      this.spawnSparks(p.x, p.y, isHeadshot ? '#c2352b' : '#1e1b18', isHeadshot ? 11 : 5);

      if (isHeadshot) {
        this.headshots++;
        this.floatingTexts.push(new FloatingText(e.x, e.y - e.spec.height - 14, `HEADSHOT! -${formatCompact(dmg)}`, '#c2352b', 1.12));
      } else if (p.owner === 'player') {
        this.floatingTexts.push(new FloatingText(e.x, e.y - e.spec.height - 6, `-${formatCompact(dmg)}`, '#1e1b18', 0.88));
      }

      if (killed) {
        this.onEnemyKilled(e, isHeadshot);
      }

      if (p.kind === 'arrow' || p.kind === 'fireArrow' || p.pierce <= 0) {
        p.alive = false;
        return;
      }
      p.pierce--;
    }
  }

  explodePlayerBoulder(x, y, damage, isFireBomb = false, source = null) {
    const radius = isFireBomb
      ? getMortarRadius(this.upgrades.mortar)
      : Math.min(220, ABILITY_BASE.catapult.radius + this.upgrades.abilities * 12);
    const dmgSource = source || (isFireBomb ? 'mortar' : 'catapult');
    sound.playExplosion(!isFireBomb);
    this.triggerShake(isFireBomb ? 6 : 14, isFireBomb ? 0.2 : 0.38);
    this.spawnSparks(x, y - 10, isFireBomb ? '#d96b1f' : '#4f4840', isFireBomb ? 18 : 26);
    this.spawnSparks(x, y - 10, isFireBomb ? '#e9b23b' : '#1e1b18', 12);

    for (const e of this.enemies) {
      if (e.state === 'dead' || e.x > WORLD_W - 8) continue;
      const dist = Math.hypot(e.x - x, e.y - y);
      if (dist <= radius) {
        const falloff = 1 - (dist / radius) * 0.35;
        if (e.shieldHp > 0) e.shieldHp = 0; // Shatters shields!
        if (isFireBomb) {
          e.burnTimer = Math.max(e.burnTimer, 3.0);
          e.burnDps = Math.max(e.burnDps, damage * 0.14);
        } else {
          // Catapult boulders permanently shatter enemy armor & stun/slow for 3.5s!
          if (!e.armorBroken && (e.spec.arrowResist || e.spec.splashResist)) {
            e.armorBroken = true;
            this.floatingTexts.push(new FloatingText(e.x, e.y - e.spec.height - 16, 'ARMOR SHATTERED!', '#a93226', 0.95));
          }
          e.slowTimer = Math.max(e.slowTimer, 3.5);
        }
        const heavyBonus = !isFireBomb && e.spec.isHeavy ? 1.75 : 1.0;
        const splashMult = !e.armorBroken && e.spec.splashResist ? 1 - e.spec.splashResist : 1.0;
        const killed = this._applyEnemyDamage(
          e,
          Math.max(1, Math.round(damage * falloff * heavyBonus * splashMult)),
          dmgSource,
          {
            knockbackX: isFireBomb ? 28 : 80,
            knockbackY: isFireBomb ? -140 : -310,
          }
        );
        if (killed) this.onEnemyKilled(e, false);
      }
    }
  }

  addCombo() {
    this.combo++;
    this.comboTimer = 3.2;
  }

  getComboMultiplier() {
    if (this.combo >= 12) return 3.0;
    if (this.combo >= 7) return 2.0;
    if (this.combo >= 3) return 1.5;
    return 1.0;
  }

  onEnemyKilled(e, isHeadshot, customTag = null) {
    this.kills++;
    const mult = this.getComboMultiplier();
    const sharpComboBonus = mult > 1 ? 1 + getComboBountyBonus(this.upgrades.sharpshooter || 0) : 1.0;
    const condReward = this.condition.rewardMult || 1.0;
    const treasuryMult = getTreasuryGoldMult(this.upgrades.treasury || 0);
    const goldGain = Math.round(
      e.gold * (isHeadshot ? 1.15 : 1.0) * (1 + (mult - 1) * 0.2) * sharpComboBonus * condReward * treasuryMult
    );
    const scoreGain = Math.round(e.score * mult * condReward);

    this.gold += goldGain;
    this.score += scoreGain;
    this.telemetry?.onGoldEarned?.('kill', goldGain);
    this.telemetry?.onEnemyKilled?.(e, isHeadshot, customTag, goldGain);
    sound.playCoin();

    const label = customTag ? `${customTag} +${formatCompact(goldGain)}g` : `+${formatCompact(goldGain)}g`;
    this.floatingTexts.push(new FloatingText(e.x, e.y - 28, label, '#9c670b', 0.92));
  }

  damageCastle(amount, heavy = false, attacker = null, attackerType = null) {
    if (this.phase !== 'playing') return;
    const rangedDrMult = attacker === null ? 1 - getWallRangedDrPct(this.upgrades.wallFortify || 0) / 100 : 1.0;
    const reduced = Math.max(1, Math.round(amount * this.getAegisDamageMult() * rangedDrMult));
    this.castleHp = Math.max(0, this.castleHp - reduced);
    this.telemetry?.onCastleDamaged?.(reduced, attacker?.type || attackerType || 'unknown', this.condition?.id || 'calm');
    this.wallHitFlash = 1.0;
    this.wallDamageCooldown = getMasonsRepairDelay(this.upgrades.masons || 0);
    sound.playWallHit(heavy);
    this.triggerShake(heavy ? 10 : 4, heavy ? 0.3 : 0.14);

    // Iron Gate Spikes & Aegis Citadel Ward retaliate only against direct melee/wall attackers
    const vet = this.getVeteranMultiplier();
    const spikeHeavyMult = attacker?.spec?.isHeavy ? 1.5 : 1.0;
    const spikeDmg = Math.round(getGateSpikesBaseDmg(this.upgrades.gateSpikes || 0) * vet * spikeHeavyMult);
    const aegisDmg = Math.round(getAegisShockBaseDmg(this.upgrades.aegis || 0) * vet);
    const totalRetaliation = spikeDmg + aegisDmg;
    if (totalRetaliation > 0 && attacker && attacker.state !== 'dead') {
      this.spawnSparks(attacker.x, attacker.y - 30, aegisDmg > 0 ? '#e9b23b' : '#4a433a', 4);
      const prevHp = attacker.hp;
      const killed = attacker.takeDamage(totalRetaliation, { knockbackX: 16 });
      if (this.telemetry?.onDamageDealt) {
        const eff = Math.max(0, prevHp - attacker.hp);
        if (spikeDmg > 0) {
          this.telemetry.onDamageDealt('gateSpikes', (eff * spikeDmg) / totalRetaliation, spikeDmg, attacker, killed && aegisDmg === 0, false);
        }
        if (aegisDmg > 0) {
          this.telemetry.onDamageDealt('aegisShock', (eff * aegisDmg) / totalRetaliation, aegisDmg, attacker, killed && spikeDmg === 0, false);
        }
      }
      if (killed) this.onEnemyKilled(attacker, false);
    }

    if (this.castleHp <= 0) {
      this.phase = 'defeat';
      sound.playDefeat();
      this.clearSavedRun();
      this.saveRecord();
      this.callbacks.onGameEnd(this);
    }
  }

  // --- Player Input Handlers ---
  startBowDraw(worldPos = this.pointerWorld) {
    if (this.phase !== 'playing' || this.paused || this.grabbedEnemy) return false;
    this.targetingAbility = null;
    this.isDrawingBow = true;
    this.bowPower = BOW_BASE_POWER;
    this.overdrawTimer = 0;
    this.updateBowAim(worldPos);
    return true;
  }

  releaseBowDraw() {
    if (this.phase === 'playing' && !this.paused && this.isDrawingBow) {
      this.firePlayerBow();
    }
    this.isDrawingBow = false;
    this.bowPower = BOW_BASE_POWER;
  }

  cancelActiveInputs() {
    this.isDrawingBow = false;
    this.bowPower = BOW_BASE_POWER;
    this.overdrawTimer = 0;
    if (this.grabbedEnemy) {
      if (this.grabbedEnemy.state !== 'dead') {
        this.grabbedEnemy.state = 'flung';
        this.grabbedEnemy.vx = 0;
        this.grabbedEnemy.vy = 0;
      }
      this.grabbedEnemy = null;
      this.grabSamples = [];
    }
  }

  toggleGrabMode() {
    this.activeTool = this.activeTool === 'grab' ? 'bow' : 'grab';
    this.callbacks.onHudUpdate(this);
  }

  togglePause() {
    if (this.phase !== 'playing') return;
    this.paused = !this.paused;
    this.callbacks.onHudUpdate(this);
  }

  onPointerDown(worldPos, button = 0) {
    if (this.phase !== 'playing' || this.paused) return;
    this.pointerWorld = worldPos;

    // Cancel or fire targeted ability
    if (this.targetingAbility && button === 0) {
      this.executeTargetedAbility(this.targetingAbility, worldPos.x);
      this.targetingAbility = null;
      return;
    }

    // Right-click OR Grab tool => attempt to grab stick figure
    if (button === 2 || this.activeTool === 'grab') {
      const target = this.findGrabbableAt(worldPos.x, worldPos.y);
      if (target) {
        this.grabbedEnemy = target;
        target.state = 'grabbed';
        target.vx = 0;
        target.vy = 0;
        this.grabSamples = [{ x: worldPos.x, y: worldPos.y, t: this.nowMs() }];
        sound.playGrab();
        return;
      }
      if (this.activeTool === 'grab') return;
    }

    // Otherwise draw the Longbow
    if (button === 0) {
      this.startBowDraw(worldPos);
    }
  }

  onPointerMove(worldPos) {
    this.pointerWorld = worldPos;
    if (this.phase !== 'playing' || this.paused) return;
    this.updateBowAim(worldPos);

    if (this.grabbedEnemy) {
      if (this.grabbedEnemy.state === 'dead') {
        this.grabbedEnemy = null;
        this.grabSamples = [];
        return;
      }
      const e = this.grabbedEnemy;
      e.x = Math.max(CASTLE_X + 18, Math.min(RIGHT_BARRIER_X, worldPos.x));
      e.y = Math.max(40, Math.min(GROUND_Y, worldPos.y + 20));
      const now = this.nowMs();
      this.grabSamples.push({ x: e.x, y: e.y, t: now });
      if (this.grabSamples.length > 6) this.grabSamples.shift();
    } else if (this.activeTool === 'grab') {
      this.hoveredEnemy = this.findGrabbableAt(worldPos.x, worldPos.y);
    } else {
      this.hoveredEnemy = null;
    }
  }

  onPointerUp(button = null) {
    if (this.phase !== 'playing' || this.paused) return;

    if (this.grabbedEnemy && (button === null || button === 2 || this.activeTool === 'grab')) {
      const e = this.grabbedEnemy;
      this.grabbedEnemy = null;
      const samples = this.grabSamples;
      this.grabSamples = [];
      if (e.state === 'dead') return;
      const now = this.nowMs();
      const recent = samples.filter((s) => now - s.t <= 160);
      const first = recent[0];
      const last = recent[recent.length - 1];
      let vx = 0;
      let vy = -120;
      if (first && last && last.t > first.t) {
        const dt = (last.t - first.t) / 1000;
        vx = Math.max(-950, Math.min(950, ((last.x - first.x) / dt) * 0.72));
        vy = Math.max(-1100, Math.min(400, ((last.y - first.y) / dt) * 0.78));
      }
      e.state = 'flung';
      e.wasGrabFlung = true;
      e.vx = vx;
      e.vy = vy;
      e.vRot = (vx >= 0 ? 1 : -1) * 8;
      e.peakAirY = e.y;
      return;
    }

    if (this.isDrawingBow && (button === null || button === 0)) {
      this.releaseBowDraw();
    }
  }

  updateBowAim(worldPos) {
    const origin = this.getBowOrigin();
    const rawDx = Math.max(8, worldPos.x - origin.x);
    const dy = worldPos.y - origin.y;
    const v = this.getBowSpeed();
    const wind = this.condition?.wind || 0;

    // Solve exact parabolic launch angle so the arrow passes through the cursor
    // (with 2-pass wind compensation so Gale Headwind / Tailwind also auto-aim cleanly)
    let dx = rawDx;
    let angle = Math.atan2(dy, dx);

    for (let iter = 0; iter < 3; iter++) {
      const a = (GRAVITY * dx * dx) / (2 * v * v);
      if (a < 1e-4) {
        angle = Math.atan2(dy, dx);
        break;
      }
      const disc = dx * dx - 4 * a * (a - dy);
      const u = disc >= 0 ? (-dx + Math.sqrt(disc)) / (2 * a) : -dx / (2 * a);
      angle = Math.atan(u);
      if (wind === 0) break;
      const cosA = Math.max(0.15, Math.cos(angle));
      const t = rawDx / (v * cosA);
      dx = Math.max(8, rawDx - 0.5 * wind * t * t);
    }

    // Allow aiming nearly straight down (1.46 rad ≈ 84°) to hit enemies hugging the gate or climbing
    this.bowAimAngle = Math.max(-1.25, Math.min(1.46, angle));
  }

  firePlayerBow() {
    const origin = this.getBowOrigin();
    const { vx, vy } = this.getBowLaunchVelocity();
    const isOverdraw = this.isOverdrawSweetSpot();
    const isFire = isOverdraw || (this.bowPower >= 0.85 && hasBowFireArrows(this.upgrades.bowPower));
    const powerMult = (0.65 + this.bowPower * 0.65) * (isOverdraw ? 1.45 : 1.0);
    const baseDmg = 30 * getBowDamageMult(this.upgrades.bowPower) * this.getVeteranMultiplier() * (isFire ? this.getBrazierFireMult() : 1.0);
    const dmg = Math.round(baseDmg * powerMult);
    const pierce = 0;
    const shots = getBowShotCount(this.upgrades.bowPower);
    const isExplosive = isOverdraw || this.upgrades.bowPower >= 7;

    if (isOverdraw) {
      this.floatingTexts.push(new FloatingText(origin.x + 28, origin.y - 24, 'OVERDRAW!', '#d96b1f', 0.95));
    }

    const intendedTarget = this.findTargetEnemyAt(this.pointerWorld.x, this.pointerWorld.y);

    for (let s = 0; s < shots; s++) {
      const spread = shots === 1 ? 0 : (s - (shots - 1) * 0.5) * 0.048;
      const cos = Math.cos(spread);
      const sin = Math.sin(spread);
      const proj = new Projectile({
        x: origin.x + Math.cos(this.bowAimAngle) * 14,
        y: origin.y + Math.sin(this.bowAimAngle) * 14,
        vx: vx * cos - vy * sin,
        vy: vx * sin + vy * cos,
        damage: dmg,
        owner: 'player',
        kind: isFire ? 'fireArrow' : 'arrow',
        pierce,
        source: 'bow',
      });
      proj.explosive = isExplosive;
      // Only assign targetEnemyId to the center arrow so multi-shot spread arrows can hit surrounding enemies
      proj.targetEnemyId = intendedTarget && Math.abs(spread) < 0.01 ? intendedTarget.id : null;
      this.projectiles.push(proj);
      this.arrowsFired++;
    }
    sound.playBowRelease(isOverdraw ? 1.0 : this.bowPower);
  }

  findTargetEnemyAt(wx, wy) {
    const pad = 10;
    const priority = (e) =>
      e.type === 'catapult'
        ? 4
        : e.type === 'drummer' || e.type === 'archer'
          ? 3
          : e.type === 'glider' || e.type === 'climber' || e.type === 'sapper'
            ? 2
            : 1;
    let best = null;
    let bestPrio = -1;
    let bestDist = Infinity;
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.x > WORLD_W - 8) continue;
      const b = e.getBodyBounds();
      if (wx >= b.left - pad && wx <= b.right + pad && wy >= b.top - pad && wy <= b.bottom + pad) {
        const pr = priority(e);
        const d = Math.hypot(wx - e.x, wy - (e.y - e.spec.height * 0.5));
        if (pr > bestPrio || (pr === bestPrio && d < bestDist)) {
          bestPrio = pr;
          bestDist = d;
          best = e;
        }
      }
    }
    return best;
  }

  findGrabbableAt(wx, wy) {
    let best = null;
    let bestDist = 48;
    for (const e of this.enemies) {
      if (!e.canBeGrabbed) continue;
      const cx = e.x;
      const cy = e.y - e.spec.height * 0.5;
      const d = Math.hypot(wx - cx, wy - cy);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  activateAbility(key, instantAtCursor = false) {
    if (this.phase !== 'playing' || this.paused) return;
    if (!this.isAbilityUnlocked(key)) return;
    if (this.cooldowns[key] > 0) return;

    if (key === 'gateslam') {
      const cfg = ABILITY_BASE.gateslam;
      const dmgScale = getAbilityPowerMult(this.upgrades.abilities) * this.getVeteranMultiplier();
      const range = cfg.range + Math.min(80, this.upgrades.abilities * 14);
      const baseDmg = Math.round(cfg.damage * dmgScale);

      this.cooldowns.gateslam = this.getAbilityCooldownMax('gateslam');
      sound.playExplosion(true);
      this.triggerShake(13, 0.35);
      this.shockwaves.push({
        x: CASTLE_X,
        y: GROUND_Y - 56,
        radius: 18,
        maxRadius: range,
        life: 0.42,
        maxLife: 0.42,
      });
      this.spawnSparks(CASTLE_X + 18, GROUND_Y - 46, '#d96b1f', 18);
      this.spawnSparks(CASTLE_X + 18, GROUND_Y - 46, '#221d18', 14);
      this.floatingTexts.push(new FloatingText(CASTLE_X + 90, GROUND_Y - 105, 'GATE SLAM!', '#a93226', 1.25));

      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        const dx = e.x - CASTLE_X;
        if (dx > range) continue;

        const falloff = Math.max(0.55, 1 - (Math.max(0, dx) / range) * 0.45);
        if (e.shieldHp > 0) e.shieldHp = 0; // Shatters shields at the gate!
        const dmg = Math.round(baseDmg * falloff);

        // Knock climbers/raiders off the wall and hurl light/medium troops sky-high!
        if (e.state === 'climb' || e.canBeGrabbed) {
          e.state = 'flung';
          e.vx = 260 + Math.random() * 160;
          e.vy = -(340 + Math.random() * 140);
          e.vRot = 8;
          e.peakAirY = e.y;
          e.x = Math.max(CASTLE_X + 24, e.x + 28);
          const killed = this._applyEnemyDamage(e, dmg, 'gateslam');
          if (killed) this.onEnemyKilled(e, false);
        } else {
          // Heavy pushback even on Rams, Juggernauts, Lancers & Warlords!
          const push = e.type === 'ram' || e.type === 'warlord' ? 95 : 155;
          e.x = Math.min(WORLD_W - 40, e.x + push * falloff);
          e.slowTimer = Math.max(e.slowTimer, 2.0);
          const killed = this._applyEnemyDamage(e, dmg, 'gateslam');
          if (killed) this.onEnemyKilled(e, false);
        }
      }
      return;
    }

    if (key === 'tar') {
      const cfg = ABILITY_BASE.tar;
      const dmgScale = getAbilityPowerMult(this.upgrades.abilities) * this.getVeteranMultiplier() * this.getBrazierFireMult();
      const brazierDuration = getBrazierTarDurationBonus(this.upgrades.brazier || 0);
      const dur = cfg.duration + this.upgrades.abilities * 1.0 + brazierDuration;
      const dps = cfg.dps * dmgScale;
      const tarW = this.getTarPoolWidth();
      if (this.tarPools.length >= 2) {
        // Refresh oldest pool instead of stacking unbounded overlapping tar pools
        const oldest = this.tarPools[0];
        oldest.x = CASTLE_X + 2;
        oldest.width = tarW;
        oldest.duration = dur;
        oldest.dps = Math.max(oldest.dps, dps);
      } else {
        this.tarPools.push(new TarPool(CASTLE_X + 2, tarW, dur, dps));
      }
      this.cooldowns.tar = this.getAbilityCooldownMax('tar');
      sound.playExplosion(false);
      this.floatingTexts.push(new FloatingText(CASTLE_X + tarW * 0.5, GROUND_Y - 50, 'BOILING TAR!', '#d96b1f', 1.1));
      return;
    }

    if (instantAtCursor && this.pointerWorld.x > CASTLE_X + 20) {
      this.executeTargetedAbility(key, this.pointerWorld.x);
      this.targetingAbility = null;
    } else {
      this.targetingAbility = this.targetingAbility === key ? null : key;
    }
  }

  executeTargetedAbility(key, targetX) {
    const tx = Math.max(CASTLE_X + 45, Math.min(WORLD_W - 25, targetX));
    const dmgScale = getAbilityPowerMult(this.upgrades.abilities) * this.getVeteranMultiplier();

    if (key === 'volley') {
      const cfg = ABILITY_BASE.volley;
      const count = cfg.arrows + this.upgrades.abilities * 2;
      const fireScale = dmgScale * this.getBrazierFireMult();
      for (let i = 0; i < count; i++) {
        const dropX = tx + (Math.random() - 0.5) * 195;
        this.projectiles.push(
          new Projectile({
            x: dropX - 160 - Math.random() * 80,
            y: -25 - Math.random() * 140,
            vx: 240 + Math.random() * 60,
            vy: 360 + Math.random() * 120,
            damage: Math.round(cfg.damage * fireScale),
            owner: 'ability',
            kind: 'fireArrow',
            source: 'volley',
          })
        );
      }
      this.cooldowns.volley = this.getAbilityCooldownMax('volley');
      sound.playBowRelease(1.0);
      this.floatingTexts.push(new FloatingText(tx, GROUND_Y - 120, 'FIRE VOLLEY!', '#d96b1f', 1.15));
    } else if (key === 'catapult') {
      const cfg = ABILITY_BASE.catapult;
      const startX = CASTLE_X - 40;
      const startY = CASTLE_TOP_Y - 30;
      // Scale up to a 4-boulder barrage as Siege Craft ranks up!
      const boulders = getCatapultBoulderCount(this.upgrades.abilities);
      for (let i = 0; i < boulders; i++) {
        const offset = boulders === 1 ? 0 : (i - (boulders - 1) * 0.5) * 62;
        const bx = Math.max(CASTLE_X + 45, Math.min(WORLD_W - 25, tx + offset));
        const t = 0.92 + i * 0.1;
        const vx = (bx - startX) / t;
        const vy = (GROUND_Y - startY - 0.5 * GRAVITY * t * t) / t;
        this.projectiles.push(
          new Projectile({
            x: startX,
            y: startY,
            vx,
            vy,
            damage: Math.round(cfg.damage * dmgScale),
            owner: 'player',
            kind: 'boulder',
            radius: 15,
            source: 'catapult',
          })
        );
      }
      this.cooldowns.catapult = this.getAbilityCooldownMax('catapult');
      sound.playWallHit(true);
      const callout = boulders > 1 ? `SIEGE BARRAGE ×${boulders}!` : 'LOOSE!';
      this.floatingTexts.push(new FloatingText(CASTLE_X + 30, CASTLE_TOP_Y - 50, callout, '#1e1b18', 1.15));
    }
  }

  updateParticlesAndText(dt) {
    if (this.headless) {
      if (this.floatingTexts.length > 0) this.floatingTexts.length = 0;
      if (this.shockwaves.length > 0) this.shockwaves.length = 0;
      if (this.particles.length > 0) this.particles.length = 0;
      return;
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const progress = 1 - Math.max(0, sw.life / sw.maxLife);
      sw.radius = 18 + (sw.maxRadius - 18) * (1 - Math.pow(1 - progress, 3));
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].update(dt);
      if (this.particles[i].life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].update(dt);
      if (this.floatingTexts[i].life <= 0) this.floatingTexts.splice(i, 1);
    }
    if (this.floatingTexts.length > 45) {
      this.floatingTexts.splice(0, this.floatingTexts.length - 45);
    }
  }

  spawnSparks(x, y, color, count) {
    if (this.headless) return;
    const budget = Math.max(0, 180 - this.particles.length);
    const n = Math.min(count, budget);
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 210;
      this.particles.push(
        new Particle({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 90,
          size: 2 + Math.random() * 3,
          color,
          life: 0.35 + Math.random() * 0.35,
        })
      );
    }
  }

  triggerShake(intensity, duration) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  saveRun() {
    if (this.headless || this.phase !== 'playing') return;
    saveRunData({
      difficulty: this.difficulty,
      tier: this.tier,
      elapsed: this.elapsed,
      castleHp: Math.ceil(this.castleHp),
      gold: this.gold,
      unlimitedGold: this.unlimitedGold,
      focusTarget: this.focusTarget,
      gameSpeed: this.gameSpeed,
      score: this.score,
      kills: this.kills,
      headshots: this.headshots,
      flings: this.flings,
      arrowsFired: this.arrowsFired,
      arrowsHit: this.arrowsHit,
      upgrades: this.upgrades,
      consumableUses: this.consumableUses,
      recentUpgrades: this.recentUpgrades,
      pikemenAlive: this.pikemen.map((p) => p.alive),
      pikemenIsChamp: this.pikemen.map((p) => Boolean(p.isChampion)),
      archerAlive: this.towerArchers.map((a) => a.alive),
      savedAt: Date.now(),
    });
  }

  loadSavedRun() {
    return loadSavedRunData();
  }

  clearSavedRun() {
    if (this.headless) return;
    clearSavedRunData();
  }

  resumeSavedRun() {
    const data = this.loadSavedRun();
    if (!data) return false;
    this.reset(data.difficulty || 'standard', true);
    this.gold = data.gold ?? this.gold;
    this.unlimitedGold = Boolean(data.unlimitedGold);
    this.focusTarget = data.focusTarget || (data.focusCatapults ? 'catapult' : 'auto');
    this.gameSpeed = GAME_SPEED_STEPS.includes(data.gameSpeed) ? data.gameSpeed : 1;
    this.score = data.score ?? 0;
    this.kills = data.kills ?? 0;
    this.headshots = data.headshots ?? 0;
    this.flings = data.flings ?? 0;
    this.arrowsFired = data.arrowsFired ?? 0;
    this.arrowsHit = data.arrowsHit ?? 0;
    this.upgrades = { ...this.upgrades, ...data.upgrades };
    this.consumableUses = data.consumableUses && typeof data.consumableUses === 'object' ? { ...data.consumableUses } : {};
    this.castleMaxHp = this.computeCastleMaxHp();
    this.castleHp = Math.min(this.castleMaxHp, Math.max(1, data.castleHp || this.castleMaxHp));
    this.pikemen = [];
    this.towerArchers = [];
    if (Array.isArray(data.pikemenAlive)) {
      let regIdx = 0;
      let champIdx = 0;
      const maxChamps = this.getMaxChampions();
      for (let i = 0; i < data.pikemenAlive.length; i++) {
        const flag = Boolean(data.pikemenAlive[i]);
        const isChamp = Array.isArray(data.pikemenIsChamp) ? Boolean(data.pikemenIsChamp[i]) : i >= 8;
        if (isChamp && champIdx < maxChamps) {
          const p = new Pikeman(8 + champIdx++, true);
          if (!flag) { p.alive = false; p.hp = 0; }
          this.pikemen.push(p);
        } else if (!isChamp && regIdx < 8) {
          const p = new Pikeman(regIdx++, false);
          if (!flag) { p.alive = false; p.hp = 0; }
          this.pikemen.push(p);
        }
      }
    } else {
      const reg = Math.min(8, this.upgrades.barracks || 0);
      for (let i = 0; i < reg; i++) this.pikemen.push(new Pikeman(i, false));
      const ch = this.getMaxChampions();
      for (let i = 0; i < ch; i++) this.pikemen.push(new Pikeman(8 + i, true));
    }
    this.syncPikemen();

    if (Array.isArray(data.archerAlive)) {
      for (const flag of data.archerAlive.slice(0, 12)) {
        this.towerArchers.push({ alive: Boolean(flag), hp: flag ? 100 : 0, maxHp: 100, hitFlash: 0, fireTimer: 0.3 + Math.random() * 1.1 });
      }
    } else {
      const archCount = Math.min(12, this.upgrades.towerArchers || 0);
      for (let i = 0; i < archCount; i++) {
        this.towerArchers.push({ alive: true, hp: 100, maxHp: 100, hitFlash: 0, fireTimer: 0.3 + Math.random() * 1.1 });
      }
    }
    this.syncTowerArchers();

    if (Array.isArray(data.recentUpgrades)) {
      const seen = new Set();
      this.recentUpgrades = [];
      for (const id of data.recentUpgrades) {
        if (UPGRADE_BY_ID.has(id) && !seen.has(id)) {
          seen.add(id);
          this.recentUpgrades.push(id);
        }
      }
    } else {
      this.recentUpgrades = UPGRADE_DEFS.filter((def) => (this.upgrades[def.id] || 0) > 0).map((def) => def.id);
      if (this.towerArchers.length > 0 && !this.recentUpgrades.includes('towerArchers')) {
        this.recentUpgrades.push('towerArchers');
      }
      if (this.pikemen.length > 0 && !this.recentUpgrades.includes('barracks')) {
        this.recentUpgrades.push('barracks');
      }
    }

    const safeTier = Math.max(1, Math.floor(Number(data.tier ?? data.wave) || 1));
    this.tier = safeTier;
    this.elapsed = typeof data.elapsed === 'number' && Number.isFinite(data.elapsed)
      ? Math.max((safeTier - 1) * TIER_DURATION, data.elapsed)
      : (safeTier - 1) * TIER_DURATION;
    this.condition = SIEGE_CONDITIONS[getConditionForTier(safeTier)] || SIEGE_CONDITIONS.calm;
    this.phase = 'playing';
    this.paused = false;
    this.spawnTimer = 0.8;
    sound.playWaveHorn();
    this.callbacks.onWaveBanner(`TIER ${safeTier}`, 'Run resumed — hold the line!');
    this.callbacks.onHudUpdate(this);
    return true;
  }

  saveRecord() {
    if (this.headless || this.unlimitedGold) return;
    saveRecordData({ score: this.score, tier: this.tier, elapsed: this.elapsed });
  }

  loadRecord() {
    return loadRecordData();
  }
}
