// Evolutionary meta-breaker optimizer searching for highest-Tier Armory policies.
import { createRng } from './rng.mjs';
import { runBatchParallel } from './runner.mjs';
import { aggregateRuns } from './stats.mjs';
import { ALL_PERMANENT_IDS } from './strategies.mjs';

const GENOME_WEIGHT_KEYS = [
  ...ALL_PERMANENT_IDS,
  'hire:towerArchers',
  'hire:barracks',
  'hire:champion',
  'warhorn',
  'cataclysm',
];

function randomGenome(rng, allowConsumableSpam = true) {
  const weights = {};
  for (const key of GENOME_WEIGHT_KEYS) {
    weights[key] = rng() < 0.2 ? 0 : +(rng() * 14).toFixed(2);
  }
  return {
    weights,
    repairHpThreshold: +(0.25 + rng() * 0.55).toFixed(2),
    desiredArchers: Math.floor(rng() * 13),
    desiredPikemen: Math.floor(rng() * 9),
    desiredChampions: Math.floor(rng() * 3),
    treasuryEarlyBoost: +(0.8 + rng() * 2.0).toFixed(2),
    spamConsumables: allowConsumableSpam && rng() < 0.5,
    warhornMinEnemies: 3 + Math.floor(rng() * 12),
    cataclysmMinEnemies: 4 + Math.floor(rng() * 14),
    respecTreasuryBelowHp: rng() < 0.25 ? +(0.3 + rng() * 0.35).toFixed(2) : 0,
  };
}

function mutateGenome(parent, rng, sigma = 2.2, allowConsumableSpam = true) {
  const weights = {};
  for (const key of GENOME_WEIGHT_KEYS) {
    let w = parent.weights[key] ?? 0;
    if (rng() < 0.38) {
      if (rng() < 0.1) {
        w = 0;
      } else {
        const delta = (rng() + rng() + rng() - 1.5) * sigma;
        w = Math.max(0, Math.min(20, w + delta));
      }
    }
    weights[key] = +w.toFixed(2);
  }
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  return {
    weights,
    repairHpThreshold: +(clamp(parent.repairHpThreshold + (rng() - 0.5) * 0.16, 0.15, 0.85)).toFixed(2),
    desiredArchers: clamp(parent.desiredArchers + (rng() < 0.3 ? (rng() < 0.5 ? -2 : 2) : 0), 0, 12),
    desiredPikemen: clamp(parent.desiredPikemen + (rng() < 0.3 ? (rng() < 0.5 ? -1 : 1) : 0), 0, 8),
    desiredChampions: clamp(parent.desiredChampions + (rng() < 0.2 ? (rng() < 0.5 ? -1 : 1) : 0), 0, 2),
    treasuryEarlyBoost: +(clamp(parent.treasuryEarlyBoost + (rng() - 0.5) * 0.6, 0.5, 3.5)).toFixed(2),
    spamConsumables: allowConsumableSpam
      ? rng() < 0.15
        ? !parent.spamConsumables
        : parent.spamConsumables
      : false,
    warhornMinEnemies: clamp(parent.warhornMinEnemies + (rng() < 0.25 ? (rng() < 0.5 ? -2 : 2) : 0), 2, 20),
    cataclysmMinEnemies: clamp(parent.cataclysmMinEnemies + (rng() < 0.25 ? (rng() < 0.5 ? -2 : 2) : 0), 2, 24),
    respecTreasuryBelowHp:
      rng() < 0.12
        ? rng() < 0.5
          ? 0
          : +(0.3 + rng() * 0.35).toFixed(2)
        : parent.respecTreasuryBelowHp,
  };
}

function crossoverGenomes(a, b, rng) {
  const weights = {};
  for (const key of GENOME_WEIGHT_KEYS) {
    weights[key] = rng() < 0.5 ? a.weights[key] : b.weights[key];
  }
  return {
    weights,
    repairHpThreshold: rng() < 0.5 ? a.repairHpThreshold : b.repairHpThreshold,
    desiredArchers: rng() < 0.5 ? a.desiredArchers : b.desiredArchers,
    desiredPikemen: rng() < 0.5 ? a.desiredPikemen : b.desiredPikemen,
    desiredChampions: rng() < 0.5 ? a.desiredChampions : b.desiredChampions,
    treasuryEarlyBoost: rng() < 0.5 ? a.treasuryEarlyBoost : b.treasuryEarlyBoost,
    spamConsumables: rng() < 0.5 ? a.spamConsumables : b.spamConsumables,
    warhornMinEnemies: rng() < 0.5 ? a.warhornMinEnemies : b.warhornMinEnemies,
    cataclysmMinEnemies: rng() < 0.5 ? a.cataclysmMinEnemies : b.cataclysmMinEnemies,
    respecTreasuryBelowHp: rng() < 0.5 ? a.respecTreasuryBelowHp : b.respecTreasuryBelowHp,
  };
}

export async function runEvolutionarySearch({
  difficulty = 'standard',
  skill = 'skilled',
  populationSize = 18,
  generations = 10,
  trainSeeds = [101, 102, 103, 104, 105],
  holdoutSeeds = Array.from({ length: 25 }, (_, i) => 5001 + i),
  maxTier = 70,
  seed = 777,
  allowConsumableSpam = true,
  disabledUpgrades = null,
} = {}) {
  const rng = createRng(seed);

  // Seed initial population with diverse random genomes + a balanced prior
  let pop = Array.from({ length: populationSize }, () => randomGenome(rng, allowConsumableSpam));
  // Inject a balanced seed candidate so evolution immediately has a solid baseline
  pop[0] = {
    weights: Object.fromEntries(GENOME_WEIGHT_KEYS.map((k) => [k, 5.0])),
    repairHpThreshold: 0.5,
    desiredArchers: 10,
    desiredPikemen: 6,
    desiredChampions: 2,
    treasuryEarlyBoost: 1.8,
    spamConsumables: allowConsumableSpam,
    warhornMinEnemies: 6,
    cataclysmMinEnemies: 8,
    respecTreasuryBelowHp: 0,
  };

  let bestOverall = null;
  const history = [];

  for (let gen = 0; gen < generations; gen++) {
    const jobs = [];
    for (let i = 0; i < pop.length; i++) {
      for (const s of trainSeeds) {
        jobs.push({
          seed: s,
          difficulty,
          skill,
          strategy: pop[i],
          maxTier,
          disabledUpgrades,
        });
      }
    }
    const results = await runBatchParallel(jobs);
    const scored = [];
    for (let i = 0; i < pop.length; i++) {
      const slice = results.slice(i * trainSeeds.length, (i + 1) * trainSeeds.length);
      const agg = aggregateRuns(slice);
      // Fitness: primary continuousTier mean + small bonus for score (breaks ties at cap)
      const fitness = agg.tier.mean + Math.log10(Math.max(10, agg.score.mean)) * 0.05;
      scored.push({ genome: pop[i], agg, fitness });
    }
    scored.sort((a, b) => b.fitness - a.fitness);

    if (!bestOverall || scored[0].fitness > bestOverall.fitness) {
      bestOverall = scored[0];
    }

    history.push({
      gen,
      bestTierMean: scored[0].agg.tier.mean,
      bestCapRate: scored[0].agg.capRate,
      top5Mean: +(scored.slice(0, 5).reduce((a, b) => a + b.agg.tier.mean, 0) / Math.min(5, scored.length)).toFixed(2),
    });

    // Build next generation: top 4 elites + mutated elites + crossover offspring
    const elites = scored.slice(0, 4).map((x) => x.genome);
    const nextPop = [...elites];
    const sigma = Math.max(0.8, 2.8 * (1 - gen / generations));
    while (nextPop.length < populationSize) {
      const p1 = elites[Math.floor(rng() * elites.length)];
      if (rng() < 0.45) {
        const p2 = elites[Math.floor(rng() * elites.length)];
        nextPop.push(mutateGenome(crossoverGenomes(p1, p2, rng), rng, sigma, allowConsumableSpam));
      } else {
        nextPop.push(mutateGenome(p1, rng, sigma, allowConsumableSpam));
      }
    }
    pop = nextPop;
  }

  // Validate top genome on unseen holdout seeds
  const holdoutJobs = holdoutSeeds.map((s) => ({
    seed: s,
    difficulty,
    skill,
    strategy: bestOverall.genome,
    maxTier,
    disabledUpgrades,
  }));
  const holdoutRuns = await runBatchParallel(holdoutJobs);
  const holdoutAgg = aggregateRuns(holdoutRuns);

  // Extract top weighted upgrades & ignored (near-zero) upgrades
  const sortedWeights = Object.entries(bestOverall.genome.weights).sort((a, b) => b[1] - a[1]);

  return {
    difficulty,
    skill,
    allowConsumableSpam,
    bestGenome: bestOverall.genome,
    sortedWeights,
    history,
    holdout: holdoutAgg,
  };
}
