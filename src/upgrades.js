import { ABILITY_BASE, formatCompact, formatMult } from './constants.js';

export const PERFECT_OVERDRAW_RANK = 5;

// Single source of truth for upgrade scaling math (shared by Armory descriptions and combat simulation)
export const getBowDamageMult = (lvl) => Math.pow(1.22, lvl);
export const getBowBaseSpeed = (lvl) => 740 + lvl * 48;
export const getBowChargeRate = (lvl) => 1.15 + lvl * 0.14;
export const getBowShotCount = (lvl) => (lvl >= 7 ? 4 : lvl >= 6 ? 3 : lvl >= 5 ? 2 : 1);
export const hasBowFireArrows = (lvl) => lvl >= 4;

export const getHeadshotMult = (lvl) => 2.2 * Math.pow(1.15, lvl);
export const getOverdrawWindow = (lvl) => 0.45 + Math.min(0.8, lvl * 0.08);
export const getComboBountyBonus = (lvl) => lvl * 0.08;

export const getWallFortifyMult = (lvl) => Math.pow(1.18, lvl);

export const getMoatSlowPct = (lvl) => (lvl <= 0 ? 0 : Math.min(70, 28 + lvl * 12));
export const getMoatBaseDps = (lvl) => (lvl <= 0 ? 0 : 12 * Math.pow(1.28, lvl - 1));
export const getMoatWidth = (lvl) => (lvl <= 0 ? 0 : Math.min(340, 100 + lvl * 24));

export const getGateSpikesBaseDmg = (lvl) => (lvl <= 0 ? 0 : 32 * Math.pow(1.28, lvl - 1));

export const getBrazierFireMult = (lvl) => Math.pow(1.2, lvl);
export const getBrazierTarDurationBonus = (lvl) => Math.min(12, lvl * 2.5);

export const getBelltowerHealCutPct = (lvl) => (lvl <= 0 ? 0 : Math.min(95, 25 + lvl * 15));
export const getBelltowerBaseDmg = (lvl) => (lvl <= 0 ? 0 : 45 * Math.pow(1.24, lvl - 1));
export const getBelltowerSlowDuration = (lvl) => Math.min(4.0, 1.8 + lvl * 0.28);
export const getBelltowerCooldown = (lvl) => Math.max(3.6, 7.2 - lvl * 0.45);

export const getTreasuryGoldMult = (lvl) => Math.pow(1.14, lvl);
export const getTreasuryTierBonus = (lvl) => (lvl > 0 ? Math.round(40 * Math.pow(1.2, lvl - 1) * lvl) : 0);

export const getTowerArcherRankMult = (lvl) => Math.pow(1.18, lvl);
export const getTowerArcherBaseHp = (lvl) => 75 + lvl * 18;
export const getTowerArcherCooldown = (lvl) => Math.max(0.75, 1.85 - Math.min(0.95, lvl * 0.08));

export const getMaxChampions = (lvl) => (lvl >= 10 ? 2 : lvl >= 6 ? 1 : 0);
export const getPikemanRankMult = (lvl) =>
  Math.pow(1.18, Math.max(0, Math.min(8, lvl) - 1)) * Math.pow(1.28, Math.max(0, lvl - 8));

export const getAbilityPowerMult = (lvl) => Math.pow(1.25, lvl);
export const getAbilityCooldown = (baseCooldown, lvl) => 0.5 + (baseCooldown - 0.5) * Math.pow(0.88, lvl);
export const getCatapultBoulderCount = (lvl) => Math.min(4, 1 + Math.floor(lvl / 4));

export const getBallistaBaseDmg = (lvl) => (lvl <= 0 ? 0 : 95 * Math.pow(1.25, lvl - 1));
export const getBallistaCooldown = (lvl) => Math.max(2.6, 6.4 - lvl * 0.45);
export const getBallistaPierce = (lvl) => Math.min(8, 2 + Math.floor(lvl / 2));

export const getMortarBaseDmg = (lvl) => (lvl <= 0 ? 0 : 95 * Math.pow(1.25, lvl - 1));
export const getMortarCooldown = (lvl) => Math.max(3.4, 7.6 - lvl * 0.55);
export const getMortarRadius = (lvl) => Math.min(165, 85 + lvl * 12);

export const getMasonsRepairDelay = (lvl) => 0.5 + 2.5 * Math.pow(0.86, lvl);
export const getMasonsHealPctPerSec = (lvl) => (lvl <= 0 ? 0 : lvl * 1.4 * Math.pow(1.06, lvl - 1));
export const getMasonsTickInterval = (lvl) => Math.max(0.25, Math.pow(0.92, Math.max(0, lvl - 1)));

export const getVeteranMult = (lvl) => Math.pow(1.14, lvl);

export const getSunfireBeamCount = (lvl) => Math.min(3, lvl);
export const getSunfireBaseDps = (lvl) => (lvl <= 0 ? 0 : 110 * Math.pow(1.3, lvl - 1));

export const getAegisDamageMult = (lvl) => (lvl <= 0 ? 1.0 : Math.max(0.25, 0.7 * Math.pow(0.85, lvl - 1)));
export const getAegisHpMult = (lvl) => Math.pow(1.15, lvl);
export const getAegisShockBaseDmg = (lvl) => (lvl <= 0 ? 0 : 55 * Math.pow(1.28, lvl - 1));

export const UPGRADE_DEFS = [
  {
    id: 'bowPower',
    name: 'Warbow Draw',
    category: 'offense',
    baseCost: 65,
    costScale: 1.48,
    desc: (lvl) => {
      if (lvl === 0) {
        return '×1.22 compounding arrow dmg per rank. Unlocks Fire (4), Twin (5), Triple (6), Quad Volley (7)!';
      }
      const milestones = {
        1: 'Next: ×1.22 dmg & faster draw',
        2: 'Next: ×1.22 dmg & faster draw',
        3: 'Next: ×1.22 dmg + Flaming broadheads',
        4: 'Next: ×1.22 dmg + Twin Shot (2 arrows)',
        5: 'Next: ×1.22 dmg + Triple Fan',
        6: 'Next: ×1.22 dmg + Quad Fire-Arrows!',
      };
      const mult = formatMult(getBowDamageMult(lvl));
      const perks = `×${mult} dmg${lvl >= 7 ? ', Quad Fire-Arrows' : lvl >= 6 ? ', Triple Fan' : lvl >= 5 ? ', Twin Shot' : lvl >= 4 ? ', Fire Arrows' : ''}`;
      return `Active: ${perks}. ${milestones[lvl] || 'Next: ×1.22 compounding arrow dmg.'}`;
    },
  },
  {
    id: 'sharpshooter',
    name: "Sharpshooter's Eye",
    category: 'offense',
    unlockTier: 3,
    baseCost: 115,
    costScale: 1.65,
    desc: (lvl) => {
      const curHs = formatMult(getHeadshotMult(lvl));
      const nextHs = formatMult(getHeadshotMult(lvl + 1));
      const bountyPct = Math.round(getComboBountyBonus(lvl) * 100);
      if (lvl === 0) {
        return `×1.15 compounding Headshots (${curHs}× → ${nextHs}×), wider Overdraw window, +8% Combo bounty. Rank ${PERFECT_OVERDRAW_RANK} unlocks Guaranteed Perfect Overdraw!`;
      }
      if (lvl === PERFECT_OVERDRAW_RANK - 1) {
        return `Active: ${curHs}× Headshots, +${bountyPct}% Combo bounty. Next: Guaranteed Perfect Overdraw on every full draw!`;
      }
      if (lvl >= PERFECT_OVERDRAW_RANK) {
        return `Active: ${curHs}× Headshots, Perfect Overdraw, +${bountyPct}% Combo bounty. Next: ×1.15 compounding Headshots (${nextHs}×).`;
      }
      return `Active: ${curHs}× Headshots, +${bountyPct}% Combo bounty. Next: ×1.15 Headshots (${nextHs}×) & wider Overdraw (Perfect Overdraw at Rank ${PERFECT_OVERDRAW_RANK}).`;
    },
  },
  {
    id: 'wallFortify',
    name: 'Fortify Keep',
    category: 'castle',
    baseCost: 80,
    costScale: 1.52,
    desc: (lvl) =>
      `×1.18 compounding Max Wall HP per rank (now ×${formatMult(getWallFortifyMult(lvl))}), restores the added HP immediately.`,
  },
  {
    id: 'moat',
    name: 'Spiked Moat',
    category: 'castle',
    unlockTier: 6,
    baseCost: 110,
    costScale: 1.6,
    desc: (lvl) => {
      const nextSlow = getMoatSlowPct(lvl + 1);
      const nextDps = formatCompact(Math.round(getMoatBaseDps(lvl + 1)));
      const widens = lvl < 10 ? ' & widens moat' : '';
      return lvl === 0
        ? `Dig a spiked moat before the gate — slows ground troops (${nextSlow}%), deals ${nextDps} base DPS, and widens each rank.`
        : `Active: ${getMoatSlowPct(lvl)}% slow, ${formatCompact(Math.round(getMoatBaseDps(lvl)))} base DPS. Next: ×1.28 compounding DPS (${nextDps})${widens}.`;
    },
  },
  {
    id: 'gateSpikes',
    name: 'Iron Gate Spikes',
    category: 'castle',
    unlockTier: 3,
    baseCost: 95,
    costScale: 1.58,
    desc: (lvl) => {
      const nextDmg = formatCompact(Math.round(getGateSpikesBaseDmg(lvl + 1)));
      return lvl === 0
        ? `Bolt iron spikes to your wall — deals ${nextDmg} thorns damage when enemies strike your gate.`
        : `Active: ${formatCompact(Math.round(getGateSpikesBaseDmg(lvl)))} base thorns. Next: ×1.28 compounding thorns (${nextDmg}).`;
    },
  },
  {
    id: 'brazier',
    name: 'Flaming Braziers',
    category: 'castle',
    unlockTier: 7,
    baseCost: 145,
    costScale: 1.65,
    desc: (lvl) => {
      if (lvl === 0) {
        return 'Mount fire braziers — ignites Tower Archers and boosts ALL fire weapons (Archers, Fire Arrows, Mortar, Tar & Volley) ×1.20/rank + longer Tar.';
      }
      const mult = formatMult(getBrazierFireMult(lvl));
      const tarSec = getBrazierTarDurationBonus(lvl).toFixed(1).replace('.0', '');
      return `Active: ×${mult} fire dmg (Archers, Bow, Mortar, Tar & Volley), Tar +${tarSec}s. Next: ×1.20 compounding fire dmg.`;
    },
  },
  {
    id: 'belltower',
    name: 'Dread Belltower',
    category: 'castle',
    unlockTier: 10,
    baseCost: 450,
    costScale: 1.65,
    desc: (lvl) => {
      if (lvl === 0) {
        return 'Counters War Drummers: cuts enemy drum healing (-40%), strips rally haste, and tolls a battlefield-wide Dread slow & sonic pulse.';
      }
      const curCut = getBelltowerHealCutPct(lvl);
      const nextCut = getBelltowerHealCutPct(lvl + 1);
      const dmg = formatCompact(Math.round(getBelltowerBaseDmg(lvl)));
      const nextHeal = curCut >= 95 ? 'max -95% heal' : `-${nextCut}% heal`;
      return `Active: -${curCut}% drum heal, strips rally, ${dmg} base toll dmg (2.5× vs Drummers). Next: ${nextHeal} & ×1.24 toll dmg.`;
    },
  },
  {
    id: 'treasury',
    name: 'Royal Treasury',
    category: 'castle',
    unlockTier: 2,
    baseCost: 150,
    costScale: 1.72,
    desc: (lvl) =>
      `Gilded vault: ×${formatMult(getTreasuryGoldMult(lvl + 1))} compounding kill gold${lvl > 0 ? ` (now ×${formatMult(getTreasuryGoldMult(lvl))})` : ''} & scaling Tier bounty.`,
  },
  {
    id: 'towerArchers',
    name: 'Tower Archers',
    category: 'castle',
    baseCost: 90,
    costScale: 1.58,
    desc: (lvl) =>
      `Training Rank ${lvl}: permanently boosts ALL archers' dmg (×${formatMult(getTowerArcherRankMult(lvl))}), HP & fire rate. Hire or replace up to 12 archers below!`,
  },
  {
    id: 'barracks',
    name: 'Gate Pikemen',
    category: 'castle',
    baseCost: 95,
    costScale: 1.55,
    desc: (lvl) => {
      if (lvl < 5) {
        return `Training Rank ${lvl}: permanently boosts ALL pikemen (×${formatMult(getPikemanRankMult(lvl))} HP & dmg). Rank 6 unlocks Royal Champion hiring!`;
      }
      if (lvl === 5) {
        return 'Next (Rank 6): Unlocks hiring a towering ROYAL CHAMPION (8× HP, AoE cleave, 65% armor)!';
      }
      const champs = getMaxChampions(lvl);
      return `Training Rank ${lvl}: boosts all pikemen & up to ${champs} Champion${champs > 1 ? 's' : ''} (×${formatMult(getPikemanRankMult(lvl))}).`;
    },
  },
  {
    id: 'abilities',
    name: 'Siege Craft',
    category: 'offense',
    unlockTier: 7,
    baseCost: 105,
    costScale: 1.6,
    desc: (lvl) => {
      const cd = (l) => getAbilityCooldown(ABILITY_BASE.volley.cooldown, l).toFixed(1);
      const boulders = getCatapultBoulderCount(lvl);
      return lvl === 0
        ? `×1.25 compounding power to Volley, Tar, Catapult & Gate Slam + shorter CDs, more arrows/boulders & wider AoE (Volley ${cd(0)}s → ${cd(1)}s).`
        : `Active: ×${formatMult(getAbilityPowerMult(lvl))} power, Volley ${cd(lvl)}s CD, ${boulders} Catapult boulder${boulders > 1 ? 's' : ''}. Next: ×1.25 power & ${cd(lvl + 1)}s CD.`;
    },
  },
  {
    id: 'ballista',
    name: 'Castle Ballista',
    category: 'offense',
    unlockTier: 8,
    baseCost: 135,
    costScale: 1.6,
    desc: (lvl) =>
      lvl === 0
        ? 'Mount a heavy turret firing piercing bolts with 1.5× siege/boss damage.'
        : `Rank ${lvl} (${formatCompact(Math.round(getBallistaBaseDmg(lvl)))} base dmg): next rank multiplies bolt dmg ×1.25.`,
  },
  {
    id: 'mortar',
    name: 'Greek Fire Mortar',
    category: 'offense',
    unlockTier: 15,
    baseCost: 520,
    costScale: 1.6,
    desc: (lvl) =>
      lvl === 0
        ? 'Auto-lob explosive Greek Fire bombs onto the densest enemy cluster (boosted by Flaming Braziers).'
        : `Rank ${lvl} (${formatCompact(Math.round(getMortarBaseDmg(lvl)))} base AoE): next rank multiplies bomb dmg ×1.25.`,
  },
  {
    id: 'masons',
    name: 'Royal Masons',
    category: 'castle',
    unlockTier: 5,
    baseCost: 85,
    costScale: 1.65,
    desc: (lvl) => {
      const delay = (l) => getMasonsRepairDelay(l).toFixed(1);
      const rate = (l) => getMasonsHealPctPerSec(l).toFixed(1);
      return lvl === 0
        ? `Repairs ${rate(1)}% Max HP/sec (${delay(1)}s after hits); higher ranks heal faster & recover sooner!`
        : `Active: ${rate(lvl)}% HP/sec (${delay(lvl)}s delay). Next: ${rate(lvl + 1)}% HP/sec (${delay(lvl + 1)}s delay).`;
    },
  },
  {
    id: 'veteran',
    name: 'Veteran Mastery',
    category: 'offense',
    unlockTier: 18,
    baseCost: 900,
    costScale: 1.65,
    desc: (lvl) =>
      `Compounding mastery (Rank ${lvl}): ×${formatMult(getVeteranMult(lvl))} dmg to ALL weapons, turrets, moat, spikes & abilities.`,
  },
  {
    id: 'warhorn',
    name: 'Warhorn Surge',
    category: 'relics',
    unlockTier: 10,
    baseCost: 300,
    costScale: 1.0,
    isConsumable: true,
    combatOnly: true,
    desc: () => 'Instantly resets all Siege Power cooldowns and boosts defender fire rate +40% for 15s (combat only).',
  },
  {
    id: 'repair',
    name: 'Patch Wall',
    category: 'relics',
    baseCost: 55,
    costScale: 1.0,
    isConsumable: true,
    desc: () => 'Immediately restores 25% of Max Castle Wall HP (minimum 140 HP).',
  },
  {
    id: 'healDefenders',
    name: 'Healing Ward',
    category: 'relics',
    baseCost: 35,
    costScale: 1.0,
    isConsumable: true,
    desc: () => 'Magic healing pulse: immediately restores 50% of Max HP to all living Pikemen, Champions & Tower Archers.',
  },
  {
    id: 'sunfire',
    name: 'Sunfire Obelisk',
    category: 'relics',
    unlockTier: 22,
    baseCost: 2200,
    costScale: 1.65,
    isLegendary: true,
    desc: (lvl) =>
      lvl === 0
        ? 'Legendary Relic: Mounts a Sunfire Obelisk that sears high-HP & armored foes with an armor-piercing beam.'
        : lvl === 1
          ? 'Rank 1: Single beam. Next: TWIN BEAMS + ×1.30 compounding DPS!'
          : lvl === 2
            ? 'Rank 2: Twin beams. Next: TRIPLE BEAMS + ×1.30 compounding DPS!'
            : `Rank ${lvl}: Triple beams (${formatCompact(Math.round(getSunfireBaseDps(lvl)))} base DPS/beam). Next: ×1.30 compounding DPS!`,
  },
  {
    id: 'aegis',
    name: 'Aegis Citadel Ward',
    category: 'relics',
    unlockTier: 20,
    baseCost: 2800,
    costScale: 1.75,
    isLegendary: true,
    desc: (lvl) => {
      const dr = (l) => Math.round((1 - getAegisDamageMult(l)) * 100);
      if (lvl === 0) {
        return 'Legendary Relic: -30% all dmg taken, ×1.15 Max Wall HP (+350), and shocks wall attackers with lightning.';
      }
      const shock = formatCompact(Math.round(getAegisShockBaseDmg(lvl)));
      return `Active: -${dr(lvl)}% dmg taken, ×${formatMult(getAegisHpMult(lvl))} HP, ${shock} base shock. Next: -${dr(lvl + 1)}% dmg, ×1.15 HP, ×1.28 shock!`;
    },
  },
  {
    id: 'cataclysm',
    name: 'Rain of Ruin',
    category: 'relics',
    unlockTier: 25,
    baseCost: 1500,
    costScale: 1.0,
    isConsumable: true,
    combatOnly: true,
    isLegendary: true,
    desc: () =>
      'Legendary Barrage: Instantly carpet-bombs the entire battlefield with 18 blazing boulders & fire-bolts (scales with Siege Craft & Braziers; combat only).',
  },
];

export const UPGRADE_BY_ID = new Map(UPGRADE_DEFS.map((u) => [u.id, u]));

export function createInitialUpgrades() {
  const map = {};
  for (const def of UPGRADE_DEFS) {
    map[def.id] = 0;
  }
  return map;
}

export function getUpgradeCostFor(def, lvl, tier) {
  if (!def) return Infinity;
  if (def.isConsumable) {
    const tiersSinceUnlock = Math.max(0, tier - (def.unlockTier || 1));
    return Math.round(def.baseCost * Math.pow(1.1, tiersSinceUnlock));
  }
  return Math.round(def.baseCost * Math.pow(def.costScale, lvl));
}

export function getUpgradeSellValueFor(def, lvl) {
  if (!def || def.isConsumable || lvl <= 0) return 0;
  const prevCost = Math.round(def.baseCost * Math.pow(def.costScale, lvl - 1));
  return Math.round(prevCost * 0.75);
}
