// Statistical aggregation and automated 7-pillar balance scorecard helpers.

export function quantile(sorted, q) {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function summarizeNumbers(values) {
  if (values.length === 0) {
    return { n: 0, mean: 0, median: 0, p10: 0, p25: 0, p75: 0, p90: 0, iqr: 0, min: 0, max: 0, sd: 0, cv: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const variance = sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
  const sd = Math.sqrt(variance);
  const p25 = quantile(sorted, 0.25);
  const p75 = quantile(sorted, 0.75);
  return {
    n,
    mean: +mean.toFixed(2),
    median: +quantile(sorted, 0.5).toFixed(2),
    p10: +quantile(sorted, 0.1).toFixed(2),
    p25: +p25.toFixed(2),
    p75: +p75.toFixed(2),
    p90: +quantile(sorted, 0.9).toFixed(2),
    iqr: +(p75 - p25).toFixed(2),
    min: +sorted[0].toFixed(2),
    max: +sorted[n - 1].toFixed(2),
    sd: +sd.toFixed(2),
    cv: mean > 0 ? +((sd / mean) * 100).toFixed(1) : 0,
  };
}

export function aggregateRuns(runs) {
  const tiers = runs.map((r) => r.continuousTier);
  const intTiers = runs.map((r) => r.tier);
  const scores = runs.map((r) => r.score);
  const ttc75 = runs.filter((r) => r.terminatedBy === 'defeat').map((r) => r.timeToCollapse75);
  const capCount = runs.filter((r) => r.terminatedBy === 'cap_reached').length;

  const dmgBySource = Object.create(null);
  const goldSpentByItem = Object.create(null);
  const castleDmgByEnemy = Object.create(null);
  const castleDmgByCondition = Object.create(null);
  const final15ByEnemy = Object.create(null);
  const lethalCounts = Object.create(null);
  const wallHealedBySource = Object.create(null);
  const defenderDeathsByUnit = Object.create(null);
  const defenderDeathsByEnemy = Object.create(null);
  const avgUpgrades = Object.create(null);

  let totalDmgDealt = 0;
  let totalCastleDmg = 0;
  let totalFinal15 = 0;
  let totalGoldEarned = 0;
  let totalGoldSpent = 0;
  let totalPurchases = 0;
  let totalElapsed = 0;
  let totalEndGold = 0;
  let totalAcc = 0;
  let totalHs = 0;
  let totalKills = 0;
  let totalFlings = 0;

  for (const r of runs) {
    totalGoldEarned += r.totalGoldEarned;
    totalGoldSpent += r.totalGoldSpent;
    totalPurchases += r.totalPurchases;
    totalElapsed += r.elapsed;
    totalEndGold += r.endGold;
    totalAcc += r.accuracy;
    totalHs += r.headshots;
    totalKills += r.kills;
    totalFlings += r.flings;

    for (const [k, v] of Object.entries(r.damageDealtEff || {})) {
      dmgBySource[k] = (dmgBySource[k] || 0) + v;
      totalDmgDealt += v;
    }
    for (const [k, v] of Object.entries(r.goldSpentByItem || {})) {
      goldSpentByItem[k] = (goldSpentByItem[k] || 0) + v;
    }
    for (const [k, v] of Object.entries(r.castleDmgByEnemy || {})) {
      castleDmgByEnemy[k] = (castleDmgByEnemy[k] || 0) + v;
      totalCastleDmg += v;
    }
    for (const [k, v] of Object.entries(r.castleDmgByCondition || {})) {
      castleDmgByCondition[k] = (castleDmgByCondition[k] || 0) + v;
    }
    for (const [k, v] of Object.entries(r.final15DmgByEnemy || {})) {
      final15ByEnemy[k] = (final15ByEnemy[k] || 0) + v;
      totalFinal15 += v;
    }
    if (r.lethalAttacker) {
      lethalCounts[r.lethalAttacker] = (lethalCounts[r.lethalAttacker] || 0) + 1;
    }
    for (const [k, v] of Object.entries(r.wallHealedBySource || {})) {
      wallHealedBySource[k] = (wallHealedBySource[k] || 0) + v;
    }
    for (const [k, v] of Object.entries(r.defenderDeathsByUnit || {})) {
      defenderDeathsByUnit[k] = (defenderDeathsByUnit[k] || 0) + v;
    }
    for (const [k, v] of Object.entries(r.defenderDeathsByEnemy || {})) {
      defenderDeathsByEnemy[k] = (defenderDeathsByEnemy[k] || 0) + v;
    }
    for (const [k, v] of Object.entries(r.finalUpgrades || {})) {
      avgUpgrades[k] = (avgUpgrades[k] || 0) + v;
    }
  }

  const n = Math.max(1, runs.length);
  for (const k of Object.keys(avgUpgrades)) {
    avgUpgrades[k] = +(avgUpgrades[k] / n).toFixed(1);
  }

  const dmgShare = {};
  for (const [k, v] of Object.entries(dmgBySource)) {
    dmgShare[k] = totalDmgDealt > 0 ? +((v / totalDmgDealt) * 100).toFixed(1) : 0;
  }

  const castleDmgShare = {};
  for (const [k, v] of Object.entries(castleDmgByEnemy)) {
    castleDmgShare[k] = totalCastleDmg > 0 ? +((v / totalCastleDmg) * 100).toFixed(1) : 0;
  }

  const final15Share = {};
  for (const [k, v] of Object.entries(final15ByEnemy)) {
    final15Share[k] = totalFinal15 > 0 ? +((v / totalFinal15) * 100).toFixed(1) : 0;
  }

  const secPerPurchase = totalPurchases > 0 ? +(totalElapsed / totalPurchases).toFixed(1) : Infinity;

  return {
    n: runs.length,
    tier: summarizeNumbers(tiers),
    intTier: summarizeNumbers(intTiers),
    score: summarizeNumbers(scores),
    ttc75: summarizeNumbers(ttc75),
    capRate: +((capCount / n) * 100).toFixed(1),
    avgAccuracy: +((totalAcc / n) * 100).toFixed(1),
    avgHeadshotPct: totalKills > 0 ? +((totalHs / totalKills) * 100).toFixed(1) : 0,
    avgFlings: +(totalFlings / n).toFixed(1),
    secPerPurchase,
    avgEndGold: Math.round(totalEndGold / n),
    avgGoldEarned: Math.round(totalGoldEarned / n),
    avgGoldSpent: Math.round(totalGoldSpent / n),
    unspentPctAtEnd: totalGoldEarned > 0 ? +((totalEndGold / totalGoldEarned) * 100).toFixed(1) : 0,
    dmgShare,
    castleDmgShare,
    final15Share,
    lethalCounts,
    castleDmgByCondition,
    wallHealedBySource,
    defenderDeathsByUnit,
    defenderDeathsByEnemy,
    avgUpgrades,
    goldSpentByItem,
  };
}
