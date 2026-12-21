#!/usr/bin/env node
// Master CLI for Stick Bastion balance simulations: fidelity, strategy matrix, ablations, and evolutionary search.
import fs from 'node:fs';
import path from 'node:path';
import { UPGRADE_DEFS } from '../src/upgrades.js';
import { runMathAudit } from './analyze-math.mjs';
import { runEvolutionarySearch } from './optimizer.mjs';
import { runBatchParallel, runSingleSimulation } from './runner.mjs';
import { aggregateRuns } from './stats.mjs';

const CORE_STRATEGIES = [
  'marksman',
  'archer_fortress',
  'turret_engineer',
  'garrison_wall',
  'siege_pyromancer',
  'wall_turtle',
  'treasury_greed',
  'treasury_respec',
  'adaptive_balanced',
  'commander_auto',
  'consumable_loop',
  'no_upgrades',
];

const CORE_SKILLS = ['idle_commander', 'casual', 'skilled', 'pro_sharpshooter'];

const MONO_UPGRADES = [
  'bowPower',
  'towerArchers',
  'barracks',
  'abilities',
  'moat',
  'wallFortify',
  'ballista',
  'treasury',
];

const SIGNATURE_ARCHETYPE = {
  bowPower: 'marksman',
  sharpshooter: 'marksman',
  brazier: 'archer_fortress',
  towerArchers: 'archer_fortress',
  ballista: 'turret_engineer',
  mortar: 'turret_engineer',
  sunfire: 'turret_engineer',
  barracks: 'garrison_wall',
  moat: 'garrison_wall',
  gateSpikes: 'wall_turtle',
  wallFortify: 'wall_turtle',
  masons: 'wall_turtle',
  aegis: 'wall_turtle',
  repair: 'wall_turtle',
  healDefenders: 'garrison_wall',
  abilities: 'siege_pyromancer',
  warhorn: 'siege_pyromancer',
  cataclysm: 'siege_pyromancer',
  belltower: 'archer_fortress',
  treasury: 'treasury_greed',
  veteran: 'adaptive_balanced',
};

function makeSeeds(start, count) {
  return Array.from({ length: count }, (_, i) => start + i);
}

async function runFidelityCheck() {
  console.log('\n=== PHASE 1: FIDELITY, DETERMINISM & SPEED CHECK ===');
  const t0 = Date.now();
  const a = runSingleSimulation({ seed: 42, skill: 'skilled', strategy: 'adaptive_balanced', maxTier: 40 });
  const b = runSingleSimulation({ seed: 42, skill: 'skilled', strategy: 'adaptive_balanced', maxTier: 40 });
  const deterministic =
    a.continuousTier === b.continuousTier &&
    a.score === b.score &&
    a.kills === b.kills &&
    a.endGold === b.endGold;
  console.log('Determinism (seed 42 repeated):', deterministic ? 'PASS' : 'FAIL', {
    tier: a.continuousTier,
    score: a.score,
    kills: a.kills,
    flings: a.flings,
    headshots: a.headshots,
    accuracy: a.accuracy,
  });

  // Compare headless=true vs headless=false over 20 seeds (non-capped strategy for clean mean check)
  const seeds = makeSeeds(300, 20);
  const headlessRuns = await runBatchParallel(
    seeds.map((seed) => ({ seed, skill: 'casual', strategy: 'garrison_wall', maxTier: 50, headless: true }))
  );
  const fullRuns = await runBatchParallel(
    seeds.map((seed) => ({ seed, skill: 'casual', strategy: 'garrison_wall', maxTier: 50, headless: false }))
  );
  const hAgg = aggregateRuns(headlessRuns);
  const fAgg = aggregateRuns(fullRuns);
  const elapsedMs = Date.now() - t0;
  console.log('Headless vs Full Mode (20 seeds, garrison_wall/casual):', {
    headlessTierMean: hAgg.tier.mean,
    fullTierMean: fAgg.tier.mean,
    diffTiers: +(hAgg.tier.mean - fAgg.tier.mean).toFixed(2),
    headlessFlings: hAgg.avgFlings,
    fullFlings: fAgg.avgFlings,
    elapsedMs,
  });

  return { deterministic, headless: hAgg, full: fAgg, elapsedMs };
}

async function runMatrix({ seedsPerCell = 24, maxTier = 70 } = {}) {
  console.log(`\n=== EXPERIMENT 2: STRATEGY x SKILL x DIFFICULTY MATRIX (N=${seedsPerCell}, maxTier=${maxTier}) ===`);
  const t0 = Date.now();
  const seeds = makeSeeds(1000, seedsPerCell);
  const cells = [];

  for (const difficulty of ['standard', 'hardcore']) {
    for (const skill of CORE_SKILLS) {
      for (const strategy of CORE_STRATEGIES) {
        cells.push({ difficulty, skill, strategy, tag: 'core' });
      }
    }
    // Pure AFK across automated & balanced builds
    for (const strategy of ['archer_fortress', 'turret_engineer', 'garrison_wall', 'wall_turtle', 'treasury_greed', 'adaptive_balanced', 'consumable_loop']) {
      cells.push({ difficulty, skill: 'pure_afk', strategy, tag: 'afk' });
    }
    // TAS ceiling on top builds
    for (const strategy of ['marksman', 'archer_fortress', 'adaptive_balanced', 'treasury_greed', 'consumable_loop', 'no_upgrades']) {
      cells.push({ difficulty, skill: 'tas_ceiling', strategy, tag: 'tas' });
    }
    // Mono-stat checks (skilled)
    for (const upg of MONO_UPGRADES) {
      cells.push({ difficulty, skill: 'skilled', strategy: `mono_${upg}`, tag: 'mono' });
    }
  }

  const jobs = [];
  for (const cell of cells) {
    for (const seed of seeds) {
      jobs.push({
        seed,
        difficulty: cell.difficulty,
        skill: cell.skill,
        strategy: cell.strategy,
        maxTier,
      });
    }
  }

  console.log(`Dispatching ${jobs.length} simulations across ${cells.length} cells...`);
  const allResults = await runBatchParallel(jobs);

  const summary = [];
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const slice = allResults.slice(i * seedsPerCell, (i + 1) * seedsPerCell);
    const agg = aggregateRuns(slice);
    summary.push({ ...cell, agg });
  }

  console.log(`Matrix completed in ${((Date.now() - t0) / 1000).toFixed(1)}s.`);
  return summary;
}

async function runAblations({ seedsPerCell = 20, maxTier = 70 } = {}) {
  console.log(`\n=== EXPERIMENT 4: UPGRADE ABLATIONS & SIEGE CONDITION IMPACT (N=${seedsPerCell}) ===`);
  const t0 = Date.now();
  const seeds = makeSeeds(3000, seedsPerCell);

  // 1. Leave-one-out on adaptive_balanced AND each upgrade's signature archetype
  const upgradeIds = UPGRADE_DEFS.map((d) => d.id);
  const ablationSpecs = [
    { key: 'baseline:adaptive_balanced', strategy: 'adaptive_balanced', disabled: [] },
  ];
  const sigBaselines = new Set(Object.values(SIGNATURE_ARCHETYPE));
  for (const strat of sigBaselines) {
    if (strat !== 'adaptive_balanced') {
      ablationSpecs.push({ key: `baseline:${strat}`, strategy: strat, disabled: [] });
    }
  }
  for (const id of upgradeIds) {
    ablationSpecs.push({ key: `adaptive_no_${id}`, strategy: 'adaptive_balanced', disabled: [id], targetId: id, mode: 'adaptive' });
    const sig = SIGNATURE_ARCHETYPE[id];
    if (sig && sig !== 'adaptive_balanced') {
      ablationSpecs.push({ key: `sig_no_${id}`, strategy: sig, disabled: [id], targetId: id, mode: 'signature' });
    }
  }

  // 2. Siege Condition isolation tests (skilled marksman & skilled adaptive_balanced)
  const conditionSpecs = [];
  for (const strategy of ['marksman', 'adaptive_balanced', 'archer_fortress']) {
    for (const cond of [null, 'calm', 'headwind', 'tailwind', 'bloodMoon', 'ironRain']) {
      conditionSpecs.push({
        key: `cond:${strategy}:${cond || 'rotation'}`,
        strategy,
        conditionOverride: cond,
      });
    }
  }

  // 3. Grab & Fling ablation on marksman / adaptive_balanced (skilled)
  const jobs = [];
  for (const sp of ablationSpecs) {
    for (const seed of seeds) {
      jobs.push({
        seed,
        difficulty: 'standard',
        skill: 'skilled',
        strategy: sp.strategy,
        disabledUpgrades: sp.disabled,
        maxTier,
      });
    }
  }
  const condOffset = jobs.length;
  for (const sp of conditionSpecs) {
    for (const seed of seeds) {
      jobs.push({
        seed,
        difficulty: 'standard',
        skill: 'skilled',
        strategy: sp.strategy,
        conditionOverride: sp.conditionOverride,
        maxTier,
      });
    }
  }

  console.log(`Dispatching ${jobs.length} ablation & condition simulations...`);
  const allResults = await runBatchParallel(jobs);

  const baselineAggs = {};
  const upgradeAblations = [];
  for (let i = 0; i < ablationSpecs.length; i++) {
    const sp = ablationSpecs[i];
    const agg = aggregateRuns(allResults.slice(i * seedsPerCell, (i + 1) * seedsPerCell));
    if (sp.key.startsWith('baseline:')) {
      baselineAggs[sp.strategy] = agg;
    } else {
      upgradeAblations.push({ ...sp, agg });
    }
  }

  // Compute deltas against paired baseline
  const upgradeSummary = upgradeIds.map((id) => {
    const adaptEntry = upgradeAblations.find((x) => x.targetId === id && x.mode === 'adaptive');
    const sigEntry = upgradeAblations.find((x) => x.targetId === id && x.mode === 'signature');
    const adaptBase = baselineAggs.adaptive_balanced;
    const sigStrat = SIGNATURE_ARCHETYPE[id];
    const sigBase = baselineAggs[sigStrat];

    const adaptDelta = adaptEntry ? +(adaptBase.tier.median - adaptEntry.agg.tier.median).toFixed(2) : 0;
    const adaptMeanDelta = adaptEntry ? +(adaptBase.tier.mean - adaptEntry.agg.tier.mean).toFixed(2) : 0;
    const sigDelta = sigEntry
      ? +(sigBase.tier.median - sigEntry.agg.tier.median).toFixed(2)
      : adaptDelta;
    const sigMeanDelta = sigEntry
      ? +(sigBase.tier.mean - sigEntry.agg.tier.mean).toFixed(2)
      : adaptMeanDelta;

    return {
      id,
      signatureArchetype: sigStrat,
      adaptiveBaseMed: adaptBase.tier.median,
      adaptiveDeltaMed: adaptDelta,
      adaptiveDeltaMean: adaptMeanDelta,
      sigBaseMed: sigBase.tier.median,
      sigDeltaMed: sigDelta,
      sigDeltaMean: sigMeanDelta,
      sigCapRateBase: sigBase.capRate,
      sigCapRateWithout: sigEntry ? sigEntry.agg.capRate : adaptEntry.agg.capRate,
    };
  });

  const conditionSummary = [];
  for (let i = 0; i < conditionSpecs.length; i++) {
    const sp = conditionSpecs[i];
    const start = condOffset + i * seedsPerCell;
    const agg = aggregateRuns(allResults.slice(start, start + seedsPerCell));
    conditionSummary.push({
      strategy: sp.strategy,
      condition: sp.conditionOverride || 'rotation',
      tierMed: agg.tier.median,
      tierMean: agg.tier.mean,
      scoreMed: agg.score.median,
      capRate: agg.capRate,
      avgAccuracy: agg.avgAccuracy,
    });
  }

  console.log(`Ablations completed in ${((Date.now() - t0) / 1000).toFixed(1)}s.`);
  return { baselineAggs, upgradeSummary, conditionSummary };
}

async function runOptimizers({ maxTier = 70 } = {}) {
  console.log(`\n=== EXPERIMENT 3: EVOLUTIONARY META-BREAKER SEARCH (maxTier=${maxTier}) ===`);
  const t0 = Date.now();
  const configs = [
    { label: 'standard_skilled_full', difficulty: 'standard', skill: 'skilled', allowConsumableSpam: true, seed: 701 },
    { label: 'standard_skilled_no_spam', difficulty: 'standard', skill: 'skilled', allowConsumableSpam: false, seed: 702 },
    { label: 'standard_idle_commander', difficulty: 'standard', skill: 'idle_commander', allowConsumableSpam: true, seed: 703 },
    { label: 'hardcore_skilled_full', difficulty: 'hardcore', skill: 'skilled', allowConsumableSpam: true, seed: 704 },
  ];

  const results = {};
  for (const cfg of configs) {
    const ct0 = Date.now();
    const res = await runEvolutionarySearch({
      difficulty: cfg.difficulty,
      skill: cfg.skill,
      allowConsumableSpam: cfg.allowConsumableSpam,
      populationSize: 16,
      generations: 8,
      trainSeeds: [101, 102, 103, 104, 105],
      holdoutSeeds: makeSeeds(5001, 20),
      maxTier,
      seed: cfg.seed,
    });
    results[cfg.label] = res;
    console.log(
      `  [${cfg.label}] holdout median Tier ${res.holdout.tier.median} (mean ${res.holdout.tier.mean}, capRate ${res.holdout.capRate}%) in ${((Date.now() - ct0) / 1000).toFixed(1)}s`
    );
  }
  console.log(`All evolutionary searches completed in ${((Date.now() - t0) / 1000).toFixed(1)}s.`);
  return results;
}

async function main() {
  const args = process.argv.slice(2);
  const runAll = args.length === 0 || args.includes('--all');
  const outIdx = args.indexOf('--out');
  const outPath = outIdx >= 0 ? args[outIdx + 1] : null;
  const maxTierIdx = args.indexOf('--max-tier');
  const maxTier = maxTierIdx >= 0 ? Number(args[maxTierIdx + 1]) || 70 : 70;
  const seedsIdx = args.indexOf('--seeds');
  const seedsPerCell = seedsIdx >= 0 ? Number(args[seedsIdx + 1]) || 24 : 24;

  const output = { generatedAt: new Date().toISOString(), maxTier, seedsPerCell };

  if (runAll || args.includes('--math')) {
    output.mathAudit = runMathAudit();
  }
  if (runAll || args.includes('--fidelity')) {
    output.fidelity = await runFidelityCheck();
  }
  if (runAll || args.includes('--matrix')) {
    output.matrix = await runMatrix({ seedsPerCell, maxTier });
  }
  if (runAll || args.includes('--ablations')) {
    output.ablations = await runAblations({ seedsPerCell: Math.min(20, seedsPerCell), maxTier });
  }
  if (runAll || args.includes('--optimizer')) {
    output.optimizers = await runOptimizers({ maxTier });
  }

  if (outPath) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(output, null, 2));
    console.log(`\nWrote results JSON to ${outPath}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
