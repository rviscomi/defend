#!/usr/bin/env node
// Analytical scaling & economy audit using the real formulas from src/.
import { ENEMY_TYPES, TIER_DURATION } from '../src/constants.js';
import {
  getAegisDamageMult,
  getAegisHpMult,
  getBallistaBaseDmg,
  getBelltowerBaseDmg,
  getBowDamageMult,
  getBrazierFireMult,
  getGateSpikesBaseDmg,
  getHeadshotMult,
  getMasonsHealPctPerSec,
  getMoatBaseDps,
  getMortarBaseDmg,
  getPikemanRankMult,
  getSunfireBaseDps,
  getTowerArcherRankMult,
  getTreasuryGoldMult,
  getTreasuryTierBonus,
  getUpgradeCostFor,
  getVeteranMult,
  getWallFortifyMult,
  UPGRADE_BY_ID,
} from '../src/upgrades.js';
import { getBossCountForTier, getConditionForTier } from '../src/waves.js';

const ENDLESS_HP = 1.235;
const ENDLESS_HP_DEEP = 1.235 * 1.055;
const ENDLESS_DMG = 1.16;
const ENDLESS_GOLD = 1.08;

const ln = Math.log;
const alpha = (powerMult, costScale) => ln(powerMult) / ln(costScale);

const UPGRADE_ELASTICITIES = [
  { id: 'bowPower', power: 1.2, note: '+Fire(R4), 2x/3x/4x shots(R5/6/8), 1.10x to Archers' },
  { id: 'sharpshooter', power: 1.17, note: '+R5 guaranteed 1.45x Overdraw, capped +40% combo gold' },
  { id: 'brazier', power: 1.12, capped: true, note: 'Max Rank 5 (x1.76 fire cap); asymptotic elasticity = 0' },
  { id: 'veteran', power: 1.14, note: 'Global multiplier to ALL weapons, turrets, garrison HP/dmg, abilities' },
  { id: 'towerArchers', power: 1.18, note: '+fire rate to 0.70s cap, +12 hires, stacks w/ bowPower(1.10) & vet' },
  { id: 'barracks', power: 1.32, note: '1.25x R1-8 then 1.32x R9+; Champions 12% hit-cap & 4%/s regen' },
  { id: 'abilities', power: 1.23, note: 'CD floor at max(4.5s, 35% base); stacks w/ vet & capped brazier' },
  { id: 'ballista', power: 1.28, note: 'Fast 1.6s CD cap, 2.2x heavy/siege, shatters shields & armor' },
  { id: 'mortar', power: 1.28, note: 'Fast 0.72s lob, 2.2s CD cap; stacks w/ vet & capped brazier' },
  { id: 'sunfire', power: 1.32, note: 'Up to 3 armor-piercing beams; stacks w/ vet & capped brazier' },
  { id: 'moat', power: 1.28, note: 'Up to 70% slow & 340px width; stacks w/ veteran' },
  { id: 'gateSpikes', power: 1.28, note: '1.5x vs heavy siege melee retaliation; stacks w/ veteran' },
  { id: 'belltower', power: 1.25, note: 'Unlocks T6; battlefield toll, -95% Drummer heal, staggers ranged siege' },
  { id: 'wallFortify', power: 1.2, note: 'Max Wall HP + up to -40% ranged wall dmg & -50% parapet splash' },
  { id: 'aegis', power: 1.18, note: '+DR 30%->75% (4x EHP cap) + 1.28x shock retaliation' },
  { id: 'treasury', power: 1.09, capped: true, note: 'Max Rank 6 (x1.68 gold cap); asymptotic elasticity = 0' },
];

const treasDef = UPGRADE_BY_ID.get('treasury');
const treasAlpha = treasDef.maxLevel ? 0 : alpha(1.1, treasDef.costScale);
const breakEvenHpNoTreas = ln(ENDLESS_HP) / ln(ENDLESS_GOLD);
const breakEvenHpDeep = ln(ENDLESS_HP_DEEP) / ln(ENDLESS_GOLD);
const breakEvenHpWithTreas = breakEvenHpNoTreas * (1 - treasAlpha);
const breakEvenDmgNoTreas = ln(ENDLESS_DMG) / ln(ENDLESS_GOLD);
const breakEvenDmgWithTreas = breakEvenDmgNoTreas * (1 - treasAlpha);

const CLUSTERS = [
  { name: 'Marksman (Bow + Sharp + Vet) [Brazier capped]', ids: ['bowPower', 'sharpshooter', 'veteran'] },
  { name: 'Archer Fortress (Archers + Bow[1.10] + Vet) [Brazier capped]', custom: alpha(1.18, 1.58) + alpha(1.1, 1.56) + alpha(1.14, 1.68) },
  { name: 'Sunfire Obelisk (Sunfire + Vet) [Brazier capped]', ids: ['sunfire', 'veteran'] },
  { name: 'Champions R9+ (Barracks[1.30] + Vet)', ids: ['barracks', 'veteran'] },
  { name: 'Ballista (Ballista + Vet)', ids: ['ballista', 'veteran'] },
  { name: 'Mortar Fire (Mortar + Vet) [Brazier capped]', ids: ['mortar', 'veteran'] },
  { name: 'Siege Abilities (Abil + Vet) [CD floor 3.5s]', ids: ['abilities', 'veteran'] },
  { name: 'Moat / Spikes (Moat + Vet)', ids: ['moat', 'veteran'] },
  { name: 'Wall EHP [post-Aegis DR cap] (Fortify + Aegis HP)', ids: ['wallFortify', 'aegis'] },
];

// Roster weights mirrored from waves.js for expected enemy HP & Gold per tier
const ROSTER_SPEC = [
  { type: 'footman', minTier: 1, weight: (t) => Math.max(8, 30 - t * 0.8) },
  { type: 'shieldbearer', minTier: 2, weight: (t) => 10 + Math.min(14, (t - 2) * 1.1) },
  { type: 'archer', minTier: 2, weight: (t) => 8 + Math.min(12, (t - 2) * 0.9) },
  { type: 'sapper', minTier: 3, weight: (t) => 7 + Math.min(12, (t - 3) * 0.9) },
  { type: 'climber', minTier: 4, weight: (t) => 7 + Math.min(11, (t - 4) * 0.8) },
  { type: 'ram', minTier: 5, weight: (t) => 3 + Math.min(5, (t - 5) * 0.3) },
  { type: 'catapult', minTier: 6, weight: (t) => 3 + Math.min(5, (t - 6) * 0.3) },
  { type: 'drummer', minTier: 6, weight: (t) => 2.5 + Math.min(4, (t - 6) * 0.25) },
  { type: 'lancer', minTier: 7, weight: (t) => 7 + Math.min(13, (t - 7) * 0.9) },
  { type: 'glider', minTier: 8, weight: (t) => 6 + Math.min(12, (t - 8) * 0.85) },
  { type: 'juggernaut', minTier: 8, weight: (t) => 4 + Math.min(12, (t - 8) * 0.85) },
];

function estimateTierEconomy(tier, isHardcore = false) {
  const elapsedMid = (tier - 0.5) * TIER_DURATION;
  const baseInterval = 1.48 / (1 + elapsedMid / 95);
  const meanInterval = Math.max(0.16, baseInterval * (isHardcore ? 0.93 : 1.0));
  const spawns = TIER_DURATION / meanInterval;

  const earlyScale = 1 + Math.max(0, Math.min(tier, 10) - 1) * 0.16;
  const extra = Math.max(0, tier - 10);
  const deepExtra = Math.max(0, tier - 20);
  const hpRate = isHardcore ? 1.33 : ENDLESS_HP;
  const dmgRate = isHardcore ? 1.22 : ENDLESS_DMG;
  const hpScale =
    earlyScale * Math.pow(hpRate, extra) * Math.pow(1.055, deepExtra) * (isHardcore ? 1.12 : 1.0);
  const dmgScale =
    (1 + (Math.min(tier, 10) - 1) * 0.08) *
    Math.pow(dmgRate, extra) *
    Math.pow(1.03, deepExtra) *
    (isHardcore ? 1.12 : 1.0);
  const goldScale = Math.pow(ENDLESS_GOLD, extra) * (isHardcore ? 0.9 : 1.0);

  let totalW = 0;
  let avgBaseHp = 0;
  let avgBaseGold = 0;
  for (const r of ROSTER_SPEC) {
    if (tier < r.minTier) continue;
    const w = r.weight(tier);
    const spec = ENEMY_TYPES[r.type];
    totalW += w;
    avgBaseHp += w * (spec.hp + (spec.shieldHp || 0));
    avgBaseGold += w * spec.gold;
  }
  avgBaseHp /= totalW;
  avgBaseGold /= totalW;

  const bosses = getBossCountForTier(tier);
  const bossHp = bosses * ENEMY_TYPES.warlord.hp * hpScale;
  const bossGold = bosses * Math.max(5, Math.round(ENEMY_TYPES.warlord.gold * goldScale));

  const totalHp = spawns * avgBaseHp * hpScale + bossHp;
  const killGold = spawns * Math.max(5, avgBaseGold * goldScale) + bossGold;
  const tierBonus = 20 + tier * 7;
  const totalBaseGold = killGold + tierBonus;

  const repairCost = getUpgradeCostFor(UPGRADE_BY_ID.get('repair'), 0, tier);
  const warhornCost = getUpgradeCostFor(UPGRADE_BY_ID.get('warhorn'), 0, tier);
  const cataclysmCost = getUpgradeCostFor(UPGRADE_BY_ID.get('cataclysm'), 0, tier);
  const champHireCost = Math.round(250 * Math.pow(1.12, Math.max(0, tier - 1)));
  const archerHire12 = Math.round(40 * Math.pow(1.13, 11) * Math.pow(1.11, Math.max(0, tier - 1)));

  return {
    tier,
    cond: getConditionForTier(tier),
    spawns: +spawns.toFixed(1),
    bosses,
    hpScale: +hpScale.toFixed(2),
    dmgScale: +dmgScale.toFixed(2),
    totalHp: Math.round(totalHp),
    killGold: Math.round(killGold),
    totalBaseGold: Math.round(totalBaseGold),
    repairPct: +((repairCost / totalBaseGold) * 100).toFixed(1),
    warhornPct: tier >= 10 ? +((warhornCost / totalBaseGold) * 100).toFixed(1) : null,
    cataclysmPct: tier >= 25 ? +((cataclysmCost / totalBaseGold) * 100).toFixed(1) : null,
    champHirePct: +((champHireCost / totalBaseGold) * 100).toFixed(1),
    archerHirePct: +((archerHire12 / totalBaseGold) * 100).toFixed(1),
  };
}

function estimateTreasuryPayback(tier, currentLvl, isHardcore = false) {
  const def = UPGRADE_BY_ID.get('treasury');
  const cost = getUpgradeCostFor(def, currentLvl, tier);
  const eco = estimateTierEconomy(tier, isHardcore);
  const deltaKillMult = getTreasuryGoldMult(currentLvl + 1) - getTreasuryGoldMult(currentLvl);
  const deltaTierBonus = getTreasuryTierBonus(currentLvl + 1) - getTreasuryTierBonus(currentLvl);
  const extraGoldPerTier = eco.killGold * deltaKillMult + deltaTierBonus;
  return {
    tier,
    nextLvl: currentLvl + 1,
    cost,
    extraGoldPerTier: Math.round(extraGoldPerTier),
    paybackTiers: +(cost / Math.max(1, extraGoldPerTier)).toFixed(2),
  };
}

export function runMathAudit() {
  const elasticityTable = UPGRADE_ELASTICITIES.map((row) => {
    const def = UPGRADE_BY_ID.get(row.id);
    return {
      id: row.id,
      unlockTier: def.unlockTier || 1,
      baseCost: def.baseCost,
      costScale: def.costScale,
      powerMult: row.power,
      elasticity: +alpha(row.power, def.costScale).toFixed(4),
      note: row.note,
    };
  }).sort((a, b) => b.elasticity - a.elasticity);

  const clusterTable = CLUSTERS.map((c) => {
    const sumAlpha =
      c.custom != null
        ? c.custom
        : c.ids.reduce((acc, id) => {
            const row = UPGRADE_ELASTICITIES.find((r) => r.id === id);
            const def = UPGRADE_BY_ID.get(id);
            return acc + alpha(row.power, def.costScale);
          }, 0);
    return {
      cluster: c.name,
      sumAlpha: +sumAlpha.toFixed(4),
      vsHpNoTreas: +(sumAlpha / breakEvenHpNoTreas).toFixed(3),
      vsHpWithTreas: +(sumAlpha / breakEvenHpWithTreas).toFixed(3),
      outscalesNoTreas: sumAlpha > breakEvenHpNoTreas,
      outscalesWithTreas: sumAlpha > breakEvenHpWithTreas,
    };
  });

  const sampleTiers = [1, 5, 8, 10, 15, 20, 25, 30, 40, 50];
  const standardCurve = sampleTiers.map((t) => estimateTierEconomy(t, false));
  const hardcoreCurve = sampleTiers.map((t) => estimateTierEconomy(t, true));

  const treasuryPaybacks = [
    estimateTreasuryPayback(2, 0, false),
    estimateTreasuryPayback(5, 1, false),
    estimateTreasuryPayback(10, 2, false),
    estimateTreasuryPayback(15, 3, false),
    estimateTreasuryPayback(20, 4, false),
    estimateTreasuryPayback(25, 5, false),
  ];

  // Check Masons heal %/sec & Aegis DR milestones
  const sustainChecks = [1, 3, 5, 8, 10, 15].map((lvl) => ({
    rank: lvl,
    masonsHealPctPerSec: +getMasonsHealPctPerSec(lvl).toFixed(1),
    aegisDrPct: Math.round((1 - getAegisDamageMult(lvl)) * 100),
    aegisHpMult: +getAegisHpMult(lvl).toFixed(2),
    fortifyHpMult: +getWallFortifyMult(lvl).toFixed(2),
  }));

  return {
    thresholds: {
      endlessHpRate: ENDLESS_HP,
      endlessHpDeepRate: +ENDLESS_HP_DEEP.toFixed(4),
      endlessDmgRate: ENDLESS_DMG,
      endlessGoldRate: ENDLESS_GOLD,
      treasuryElasticity: +treasAlpha.toFixed(4),
      breakEvenHpNoTreas: +breakEvenHpNoTreas.toFixed(4),
      breakEvenHpDeep: +breakEvenHpDeep.toFixed(4),
      breakEvenHpWithTreas: +breakEvenHpWithTreas.toFixed(4),
      breakEvenDmgNoTreas: +breakEvenDmgNoTreas.toFixed(4),
      breakEvenDmgWithTreas: +breakEvenDmgWithTreas.toFixed(4),
    },
    elasticityTable,
    clusterTable,
    standardCurve,
    hardcoreCurve,
    treasuryPaybacks,
    sustainChecks,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const res = runMathAudit();
  console.log('\n=== ENDLESS SCALING THRESHOLDS ===');
  console.table([res.thresholds]);
  console.log('\n=== UPGRADE POWER-PER-GOLD ELASTICITY ===');
  console.table(res.elasticityTable.map(({ id, unlockTier, baseCost, costScale, powerMult, elasticity }) => ({
    id, unlockTier, baseCost, costScale, powerMult, elasticity,
  })));
  console.log('\n=== SYNERGY CLUSTERS vs ENDLESS HP SCALING ===');
  console.table(res.clusterTable);
  console.log('\n=== STANDARD ECONOMY & CONSUMABLE/HIRE COST (% OF 1 TIER BASE GOLD) ===');
  console.table(res.standardCurve);
  console.log('\n=== HARDCORE ECONOMY & CONSUMABLE/HIRE COST (% OF 1 TIER BASE GOLD) ===');
  console.table(res.hardcoreCurve);
  console.log('\n=== TREASURY PAYBACK HORIZON (STANDARD, AT ZERO-MULTIPLIER BASELINE) ===');
  console.table(res.treasuryPaybacks);
  console.log('\n=== SUSTAIN MILESTONES (MASONS / AEGIS / FORTIFY) ===');
  console.table(res.sustainChecks);
}
