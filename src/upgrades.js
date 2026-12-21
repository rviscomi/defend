import { ABILITY_BASE, formatCompact, formatMult } from './constants.js';

export const PERFECT_OVERDRAW_RANK = 5;
export const BRAZIER_MAX_RANK = 5;
export const TREASURY_MAX_RANK = 6;

// Single source of truth for upgrade scaling math (shared by Armory descriptions and combat simulation)
export const getBowDamageMult = (lvl) => Math.pow(1.2, lvl);
export const getBowBaseSpeed = (lvl) => 740 + lvl * 46;
export const getBowChargeRate = (lvl) => 1.15 + lvl * 0.14;
export const getBowShotCount = (lvl) => (lvl >= 8 ? 4 : lvl >= 6 ? 3 : lvl >= 5 ? 2 : 1);
export const hasBowFireArrows = (lvl) => lvl >= 4;

export const getHeadshotMult = (lvl) => 2.25 * Math.pow(1.17, lvl);
export const getOverdrawWindow = (lvl) => 0.45 + Math.min(0.8, lvl * 0.08);
export const getComboBountyBonus = (lvl) => Math.min(0.4, lvl * 0.08);

export const getWallFortifyMult = (lvl) => Math.pow(1.2, lvl);
export const getWallRangedDrPct = (lvl) => Math.min(40, lvl * 4);
export const getParapetShieldPct = (lvl) => Math.min(50, lvl * 6);

export const getMoatSlowPct = (lvl) => (lvl <= 0 ? 0 : Math.min(70, 30 + lvl * 10));
export const getMoatBaseDps = (lvl) => (lvl <= 0 ? 0 : 18 * Math.pow(1.28, lvl - 1));
export const getMoatWidth = (lvl) => (lvl <= 0 ? 0 : Math.min(340, 120 + lvl * 22));

export const getGateSpikesBaseDmg = (lvl) => (lvl <= 0 ? 0 : 42 * Math.pow(1.28, lvl - 1));

export const getBrazierFireMult = (lvl) => Math.pow(1.12, Math.min(BRAZIER_MAX_RANK, lvl));
export const getBrazierTarDurationBonus = (lvl) => Math.min(12.5, Math.min(BRAZIER_MAX_RANK, lvl) * 2.5);

export const getBelltowerHealCutPct = (lvl) => (lvl <= 0 ? 0 : Math.min(95, 25 + lvl * 15));
export const getBelltowerBaseDmg = (lvl) => (lvl <= 0 ? 0 : 65 * Math.pow(1.25, lvl - 1));
export const getBelltowerSlowDuration = (lvl) => Math.min(4.2, 2.0 + lvl * 0.28);
export const getBelltowerCooldown = (lvl) => Math.max(3.0, 6.2 - lvl * 0.45);
export const getBelltowerRangedStagger = (lvl) => (lvl <= 0 ? 0 : Math.min(2.8, 1.4 + lvl * 0.2));

export const getTreasuryGoldMult = (lvl) => Math.pow(1.09, Math.min(TREASURY_MAX_RANK, lvl));
export const getTreasuryTierBonus = (lvl) => {
  const c = Math.min(TREASURY_MAX_RANK, lvl);
  return c > 0 ? Math.round(30 * Math.pow(1.16, c - 1) * c) : 0;
};

export const getTowerArcherRankMult = (lvl) => Math.pow(1.18, lvl);
export const getTowerArcherBaseHp = (lvl) => 95 + lvl * 24;
export const getTowerArcherCooldown = (lvl) => Math.max(0.7, 1.55 - Math.min(0.85, lvl * 0.08));

export const getMaxChampions = (lvl) => (lvl >= 10 ? 2 : lvl >= 6 ? 1 : 0);
export const getPikemanRankMult = (lvl) =>
  Math.pow(1.25, Math.max(0, Math.min(8, lvl) - 1)) * Math.pow(1.32, Math.max(0, lvl - 8));

export const getAbilityPowerMult = (lvl) => Math.pow(1.23, lvl);
export const getAbilityCooldown = (baseCooldown, lvl) => {
  const floor = Math.max(4.5, baseCooldown * 0.35);
  return floor + (baseCooldown - floor) * Math.pow(0.9, lvl);
};
export const getCatapultBoulderCount = (lvl) => Math.min(4, 1 + Math.floor(lvl / 4));

export const getBallistaBaseDmg = (lvl) => (lvl <= 0 ? 0 : 145 * Math.pow(1.28, lvl - 1));
export const getBallistaCooldown = (lvl) => Math.max(1.6, 4.8 - lvl * 0.4);
export const getBallistaPierce = (lvl) => Math.min(8, 2 + Math.floor(lvl / 2));

export const getMortarBaseDmg = (lvl) => (lvl <= 0 ? 0 : 135 * Math.pow(1.28, lvl - 1));
export const getMortarCooldown = (lvl) => Math.max(2.2, 5.8 - lvl * 0.45);
export const getMortarRadius = (lvl) => Math.min(175, 95 + lvl * 12);

export const getMasonsRepairDelay = (lvl) => 0.6 + 2.4 * Math.pow(0.86, lvl);
export const getMasonsHealPctPerSec = (lvl) => (lvl <= 0 ? 0 : Math.min(18, lvl * 1.3 * Math.pow(1.04, lvl - 1)));
export const getMasonsTickInterval = (lvl) => Math.max(0.25, Math.pow(0.92, Math.max(0, lvl - 1)));

export const getVeteranMult = (lvl) => Math.pow(1.14, lvl);

export const getSunfireBeamCount = (lvl) => Math.min(3, lvl);
export const getSunfireBaseDps = (lvl) => (lvl <= 0 ? 0 : 260 * Math.pow(1.32, lvl - 1));

export const getAegisDamageMult = (lvl) => (lvl <= 0 ? 1.0 : Math.max(0.25, 0.7 * Math.pow(0.85, lvl - 1)));
export const getAegisHpMult = (lvl) => Math.pow(1.18, lvl);
export const getAegisShockBaseDmg = (lvl) => (lvl <= 0 ? 0 : 75 * Math.pow(1.28, lvl - 1));

export const UPGRADE_DEFS = [
  {
    id: 'bowPower',
    name: 'Warbow Draw',
    category: 'offense',
    baseCost: 75,
    costScale: 1.56,
    desc: (lvl) => {
      if (lvl === 0) {
        return '×1.20 compounding arrow dmg per rank. Unlocks Fire (4), Twin (5), Triple (6), Quad Volley (8)!';
      }
      const milestones = {
        1: 'Next: ×1.20 dmg & faster draw',
        2: 'Next: ×1.20 dmg & faster draw',
        3: 'Next: ×1.20 dmg + Flaming broadheads',
        4: 'Next: ×1.20 dmg + Twin Shot (2 arrows)',
        5: 'Next: ×1.20 dmg + Triple Fan',
        6: 'Next: ×1.20 dmg & faster draw',
        7: 'Next: ×1.20 dmg + Quad Fire-Arrows!',
      };
      const mult = formatMult(getBowDamageMult(lvl));
      const perks = `×${mult} dmg${lvl >= 8 ? ', Quad Fire-Arrows' : lvl >= 6 ? ', Triple Fan' : lvl >= 5 ? ', Twin Shot' : lvl >= 4 ? ', Fire Arrows' : ''}`;
      return `Active: ${perks}. ${milestones[lvl] || 'Next: ×1.20 compounding arrow dmg.'}`;
    },
  },
  {
    id: 'sharpshooter',
    name: "Sharpshooter's Eye",
    category: 'offense',
    unlockTier: 3,
    baseCost: 110,
    costScale: 1.62,
    desc: (lvl) => {
      const curHs = formatMult(getHeadshotMult(lvl));
      const nextHs = formatMult(getHeadshotMult(lvl + 1));
      const bountyPct = Math.round(getComboBountyBonus(lvl) * 100);
      if (lvl === 0) {
        return `×1.17 compounding Headshots (${curHs}× → ${nextHs}×), wider Overdraw window, +8% Combo gold (max +40%). Rank ${PERFECT_OVERDRAW_RANK} unlocks Guaranteed Perfect Overdraw!`;
      }
      if (lvl === PERFECT_OVERDRAW_RANK - 1) {
        return `Active: ${curHs}× Headshots, +${bountyPct}% Combo gold. Next: Guaranteed Perfect Overdraw on every full draw!`;
      }
      if (lvl >= PERFECT_OVERDRAW_RANK) {
        return `Active: ${curHs}× Headshots, Perfect Overdraw, +${bountyPct}% Combo gold. Next: ×1.17 compounding Headshots (${nextHs}×).`;
      }
      return `Active: ${curHs}× Headshots, +${bountyPct}% Combo gold. Next: ×1.17 Headshots (${nextHs}×) & wider Overdraw (Perfect Overdraw at Rank ${PERFECT_OVERDRAW_RANK}).`;
    },
  },
  {
    id: 'wallFortify',
    name: 'Fortify Keep',
    category: 'castle',
    baseCost: 80,
    costScale: 1.52,
    desc: (lvl) => {
      const rangedDr = getWallRangedDrPct(lvl);
      const parapetDr = getParapetShieldPct(lvl);
      return lvl === 0
        ? '×1.20 compounding Max Wall HP, restores added HP immediately, and fortifies battlements against enemy arrows & catapults.'
        : `Active: ×${formatMult(getWallFortifyMult(lvl))} Wall HP, -${rangedDr}% ranged wall dmg, -${parapetDr}% archer splash. Next: ×1.20 HP & stronger parapets.`;
    },
  },
  {
    id: 'moat',
    name: 'Spiked Moat',
    category: 'castle',
    unlockTier: 6,
    baseCost: 105,
    costScale: 1.56,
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
    baseCost: 90,
    costScale: 1.56,
    desc: (lvl) => {
      const nextDmg = formatCompact(Math.round(getGateSpikesBaseDmg(lvl + 1)));
      return lvl === 0
        ? `Bolt iron spikes to your wall — deals ${nextDmg} thorns damage (1.5× vs heavy siege) when enemies strike your gate.`
        : `Active: ${formatCompact(Math.round(getGateSpikesBaseDmg(lvl)))} base thorns (1.5× vs heavy). Next: ×1.28 compounding thorns (${nextDmg}).`;
    },
  },
  {
    id: 'brazier',
    name: 'Flaming Braziers',
    category: 'castle',
    unlockTier: 7,
    baseCost: 140,
    costScale: 1.65,
    maxLevel: BRAZIER_MAX_RANK,
    desc: (lvl) => {
      if (lvl === 0) {
        return `Mount fire braziers (Max Rank ${BRAZIER_MAX_RANK}) — ignites Tower Archers and boosts ALL fire weapons (Archers, Fire Arrows, Mortar, Sunfire, Tar & Volley) ×1.12/rank + longer Tar.`;
      }
      const mult = formatMult(getBrazierFireMult(lvl));
      const tarSec = getBrazierTarDurationBonus(lvl).toFixed(1).replace('.0', '');
      if (lvl >= BRAZIER_MAX_RANK) {
        return `Maxed: ×${mult} fire dmg (Archers, Bow, Mortar, Sunfire, Tar & Volley), Tar +${tarSec}s.`;
      }
      return `Active: ×${mult} fire dmg (Archers, Bow, Mortar, Sunfire, Tar & Volley), Tar +${tarSec}s. Next: ×1.12 fire dmg & +2.5s Tar.`;
    },
  },
  {
    id: 'belltower',
    name: 'Dread Belltower',
    category: 'castle',
    unlockTier: 6,
    baseCost: 165,
    costScale: 1.56,
    desc: (lvl) => {
      if (lvl === 0) {
        return 'Counters War Drummers & ranged siege: cuts drum healing (-40%), strips rally haste, staggers Archers & Catapults, and tolls a battlefield-wide Dread pulse.';
      }
      const curCut = getBelltowerHealCutPct(lvl);
      const nextCut = getBelltowerHealCutPct(lvl + 1);
      const dmg = formatCompact(Math.round(getBelltowerBaseDmg(lvl)));
      const nextHeal = curCut >= 95 ? 'max -95% heal' : `-${nextCut}% heal`;
      return `Active: -${curCut}% drum heal, staggers ranged siege, ${dmg} base toll dmg (2.5× Drummers, 2× Ranged). Next: ${nextHeal} & ×1.25 toll dmg.`;
    },
  },
  {
    id: 'treasury',
    name: 'Royal Treasury',
    category: 'castle',
    unlockTier: 2,
    baseCost: 160,
    costScale: 1.85,
    maxLevel: TREASURY_MAX_RANK,
    desc: (lvl) => {
      if (lvl >= TREASURY_MAX_RANK) {
        return `Maxed: ×${formatMult(getTreasuryGoldMult(lvl))} kill gold & +${formatCompact(getTreasuryTierBonus(lvl))}g Tier bounty.`;
      }
      return `Gilded vault (Max Rank ${TREASURY_MAX_RANK}): ×${formatMult(getTreasuryGoldMult(lvl + 1))} kill gold${lvl > 0 ? ` (now ×${formatMult(getTreasuryGoldMult(lvl))})` : ''} & scaling Tier bounty.`;
    },
  },
  {
    id: 'towerArchers',
    name: 'Tower Archers',
    category: 'castle',
    baseCost: 85,
    costScale: 1.58,
    desc: (lvl) =>
      `Training Rank ${lvl}: permanently boosts ALL archers' dmg (×${formatMult(getTowerArcherRankMult(lvl))}), HP & fire rate. Hire or replace up to 12 archers below!`,
  },
  {
    id: 'barracks',
    name: 'Gate Pikemen',
    category: 'castle',
    baseCost: 85,
    costScale: 1.54,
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
    baseCost: 110,
    costScale: 1.62,
    desc: (lvl) => {
      const cd = (l) => getAbilityCooldown(ABILITY_BASE.volley.cooldown, l).toFixed(1);
      const boulders = getCatapultBoulderCount(lvl);
      return lvl === 0
        ? `×1.23 compounding power to Volley, Tar, Catapult & Gate Slam + shorter CDs, more arrows/boulders & wider AoE (Volley ${cd(0)}s → ${cd(1)}s).`
        : `Active: ×${formatMult(getAbilityPowerMult(lvl))} power, Volley ${cd(lvl)}s CD, ${boulders} Catapult boulder${boulders > 1 ? 's' : ''}. Next: ×1.23 power & ${cd(lvl + 1)}s CD.`;
    },
  },
  {
    id: 'ballista',
    name: 'Castle Ballista',
    category: 'offense',
    unlockTier: 8,
    baseCost: 130,
    costScale: 1.56,
    desc: (lvl) =>
      lvl === 0
        ? 'Mount a rapid counter-siege turret firing piercing bolts with 2.2× heavy/siege damage (shatters shields & armor).'
        : `Rank ${lvl} (${formatCompact(Math.round(getBallistaBaseDmg(lvl)))} base dmg, ${getBallistaCooldown(lvl).toFixed(1)}s CD): next rank multiplies bolt dmg ×1.28.`,
  },
  {
    id: 'mortar',
    name: 'Greek Fire Mortar',
    category: 'offense',
    unlockTier: 15,
    baseCost: 420,
    costScale: 1.56,
    desc: (lvl) =>
      lvl === 0
        ? 'Auto-lob rapid explosive Greek Fire bombs onto the densest enemy cluster (boosted by Flaming Braziers).'
        : `Rank ${lvl} (${formatCompact(Math.round(getMortarBaseDmg(lvl)))} base AoE, ${getMortarCooldown(lvl).toFixed(1)}s CD): next rank multiplies bomb dmg ×1.28.`,
  },
  {
    id: 'masons',
    name: 'Royal Masons',
    category: 'castle',
    unlockTier: 5,
    baseCost: 85,
    costScale: 1.62,
    desc: (lvl) => {
      const delay = (l) => getMasonsRepairDelay(l).toFixed(1);
      const rate = (l) => getMasonsHealPctPerSec(l).toFixed(1);
      return lvl === 0
        ? `Repairs ${rate(1)}% Max HP/sec (${delay(1)}s after hits); higher ranks heal faster (up to 18%/s) & recover sooner!`
        : `Active: ${rate(lvl)}% HP/sec (${delay(lvl)}s delay). Next: ${rate(lvl + 1)}% HP/sec (${delay(lvl + 1)}s delay).`;
    },
  },
  {
    id: 'veteran',
    name: 'Veteran Mastery',
    category: 'offense',
    unlockTier: 18,
    baseCost: 750,
    costScale: 1.68,
    desc: (lvl) =>
      `Compounding mastery (Rank ${lvl}): ×${formatMult(getVeteranMult(lvl))} dmg to ALL weapons, turrets, moat, spikes & abilities.`,
  },
  {
    id: 'warhorn',
    name: 'Warhorn Surge',
    category: 'relics',
    unlockTier: 10,
    baseCost: 280,
    costScale: 1.0,
    consumableTierScale: 1.14,
    consumableUseScale: 1.35,
    isConsumable: true,
    combatOnly: true,
    desc: () => 'Shaves 40% off Siege Power cooldowns and boosts defender fire rate +40% & ability recharge 2.5× for 15s (price rises per use).',
  },
  {
    id: 'repair',
    name: 'Patch Wall',
    category: 'relics',
    baseCost: 55,
    costScale: 1.0,
    consumableTierScale: 1.14,
    consumableUseScale: 1.22,
    isConsumable: true,
    desc: () => 'Immediately restores 25% of Max Castle Wall HP (minimum 140 HP; price rises per use).',
  },
  {
    id: 'healDefenders',
    name: 'Healing Ward',
    category: 'relics',
    baseCost: 35,
    costScale: 1.0,
    consumableTierScale: 1.14,
    consumableUseScale: 1.22,
    isConsumable: true,
    desc: () => 'Magic healing pulse: immediately restores 50% of Max HP to all living Pikemen, Champions & Tower Archers (price rises per use).',
  },
  {
    id: 'sunfire',
    name: 'Sunfire Obelisk',
    category: 'relics',
    unlockTier: 22,
    baseCost: 1500,
    costScale: 1.56,
    isLegendary: true,
    desc: (lvl) =>
      lvl === 0
        ? 'Legendary Relic: Mounts a Sunfire Obelisk that sears high-HP & armored foes with an armor-piercing solar beam (boosted by Braziers).'
        : lvl === 1
          ? 'Rank 1: Single beam. Next: TWIN BEAMS + ×1.32 compounding DPS!'
          : lvl === 2
            ? 'Rank 2: Twin beams. Next: TRIPLE BEAMS + ×1.32 compounding DPS!'
            : `Rank ${lvl}: Triple beams (${formatCompact(Math.round(getSunfireBaseDps(lvl)))} base DPS/beam). Next: ×1.32 compounding DPS!`,
  },
  {
    id: 'aegis',
    name: 'Aegis Citadel Ward',
    category: 'relics',
    unlockTier: 20,
    baseCost: 2200,
    costScale: 1.68,
    isLegendary: true,
    desc: (lvl) => {
      const dr = (l) => Math.round((1 - getAegisDamageMult(l)) * 100);
      if (lvl === 0) {
        return 'Legendary Relic: -30% all dmg taken, ×1.18 Max Wall HP (+350), and shocks wall attackers with lightning.';
      }
      const shock = formatCompact(Math.round(getAegisShockBaseDmg(lvl)));
      return `Active: -${dr(lvl)}% dmg taken, ×${formatMult(getAegisHpMult(lvl))} HP, ${shock} base shock. Next: -${dr(lvl + 1)}% dmg, ×1.18 HP, ×1.28 shock!`;
    },
  },
  {
    id: 'cataclysm',
    name: 'Rain of Ruin',
    category: 'relics',
    unlockTier: 25,
    baseCost: 1400,
    costScale: 1.0,
    consumableTierScale: 1.15,
    consumableUseScale: 1.4,
    isConsumable: true,
    combatOnly: true,
    isLegendary: true,
    desc: () =>
      'Legendary Barrage: Instantly carpet-bombs the entire battlefield with 18 blazing boulders & fire-bolts (scales with Siege Craft & Braziers; price rises per use).',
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

export function getUpgradeCostFor(def, lvl, tier, uses = 0) {
  if (!def) return Infinity;
  if (def.isConsumable) {
    const tiersSinceUnlock = Math.max(0, tier - (def.unlockTier || 1));
    const tierScale = def.consumableTierScale || 1.14;
    const useScale = def.consumableUseScale || 1.25;
    return Math.round(def.baseCost * Math.pow(tierScale, tiersSinceUnlock) * Math.pow(useScale, Math.max(0, uses)));
  }
  if (def.maxLevel && lvl >= def.maxLevel) return Infinity;
  return Math.round(def.baseCost * Math.pow(def.costScale, lvl));
}

export function getUpgradeSellValueFor(def, lvl) {
  if (!def || def.isConsumable || lvl <= 0) return 0;
  const prevCost = Math.round(def.baseCost * Math.pow(def.costScale, lvl - 1));
  return Math.round(prevCost * 0.75);
}
