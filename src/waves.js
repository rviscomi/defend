// Continuous Endless Siege director: smooth enemy escalation, rotating conditions, and milestone bosses.
import { TIER_DURATION } from './constants.js';

const CONDITION_ROTATION = ['calm', 'headwind', 'calm', 'ironRain', 'tailwind', 'bloodMoon'];

// Smooth enemy roster introduction by Siege Tier (each tier = TIER_DURATION seconds)
const ROSTER = [
  { type: 'footman', minTier: 1, weight: (t) => Math.max(8, 30 - t * 0.8) },
  { type: 'shieldbearer', minTier: 2, weight: (t) => 10 + Math.min(14, (t - 2) * 1.1) },
  { type: 'archer', minTier: 2, weight: (t) => 8 + Math.min(12, (t - 2) * 0.9) },
  { type: 'sapper', minTier: 3, weight: (t) => 7 + Math.min(12, (t - 3) * 0.9) },
  { type: 'climber', minTier: 4, weight: (t) => 7 + Math.min(11, (t - 4) * 0.8) },
  { type: 'ram', minTier: 5, weight: (t) => 3 + Math.min(5, (t - 5) * 0.3), maxAlive: (t) => Math.min(5, 1 + Math.floor(t / 5)) },
  { type: 'catapult', minTier: 6, weight: (t) => 2.8 + Math.min(4.5, (t - 6) * 0.25), maxAlive: (t) => Math.min(4, 1 + Math.floor(t / 6)) },
  { type: 'drummer', minTier: 6, weight: (t) => 2.5 + Math.min(4, (t - 6) * 0.25), maxAlive: (t) => Math.min(5, 1 + Math.floor(t / 4)) },
  { type: 'lancer', minTier: 7, weight: (t) => 7 + Math.min(13, (t - 7) * 0.9) },
  { type: 'glider', minTier: 8, weight: (t) => 6 + Math.min(12, (t - 8) * 0.85) },
  { type: 'juggernaut', minTier: 8, weight: (t) => 4 + Math.min(12, (t - 8) * 0.85), maxAlive: (t) => Math.min(12, 2 + Math.floor(t / 2)) },
];

const TIER_MILESTONES = {
  2: 'Shieldbearers & Archers join the siege',
  3: 'Sappers rush the gate with powder kegs',
  4: 'Climbers grapple the battlements',
  5: 'Battering Rams & the Warlord arrive',
  6: 'Siege Catapults & War Drummers march',
  7: 'Armored Lancers charge the line',
  8: 'Sky Raiders & Iron Juggernauts descend',
};

export function getTierFromTime(elapsed) {
  return 1 + Math.floor(Math.max(0, elapsed) / TIER_DURATION);
}

export function getConditionForTier(tier) {
  if (tier < 4) return 'calm';
  const idx = (tier - 4) % CONDITION_ROTATION.length;
  return CONDITION_ROTATION[idx] || 'calm';
}

export function getTierSubtitle(tier) {
  if (TIER_MILESTONES[tier]) return TIER_MILESTONES[tier];
  if (tier >= 5 && (tier - 5) % 3 === 0) return 'A Warlord Boss joins the assault';
  return 'The legion grows stronger';
}

export function getSpawnInterval(elapsed, isHardcore) {
  // Smoothly tighten spawn cadence over time without abrupt wave cliffs
  const base = 1.48 / (1 + Math.max(0, elapsed) / 95);
  const diffMult = isHardcore ? 0.93 : 1.0;
  const jitter = 0.78 + Math.random() * 0.44;
  return Math.max(0.16, base * diffMult) * jitter;
}

export function getBossCountForTier(tier) {
  if (tier < 5 || (tier - 5) % 3 !== 0) return 0;
  return Math.min(4, 1 + Math.floor((tier - 5) / 9));
}

export function pickEnemyType(tier, aliveCounts = {}) {
  const safeTier = Math.max(1, tier);
  const eligible = [];
  let totalWeight = 0;

  for (const entry of ROSTER) {
    if (safeTier < entry.minTier) continue;
    if (entry.maxAlive && (aliveCounts[entry.type] || 0) >= entry.maxAlive(safeTier)) continue;
    const w = entry.weight(safeTier);
    if (w <= 0) continue;
    eligible.push({ type: entry.type, weight: w });
    totalWeight += w;
  }

  if (eligible.length === 0) return 'footman';
  let roll = Math.random() * totalWeight;
  for (const item of eligible) {
    roll -= item.weight;
    if (roll <= 0) return item.type;
  }
  return eligible[eligible.length - 1].type;
}
