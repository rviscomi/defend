// Automated balance & simulation regression test suite (zero external dependencies; Node 22 node:test).
// Run with: node --test sim/test-balance.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { Game } from '../src/game.js';
import { sound } from '../src/audio.js';
import { BRAZIER_MAX_RANK, TREASURY_MAX_RANK, UPGRADE_BY_ID } from '../src/upgrades.js';
import { runMathAudit } from './analyze-math.mjs';
import { runBatchParallel, runSingleSimulation } from './runner.mjs';
import { aggregateRuns } from './stats.mjs';

const SEEDS = [2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008];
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
  assert.ok(avgArchetypeTtc >= 18, `Average archetype Time-to-Collapse too abrupt: ${avgArchetypeTtc.toFixed(1)}s`);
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
