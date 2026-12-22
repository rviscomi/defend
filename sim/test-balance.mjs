// Automated balance & simulation regression test suite (zero external dependencies; Node 22 node:test).
// Run with: node --test sim/test-balance.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { CASTLE_TOP_Y, CASTLE_X, GROUND_Y, WORLD_W } from '../src/constants.js';
import { Enemy, Projectile } from '../src/entities.js';
import { Game } from '../src/game.js';
import { sound } from '../src/audio.js';
import { BRAZIER_MAX_RANK, TREASURY_MAX_RANK, UPGRADE_BY_ID } from '../src/upgrades.js';
import { runMathAudit } from './analyze-math.mjs';
import { runBatchParallel, runSingleSimulation } from './runner.mjs';
import { aggregateRuns } from './stats.mjs';

const SEEDS = [2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016];
const MAX_TIER = 60;

test('Determinism: identical seeds replay bit-identically', () => {
  const a = runSingleSimulation({ seed: 42, skill: 'skilled', strategy: 'adaptive_balanced', maxTier: 45 });
  const b = runSingleSimulation({ seed: 42, skill: 'skilled', strategy: 'adaptive_balanced', maxTier: 45 });
  assert.equal(a.continuousTier, b.continuousTier);
  assert.equal(a.score, b.score);
  assert.equal(a.kills, b.kills);
  assert.equal(a.headshots, b.headshots);
  assert.equal(a.endGold, b.endGold);
  assert.deepEqual(a.finalUpgrades, b.finalUpgrades);
});

test('Headless fidelity: headless mode matches full mode statistically', async () => {
  const seeds = [301, 302, 303, 304, 305, 306, 307, 308];
  const [hRuns, fRuns] = await Promise.all([
    runBatchParallel(seeds.map((seed) => ({ seed, skill: 'casual', strategy: 'garrison_wall', maxTier: 45, headless: true }))),
    runBatchParallel(seeds.map((seed) => ({ seed, skill: 'casual', strategy: 'garrison_wall', maxTier: 45, headless: false }))),
  ]);
  const hAgg = aggregateRuns(hRuns);
  const fAgg = aggregateRuns(fRuns);
  assert.ok(
    Math.abs(hAgg.tier.mean - fAgg.tier.mean) <= 2.5,
    `Headless mean (${hAgg.tier.mean}) diverged from full mode (${fAgg.tier.mean})`
  );
});

test('Economy mechanics: maxLevel caps and consumable per-use escalation', () => {
  sound.muted = true;
  const g = new Game({ onHudUpdate() {}, onWaveBanner() {}, onGameEnd() {} }, { headless: true });
  g.reset('standard', false);
  g.tier = 25;
  g.gold = 1e9;

  for (let i = 0; i < TREASURY_MAX_RANK; i++) {
    assert.equal(g.buyUpgrade('treasury'), true);
  }
  assert.equal(g.upgrades.treasury, TREASURY_MAX_RANK);
  assert.equal(g.getUpgradeCost('treasury'), Infinity);
  assert.equal(g.buyUpgrade('treasury'), false);

  for (let i = 0; i < BRAZIER_MAX_RANK; i++) {
    assert.equal(g.buyUpgrade('brazier'), true);
  }
  assert.equal(g.upgrades.brazier, BRAZIER_MAX_RANK);
  assert.equal(g.getUpgradeCost('brazier'), Infinity);
  assert.equal(g.buyUpgrade('brazier'), false);

  const c0 = g.getUpgradeCost('cataclysm');
  assert.equal(g.buyUpgrade('cataclysm'), true);
  const c1 = g.getUpgradeCost('cataclysm');
  assert.ok(c1 > c0 * 1.3, `Expected cataclysm price escalation, got ${c0} -> ${c1}`);
  assert.equal(g.consumableUses.cataclysm, 1);
});

test('AI Focus targeting: overkill spillover, emergency breakthrough, and Mortar climber exclusion', () => {
  sound.muted = true;
  const makeGame = () => {
    const g = new Game({ onHudUpdate() {}, onWaveBanner() {}, onGameEnd() {} }, { headless: true });
    g.reset('standard', false);
    g.enemies = [];
    g.projectiles = [];
    g.upgrades.towerArchers = 6;
    g.towerArchers = Array.from({ length: 6 }, () => ({ alive: true, hp: 100, maxHp: 100, hitFlash: 0, fireTimer: 0 }));
    g.syncTowerArchers();
    return g;
  };
  const makeEnemy = (type, x, y = GROUND_Y, state = null) => {
    const e = new Enemy(type, 1, false);
    e.x = x;
    e.y = y;
    if (state) e.state = state;
    return e;
  };
  const fireVolley = (g) => {
    for (const a of g.towerArchers) a.fireTimer = 0;
    g.projectiles = [];
    g.updateTowerArchers(1 / 60);
    const counts = {};
    for (const p of g.projectiles) {
      const target = g.enemies.find((e) => e.id === p.targetEnemyId);
      counts[target.type] = (counts[target.type] || 0) + 1;
    }
    return counts;
  };

  // 1. Overkill spillover: under Air focus, once a 5 HP glider is doomed by 1 arrow, remaining archers spill onto other enemies
  const g1 = makeGame();
  const glider = makeEnemy('glider', CASTLE_X + 220, CASTLE_TOP_Y - 40, 'glide');
  glider.hp = 5;
  const footman = makeEnemy('footman', CASTLE_X + 300);
  footman.hp = 500;
  g1.enemies.push(glider, footman);
  g1.focusTarget = 'air';
  const v1 = fireVolley(g1);
  assert.equal(v1.glider, 1, `Expected 1 arrow on doomed 5 HP glider, got ${JSON.stringify(v1)}`);
  assert.equal(v1.footman, 5, `Expected 5 spillover arrows on footman, got ${JSON.stringify(v1)}`);

  // 2. Emergency breakthrough: under Heavy focus, a gate sapper and battlement climber still take priority over a distant juggernaut
  const g2 = makeGame();
  g2.enemies.push(
    makeEnemy('juggernaut', 1100),
    makeEnemy('sapper', CASTLE_X + 40),
    makeEnemy('climber', CASTLE_X + 8, CASTLE_TOP_Y + 10, 'climb')
  );
  g2.focusTarget = 'bosses';
  const v2 = fireVolley(g2);
  assert.ok((v2.sapper || 0) >= 1, `Expected gate sapper to be targeted under Heavy focus, got ${JSON.stringify(v2)}`);
  assert.ok((v2.climber || 0) >= 1, `Expected battlement climber to be targeted under Heavy focus, got ${JSON.stringify(v2)}`);

  // 2b. Non-emergency focus still dominates: Heavy focus beats an attacking catapult
  const g2b = makeGame();
  const cat = makeEnemy('catapult', CASTLE_X + 500);
  cat.state = 'attack';
  g2b.enemies.push(makeEnemy('juggernaut', 1100), cat);
  g2b.focusTarget = 'bosses';
  const v2b = fireVolley(g2b);
  assert.equal(v2b.juggernaut, 6, `Expected all 6 arrows on focused juggernaut with no emergencies, got ${JSON.stringify(v2b)}`);

  // 3. Mortar ignores wall-climbing gliders under Air focus and targets the ground horde instead
  const g3 = makeGame();
  g3.upgrades.mortar = 5;
  g3.enemies.push(makeEnemy('glider', CASTLE_X + 10, CASTLE_TOP_Y + 8, 'climb'));
  for (let i = 0; i < 6; i++) g3.enemies.push(makeEnemy('footman', CASTLE_X + 400 + i * 10));
  g3.focusTarget = 'air';
  g3.mortarTimer = 0;
  g3.updateMortar(1 / 60);
  assert.equal(g3.projectiles.length, 1);
  const shell = g3.projectiles[0];
  const landX = shell.x + shell.vx * 0.72;
  assert.ok(landX > CASTLE_X + 300, `Expected Mortar shell to target ground horde (>485), landed at x=${landX.toFixed(0)}`);
});

test('Enemy hitboxes & arrow collision: pass-through, ground-stick, slab sweep, glider wing, and right edge', () => {
  sound.muted = true;
  const makeGame = () => {
    const g = new Game({ onHudUpdate() {}, onWaveBanner() {}, onGameEnd() {} }, { headless: true });
    g.reset('standard', false);
    g.enemies = [];
    g.projectiles = [];
    return g;
  };

  // 1. Missed arrow that has passed its targetEnemyId still hits enemies behind it
  const g1 = makeGame();
  const front = new Enemy('footman', 1, false);
  front.x = 500;
  front.y = GROUND_Y;
  const back = new Enemy('footman', 1, false);
  back.x = 600;
  back.y = GROUND_Y;
  g1.enemies.push(front, back);
  const p1 = new Projectile({ x: 600, y: GROUND_Y - 25, vx: 800, vy: 0, damage: 30, owner: 'player', kind: 'arrow' });
  p1.prevX = 580;
  p1.prevY = GROUND_Y - 25;
  p1.targetEnemyId = front.id;
  g1.checkFriendlyProjectileHit(p1);
  assert.ok(back.hp < back.maxHp, `Expected arrow past targetEnemyId to hit back enemy (hp=${back.hp}/${back.maxHp})`);
  assert.equal(p1.alive, false);

  // 2. Falling arrow that crosses an enemy's lower body on the same tick it hits GROUND_Y still deals damage
  const g2 = makeGame();
  const e2 = new Enemy('footman', 1, false);
  e2.x = 500;
  e2.y = GROUND_Y;
  g2.enemies.push(e2);
  const p2 = new Projectile({ x: 495, y: GROUND_Y - 14, vx: 400, vy: 1200, damage: 30, owner: 'player', kind: 'arrow' });
  g2.projectiles.push(p2);
  g2.updateProjectiles(1 / 60);
  assert.ok(e2.hp < e2.maxHp, `Expected falling arrow on ground-stick frame to hit enemy (hp=${e2.hp}/${e2.maxHp})`);
  assert.equal(g2.projectiles.length, 0);

  // 3. Exact slab-method segment-vs-box catches diagonal corner cuts where endpoints and midpoint are outside
  const g3 = makeGame();
  const e3 = new Enemy('footman', 1, false);
  e3.x = 500;
  e3.y = GROUND_Y;
  g3.enemies.push(e3);
  const p3 = new Projectile({ x: 500, y: GROUND_Y + 8, vx: 1200, vy: 1200, damage: 30, owner: 'player', kind: 'arrow' });
  p3.prevX = 468;
  p3.prevY = GROUND_Y - 24;
  g3.checkFriendlyProjectileHit(p3);
  assert.ok(e3.hp < e3.maxHp, `Expected diagonal swept arrow to hit enemy (hp=${e3.hp}/${e3.maxHp})`);

  // 4. Glider wing is hittable while gliding and knocks the Sky Raider out of the air
  const g4 = makeGame();
  const gl = new Enemy('glider', 1, false);
  gl.x = 500;
  gl.y = 250;
  gl.state = 'glide';
  g4.enemies.push(gl);
  const p4 = new Projectile({ x: 515, y: 250 - 58, vx: 800, vy: 0, damage: 30, owner: 'player', kind: 'arrow' });
  p4.prevX = 495;
  p4.prevY = 250 - 58;
  g4.checkFriendlyProjectileHit(p4);
  assert.ok(gl.hp < gl.maxHp, `Expected glider wing shot to deal damage (hp=${gl.hp}/${gl.maxHp})`);
  assert.equal(gl.state, 'flung');

  // 5. Wide entering siege units are hittable as soon as their visible front crosses onto the battlefield
  const g5 = makeGame();
  const ram = new Enemy('ram', 1, false);
  ram.x = WORLD_W - 2;
  ram.y = GROUND_Y;
  g5.enemies.push(ram);
  const p5 = new Projectile({ x: WORLD_W - 35, y: GROUND_Y - 30, vx: 800, vy: 0, damage: 30, owner: 'player', kind: 'arrow' });
  p5.prevX = WORLD_W - 50;
  p5.prevY = GROUND_Y - 30;
  g5.checkFriendlyProjectileHit(p5);
  assert.ok(ram.hp < ram.maxHp, `Expected visible front of entering ram to be hittable (hp=${ram.hp}/${ram.maxHp})`);
});

test('Boiling Tar covers the full moat width at any moat upgrade level', () => {
  sound.muted = true;
  const g = new Game({ onHudUpdate() {}, onWaveBanner() {}, onGameEnd() {} }, { headless: true });
  g.reset('standard', false);
  g.tier = 15;
  g.enemies = [];

  // Without moat, tar keeps its 185px base width
  g.upgrades.moat = 0;
  g.activateAbility('tar', true);
  assert.equal(g.tarPools.length, 1);
  assert.equal(g.tarPools[0].width, 185);

  // Upgrading moat while tar is active expands the pool and damages enemies at the far edge of the moat
  g.upgrades.moat = 10;
  const farEdgeEnemy = new Enemy('footman', 1, false);
  farEdgeEnemy.x = g.getMoatRight() - 2;
  farEdgeEnemy.y = GROUND_Y;
  g.enemies.push(farEdgeEnemy);
  g.updateTarPools(0.4);
  assert.equal(g.tarPools[0].width, g.getMoatWidth());
  assert.ok(farEdgeEnemy.hp < farEdgeEnemy.maxHp, `Expected Boiling Tar to burn enemy at far edge of maxed moat`);
});

test('Analytical scaling audit: no upgrade stack outscales Endless asymptotically', () => {
  const audit = runMathAudit();
  assert.equal(audit.thresholds.treasuryElasticity, 0, 'Royal Treasury must be capped (0 asymptotic elasticity)');
  for (const cluster of audit.clusterTable) {
    assert.equal(
      cluster.outscalesWithTreas,
      false,
      `Cluster "${cluster.cluster}" outscales Endless HP (sumAlpha=${cluster.sumAlpha} vs breakEven=${audit.thresholds.breakEvenHpWithTreas})`
    );
  }
  for (const id of ['repair', 'healDefenders', 'warhorn', 'cataclysm']) {
    const def = UPGRADE_BY_ID.get(id);
    assert.ok(
      def.consumableTierScale >= audit.thresholds.endlessGoldRate,
      `Consumable ${id} tier scale (${def.consumableTierScale}) must be >= Endless gold rate (${audit.thresholds.endlessGoldRate})`
    );
    assert.ok(def.consumableUseScale >= 1.2, `Consumable ${id} must escalate per use`);
  }
});

test('Pillars 1, 2, 3, 5, 6, 7: full multi-strategy, skill, enemy, and Hardcore balance scorecard', async () => {
  const jobs = [];
  const layout = [];
  const addCell = (key, spec) => {
    const start = jobs.length;
    for (const seed of SEEDS) jobs.push({ seed, maxTier: MAX_TIER, ...spec });
    layout.push({ key, start, end: jobs.length, spec });
  };

  // Standard skilled archetypes + controls
  for (const strategy of [
    'marksman',
    'archer_fortress',
    'turret_engineer',
    'garrison_wall',
    'siege_pyromancer',
    'wall_turtle',
    'treasury_greed',
    'adaptive_balanced',
    'consumable_loop',
    'no_upgrades',
    'mono_bowPower',
    'mono_towerArchers',
  ]) {
    addCell(`std:skilled:${strategy}`, { difficulty: 'standard', skill: 'skilled', strategy });
  }

  // Skill gradient & ceiling checks
  addCell('std:idle:commander_auto', { difficulty: 'standard', skill: 'idle_commander', strategy: 'commander_auto' });
  addCell('std:casual:marksman', { difficulty: 'standard', skill: 'casual', strategy: 'marksman' });
  addCell('std:pro:marksman', { difficulty: 'standard', skill: 'pro_sharpshooter', strategy: 'marksman' });
  addCell('std:tas:marksman', { difficulty: 'standard', skill: 'tas_ceiling', strategy: 'marksman' });
  addCell('std:tas:adaptive_balanced', { difficulty: 'standard', skill: 'tas_ceiling', strategy: 'adaptive_balanced' });

  // Hardcore skilled archetypes
  for (const strategy of ['marksman', 'archer_fortress', 'turret_engineer', 'garrison_wall', 'adaptive_balanced']) {
    addCell(`hc:skilled:${strategy}`, { difficulty: 'hardcore', skill: 'skilled', strategy });
  }

  const results = await runBatchParallel(jobs);
  const byKey = {};
  for (const entry of layout) {
    byKey[entry.key] = aggregateRuns(results.slice(entry.start, entry.end));
  }

  // Pillar 1: Bounded Endless Curve (0% infinite cap everywhere, skilled in target range)
  for (const [key, agg] of Object.entries(byKey)) {
    assert.equal(agg.capRate, 0, `${key} hit maxTier=${MAX_TIER} cap (${agg.capRate}%)`);
  }
  const stdTop = byKey['std:skilled:adaptive_balanced'].tier.median;
  assert.ok(stdTop >= 25 && stdTop <= 42, `Standard skilled adaptive_balanced median Tier ${stdTop} outside [25, 42]`);
  assert.ok(
    byKey['std:tas:adaptive_balanced'].tier.median <= 52,
    `TAS ceiling too high: ${byKey['std:tas:adaptive_balanced'].tier.median}`
  );
  assert.ok(
    byKey['std:skilled:no_upgrades'].tier.median >= 4.5 && byKey['std:skilled:no_upgrades'].tier.median <= 9,
    `no_upgrades median ${byKey['std:skilled:no_upgrades'].tier.median} outside [4.5, 9]`
  );

  // Pillar 2: Strategic Diversity & Anti-Exploit / Anti-Mono-Stat
  const archetypes = [
    'marksman',
    'archer_fortress',
    'turret_engineer',
    'garrison_wall',
    'siege_pyromancer',
    'wall_turtle',
    'treasury_greed',
    'adaptive_balanced',
  ];
  const archTiers = archetypes.map((s) => ({ s, t: byKey[`std:skilled:${s}`].tier.median }));
  const bestArch = Math.max(...archTiers.map((x) => x.t));
  const within28Pct = archTiers.filter((x) => x.t >= bestArch * 0.72);
  assert.ok(
    within28Pct.length >= 5,
    `Expected >=5 archetypes within 28% of top (${bestArch}), got ${within28Pct.map((x) => `${x.s}:${x.t}`).join(', ')}`
  );
  for (const { s, t } of archTiers) {
    assert.ok(t >= 20, `Archetype ${s} median Tier ${t} fell below Tier 20 Relic threshold`);
  }
  assert.ok(
    stdTop >= byKey['std:skilled:mono_bowPower'].tier.median * 1.4,
    `Adaptive (${stdTop}) must beat mono_bowPower (${byKey['std:skilled:mono_bowPower'].tier.median}) by >=40%`
  );
  assert.ok(
    byKey['std:skilled:consumable_loop'].tier.median <= stdTop,
    `consumable_loop (${byKey['std:skilled:consumable_loop'].tier.median}) must not beat adaptive_balanced (${stdTop})`
  );

  // Pillar 3: Active Agency & Commander Viability
  const mCasual = byKey['std:casual:marksman'].tier.median;
  const mSkilled = byKey['std:skilled:marksman'].tier.median;
  const mPro = byKey['std:pro:marksman'].tier.median;
  const mTas = byKey['std:tas:marksman'].tier.median;
  assert.ok(mSkilled > mCasual, `Expected skilled (${mSkilled}) > casual (${mCasual}) on marksman`);
  assert.ok(mPro >= mSkilled, `Expected pro (${mPro}) >= skilled (${mSkilled}) on marksman`);
  assert.ok(mTas >= mPro, `Expected tas (${mTas}) >= pro (${mPro}) on marksman`);

  const idleTier = byKey['std:idle:commander_auto'].tier.median;
  assert.ok(
    idleTier >= 18 && idleTier <= stdTop * 0.85,
    `idle_commander/commander_auto (${idleTier}) must be viable (>=18) yet strictly below 85% of active (${stdTop})`
  );

  // Pillar 5: Enemy Roster Diversity (no single enemy >48% of wall damage across standard archetypes)
  const wallByEnemy = {};
  for (const s of archetypes) {
    const share = byKey[`std:skilled:${s}`].castleDmgShare;
    for (const [enemy, pct] of Object.entries(share)) {
      wallByEnemy[enemy] = (wallByEnemy[enemy] || 0) + pct / archetypes.length;
    }
  }
  for (const [enemy, avgPct] of Object.entries(wallByEnemy)) {
    assert.ok(
      avgPct <= 48,
      `Enemy "${enemy}" dominates ${avgPct.toFixed(1)}% of castle wall damage across standard archetypes`
    );
  }
  const lateSpecialists = ['lancer', 'glider', 'ram', 'juggernaut', 'warlord'];
  const lateShare = lateSpecialists.reduce((acc, e) => acc + (wallByEnemy[e] || 0), 0);
  assert.ok(lateShare >= 15, `Late specialist enemies only dealt ${lateShare.toFixed(1)}% of wall damage (expected >=15%)`);

  // Pillar 6: Pacing & Variance (gradual siege attrition across archetypes + low RNG variance on core builds)
  const abAgg = byKey['std:skilled:adaptive_balanced'];
  const avgArchetypeTtc =
    archetypes.reduce((acc, s) => acc + byKey[`std:skilled:${s}`].ttc75.median, 0) / archetypes.length;
  const avgArchetypeTtcMean =
    archetypes.reduce((acc, s) => acc + byKey[`std:skilled:${s}`].ttc75.mean, 0) / archetypes.length;
  assert.ok(avgArchetypeTtc >= 15, `Average archetype median Time-to-Collapse too abrupt: ${avgArchetypeTtc.toFixed(1)}s`);
  assert.ok(avgArchetypeTtcMean >= 20, `Average archetype mean Time-to-Collapse too abrupt: ${avgArchetypeTtcMean.toFixed(1)}s`);
  assert.ok(abAgg.tier.cv <= 15, `RNG variance too high on adaptive_balanced: CV=${abAgg.tier.cv}%`);
  assert.ok(
    byKey['std:skilled:archer_fortress'].tier.cv <= 15,
    `RNG variance too high on archer_fortress: CV=${byKey['std:skilled:archer_fortress'].tier.cv}%`
  );

  // Pillar 7: Hardcore Calibration (60–82% of Standard, >=4 archetypes viable past Tier 16)
  for (const s of ['marksman', 'archer_fortress', 'turret_engineer', 'garrison_wall', 'adaptive_balanced']) {
    const stdT = byKey[`std:skilled:${s}`].tier.median;
    const hcT = byKey[`hc:skilled:${s}`].tier.median;
    const ratio = hcT / stdT;
    assert.ok(
      ratio >= 0.6 && ratio <= 0.84,
      `Hardcore/${s} ratio ${(ratio * 100).toFixed(1)}% (${hcT}/${stdT}) outside [60%, 84%]`
    );
    assert.ok(hcT >= 16, `Hardcore ${s} median Tier ${hcT} too low (<16)`);
  }
});
