// World coordinate system: logical 1200 x 650 (scaled responsively to canvas)
export const WORLD_W = 1200;
export const RIGHT_BARRIER_X = WORLD_W - 24; // Hard right-edge clamp so knocked/flung enemies stay targetable
export const WORLD_H = 650;
export const GROUND_Y = 555;
export const CASTLE_X = 185; // Front wall line of the castle
export const CASTLE_TOP_Y = 330; // Battlement platform Y
export const GRAVITY = 980; // px/s^2

export const TIER_DURATION = 25; // Seconds of combat per Siege Tier escalation

const COMPACT_UNITS = [
  [1e21, 'Sx'],
  [1e18, 'Qi'],
  [1e15, 'Q'],
  [1e12, 'T'],
  [1e9, 'B'],
  [1e6, 'M'],
  [1e3, 'K'],
];

export function formatCompact(n) {
  if (!Number.isFinite(n)) return '∞';
  const abs = Math.abs(n);
  if (abs < 10000) return Math.round(n).toLocaleString();
  if (abs >= 1e24) return n.toExponential(1).replace('+', '');
  for (const [threshold, suffix] of COMPACT_UNITS) {
    if (abs >= threshold) {
      const scaled = n / threshold;
      const str = Math.abs(scaled) >= 100 ? Math.round(scaled).toString() : scaled.toFixed(1).replace(/\.0$/, '');
      return `${str}${suffix}`;
    }
  }
  return Math.round(n).toLocaleString();
}

export function formatMult(n) {
  if (!Number.isFinite(n)) return '∞';
  if (n >= 1000) return formatCompact(n);
  return n >= 100 ? n.toFixed(1) : n.toFixed(2);
}

export const ENEMY_TYPES = {
  footman: {
    name: 'Footman',
    hp: 50,
    speed: 70,
    damage: 13,
    attackRate: 1.0,
    range: 14,
    gold: 7,
    score: 100,
    grabbable: true,
    scale: 1.0,
    headRadius: 8,
    height: 54,
    color: '#1e1b18',
    accent: '#c2352b',
  },
  shieldbearer: {
    name: 'Shieldbearer',
    hp: 118,
    shieldHp: 90,
    speed: 46,
    damage: 17,
    attackRate: 1.2,
    range: 14,
    gold: 12,
    score: 180,
    grabbable: false, // becomes grabbable once shield breaks
    scale: 1.08,
    headRadius: 8.5,
    height: 58,
    color: '#1e1b18',
    accent: '#7a4b25',
  },
  archer: {
    name: 'Archer',
    hp: 42,
    speed: 60,
    damage: 12,
    attackRate: 2.0,
    range: 380,
    gold: 10,
    score: 150,
    grabbable: true,
    scale: 0.98,
    headRadius: 8,
    height: 53,
    color: '#1e1b18',
    accent: '#993322',
  },
  sapper: {
    name: 'Sapper',
    hp: 36,
    speed: 102,
    damage: 115, // suicide explosion on wall!
    attackRate: 0.2,
    range: 18,
    gold: 12,
    score: 210,
    grabbable: true,
    scale: 0.95,
    headRadius: 7.5,
    height: 50,
    color: '#1e1b18',
    accent: '#d96b1f',
    blastRadius: 110,
    blastEnemyDamage: 85,
  },
  climber: {
    name: 'Climber',
    hp: 46,
    speed: 78,
    climbSpeed: 46,
    damage: 16,
    attackRate: 0.9,
    range: 14,
    gold: 11,
    score: 175,
    grabbable: true,
    scale: 0.96,
    headRadius: 7.5,
    height: 50,
    color: '#1e1b18',
    accent: '#59337a',
  },
  ram: {
    name: 'Battering Ram',
    hp: 325,
    speed: 30,
    damage: 48,
    attackRate: 2.2,
    range: 24,
    gold: 30,
    score: 480,
    grabbable: false,
    scale: 1.4,
    headRadius: 0,
    height: 76,
    width: 112,
    color: '#1e1b18',
    accent: '#6d3f1d',
  },
  catapult: {
    name: 'Siege Catapult',
    hp: 260,
    speed: 25,
    damage: 44,
    attackRate: 4.0,
    range: 680,
    gold: 28,
    score: 450,
    grabbable: false,
    scale: 1.3,
    headRadius: 0,
    height: 70,
    width: 96,
    color: '#1e1b18',
    accent: '#5a3a1e',
  },
  drummer: {
    name: 'War Drummer',
    hp: 95,
    speed: 48,
    damage: 6,
    attackRate: 2.6,
    range: 430,
    gold: 26,
    score: 320,
    grabbable: true,
    scale: 1.05,
    headRadius: 8.5,
    height: 56,
    color: '#1e1b18',
    accent: '#7a2570',
    auraRadius: 210,
  },
  lancer: {
    name: 'Armored Lancer',
    hp: 135,
    speed: 158,
    damage: 24,
    attackRate: 0.9,
    range: 18,
    gold: 20,
    score: 260,
    grabbable: false,
    arrowResist: 0.45, // 45% resistant to body arrows (headshots, ballista, tar & catapult bypass!)
    scale: 1.06,
    headRadius: 8,
    height: 56,
    color: '#1e1b18',
    accent: '#28568a',
  },
  juggernaut: {
    name: 'Iron Juggernaut',
    hp: 340,
    speed: 52,
    damage: 32,
    attackRate: 1.4,
    range: 20,
    gold: 38,
    score: 420,
    grabbable: false,
    arrowResist: 0.6, // Heavy plate shrugs off arrow spam; weak to Ballista, Catapult & Headshots
    splashResist: 0.55,
    scale: 1.32,
    headRadius: 9.5,
    height: 70,
    color: '#1e1b18',
    accent: '#3e444c',
  },
  glider: {
    name: 'Sky Raider',
    hp: 68,
    speed: 145,
    damage: 18,
    attackRate: 0.95,
    range: 14,
    gold: 22,
    score: 280,
    grabbable: true,
    isFlying: true,
    scale: 0.98,
    headRadius: 8,
    height: 52,
    color: '#1e1b18',
    accent: '#b83b24',
  },
  warlord: {
    name: 'Warlord Boss',
    hp: 600,
    speed: 35,
    damage: 38,
    attackRate: 1.45,
    range: 24,
    gold: 85,
    score: 1200,
    grabbable: false,
    scale: 1.55,
    headRadius: 13,
    height: 86,
    color: '#1e1b18',
    accent: '#9e1919',
    isBoss: true,
  },
};

export const PERFECT_OVERDRAW_RANK = 5;

export const UPGRADE_DEFS = [
  {
    id: 'bowPower',
    name: 'Warbow Draw',
    maxLevel: 99,
    isRepeatable: true,
    baseCost: 70,
    costScale: 1.55,
    desc: (lvl) => {
      if (lvl === 0) {
        return '×1.22 compounding arrow dmg per rank. Unlocks Pierce (3), Fire (4), Twin (5), Triple (6), Quad Explosive (7)!';
      }
      const milestones = {
        1: 'Next: ×1.22 dmg & faster draw',
        2: 'Next: ×1.22 dmg + Piercing arrows',
        3: 'Next: ×1.22 dmg + Flaming broadheads',
        4: 'Next: ×1.22 dmg + Twin Shot (2 arrows)',
        5: 'Next: ×1.22 dmg + Triple Fan & Pierce 2',
        6: 'Next: ×1.22 dmg + Quad Explosive Fire-Arrows!',
      };
      const mult = formatMult(Math.pow(1.22, lvl));
      const perks = `×${mult} dmg${lvl >= 3 ? `, Pierce ${lvl >= 6 ? 2 : 1}` : ''}${lvl >= 7 ? ', Quad Explosive' : lvl >= 6 ? ', Triple Fan' : lvl >= 5 ? ', Twin Shot' : ''}`;
      return `Active: ${perks}. ${milestones[lvl] || 'Next: ×1.22 compounding arrow dmg.'}`;
    },
  },
  {
    id: 'sharpshooter',
    name: "Sharpshooter's Eye",
    unlockWave: 3,
    maxLevel: 99,
    isRepeatable: true,
    baseCost: 115,
    costScale: 1.65,
    desc: (lvl) => {
      const curHs = formatMult(2.2 * Math.pow(1.15, lvl));
      const nextHs = formatMult(2.2 * Math.pow(1.15, lvl + 1));
      if (lvl === 0) {
        return `×1.15 compounding Headshots (${curHs}× → ${nextHs}×), wider Overdraw window, +8% Combo bounty. Rank ${PERFECT_OVERDRAW_RANK} unlocks Guaranteed Perfect Overdraw!`;
      }
      if (lvl === PERFECT_OVERDRAW_RANK - 1) {
        return `Active: ${curHs}× Headshots, +${lvl * 8}% Combo bounty. Next: Guaranteed Perfect Overdraw on every full draw & Spacebar autofire!`;
      }
      if (lvl >= PERFECT_OVERDRAW_RANK) {
        return `Active: ${curHs}× Headshots, Perfect Overdraw, +${lvl * 8}% Combo bounty. Next: ×1.15 compounding Headshots (${nextHs}×).`;
      }
      return `Active: ${curHs}× Headshots, +${lvl * 8}% Combo bounty. Next: ×1.15 Headshots (${nextHs}×) & wider Overdraw (Perfect Overdraw at Rank ${PERFECT_OVERDRAW_RANK}).`;
    },
  },
  {
    id: 'wallFortify',
    name: 'Fortify Keep',
    maxLevel: 99,
    isRepeatable: true,
    baseCost: 80,
    costScale: 1.52,
    desc: (lvl) =>
      `×1.18 compounding Max Wall HP per rank (now ×${formatMult(Math.pow(1.18, lvl))}), restores the added HP immediately.`,
  },
  {
    id: 'moat',
    name: 'Spiked Moat',
    unlockWave: 6,
    maxLevel: 99,
    isRepeatable: true,
    baseCost: 110,
    costScale: 1.6,
    desc: (lvl) => {
      const nextSlow = Math.min(70, 28 + (lvl + 1) * 12);
      const nextDps = formatCompact(Math.round(12 * Math.pow(1.28, lvl)));
      const widens = lvl < 10 ? ' & widens moat' : '';
      return lvl === 0
        ? `Dig a spiked moat before the gate — slows ground troops (${nextSlow}%), deals ${nextDps} base DPS, and widens each rank.`
        : `Active: ${Math.min(70, 28 + lvl * 12)}% slow, ${formatCompact(Math.round(12 * Math.pow(1.28, lvl - 1)))} base DPS. Next: ×1.28 compounding DPS (${nextDps})${widens}.`;
    },
  },
  {
    id: 'gateSpikes',
    name: 'Iron Gate Spikes',
    unlockWave: 3,
    maxLevel: 99,
    isRepeatable: true,
    baseCost: 95,
    costScale: 1.58,
    desc: (lvl) => {
      const nextDmg = formatCompact(Math.round(32 * Math.pow(1.28, lvl)));
      return lvl === 0
        ? `Bolt iron spikes to your wall — deals ${nextDmg} thorns damage when enemies strike your gate.`
        : `Active: ${formatCompact(Math.round(32 * Math.pow(1.28, lvl - 1)))} base thorns. Next: ×1.28 compounding thorns (${nextDmg}).`;
    },
  },
  {
    id: 'brazier',
    name: 'Flaming Braziers',
    unlockWave: 7,
    maxLevel: 99,
    isRepeatable: true,
    baseCost: 145,
    costScale: 1.65,
    desc: (lvl) => {
      if (lvl === 0) {
        return 'Mount fire braziers — ignites Tower Archers and boosts ALL fire weapons (Archers, Fire Arrows, Mortar, Tar & Volley) ×1.20/rank + longer Tar.';
      }
      const mult = formatMult(Math.pow(1.2, lvl));
      const tarSec = Math.min(12, lvl * 2.5).toFixed(1).replace('.0', '');
      return `Active: ×${mult} fire dmg (Archers, Bow, Mortar, Tar & Volley), Tar +${tarSec}s. Next: ×1.20 compounding fire dmg.`;
    },
  },
  {
    id: 'belltower',
    name: 'Dread Belltower',
    unlockWave: 10,
    maxLevel: 99,
    isRepeatable: true,
    baseCost: 450,
    costScale: 1.65,
    desc: (lvl) => {
      const cut = (l) => Math.min(95, 25 + l * 15);
      if (lvl === 0) {
        return 'Counters War Drummers: cuts enemy drum healing (-40%), strips rally haste, and tolls a battlefield-wide Dread slow & sonic pulse.';
      }
      const dmg = formatCompact(Math.round(45 * Math.pow(1.24, lvl - 1)));
      const nextHeal = cut(lvl) >= 95 ? 'max -95% heal' : `-${cut(lvl + 1)}% heal`;
      return `Active: -${cut(lvl)}% drum heal, strips rally, ${dmg} base toll dmg (2.5× vs Drummers). Next: ${nextHeal} & ×1.24 toll dmg.`;
    },
  },
  {
    id: 'treasury',
    name: 'Royal Treasury',
    unlockWave: 2,
    maxLevel: 99,
    isRepeatable: true,
    baseCost: 120,
    costScale: 1.65,
    desc: (lvl) =>
      `Gilded vault: ×${formatMult(Math.pow(1.14, lvl + 1))} compounding kill gold${lvl > 0 ? ` (now ×${formatMult(Math.pow(1.14, lvl))})` : ''} & scaling Tier bounty.`,
  },
  {
    id: 'towerArchers',
    name: 'Tower Archers',
    maxLevel: 99,
    isRepeatable: true,
    baseCost: 90,
    costScale: 1.58,
    desc: (lvl) =>
      lvl < 12
        ? `Station another stick archer on your battlements & wall gallery (${lvl}/12 active) + ×1.12 archer dmg/rank.`
        : `12/12 archers active (Elite ×${formatMult(Math.pow(1.24, lvl - 12))} dmg): next rank multiplies all 12 archers' dmg ×1.24.`,
  },
  {
    id: 'barracks',
    name: 'Gate Pikemen',
    maxLevel: 99,
    isRepeatable: true,
    baseCost: 95,
    costScale: 1.55,
    desc: (lvl) => {
      if (lvl < 5) {
        return `Deploy another armored pikeman (${lvl}/8 phalanx) + ×1.18 HP & dmg/rank. Rank 6 unlocks a Giant Royal Champion!`;
      }
      if (lvl === 5) {
        return 'Next (Rank 6): Unlocks a towering ROYAL CHAMPION (8× HP, 4.4× AoE cleave dmg, 65% armor) + 6th pikeman!';
      }
      if (lvl < 8) {
        return `${lvl}/8 phalanx + 1 Royal Champion active! Rank 10 deploys a 2nd Giant Champion.`;
      }
      if (lvl === 9) {
        return '8/8 phalanx + 1 Champion. Next (Rank 10): Deploys a 2ND GIANT ROYAL CHAMPION + ×1.28 HP & dmg!';
      }
      const champs = lvl >= 10 ? 2 : 1;
      return `8/8 phalanx + ${champs} Giant Champion${champs > 1 ? 's' : ''} (Elite ×${formatMult(Math.pow(1.28, lvl - 8))}): next rank ×1.28 HP & dmg.`;
    },
  },
  {
    id: 'abilities',
    name: 'Siege Craft',
    unlockWave: 7,
    maxLevel: 99,
    isRepeatable: true,
    baseCost: 105,
    costScale: 1.6,
    desc: (lvl) => {
      const cd = (l) => (0.5 + (14 - 0.5) * Math.pow(0.88, l)).toFixed(1);
      const boulders = Math.min(4, 1 + Math.floor(lvl / 4));
      return lvl === 0
        ? `×1.25 compounding power to Volley, Tar, Catapult & Gate Slam + shorter CDs, more arrows/boulders & wider AoE (Volley ${cd(0)}s → ${cd(1)}s).`
        : `Active: ×${formatMult(Math.pow(1.25, lvl))} power, Volley ${cd(lvl)}s CD, ${boulders} Catapult boulder${boulders > 1 ? 's' : ''}. Next: ×1.25 power & ${cd(lvl + 1)}s CD.`;
    },
  },
  {
    id: 'ballista',
    name: 'Castle Ballista',
    unlockWave: 8,
    maxLevel: 99,
    isRepeatable: true,
    baseCost: 135,
    costScale: 1.6,
    desc: (lvl) =>
      lvl === 0
        ? 'Mount a heavy turret firing piercing bolts with 1.5× siege/boss damage.'
        : `Rank ${lvl} (${formatCompact(Math.round(95 * Math.pow(1.25, lvl - 1)))} base dmg): next rank multiplies bolt dmg ×1.25.`,
  },
  {
    id: 'mortar',
    name: 'Greek Fire Mortar',
    unlockWave: 15,
    maxLevel: 99,
    isRepeatable: true,
    baseCost: 340,
    costScale: 1.6,
    desc: (lvl) =>
      lvl === 0
        ? 'Auto-lob explosive Greek Fire bombs onto the densest enemy cluster (boosted by Flaming Braziers).'
        : `Rank ${lvl} (${formatCompact(Math.round(95 * Math.pow(1.25, lvl - 1)))} base AoE): next rank multiplies bomb dmg ×1.25.`,
  },
  {
    id: 'masons',
    name: 'Royal Masons',
    unlockWave: 5,
    maxLevel: 99,
    isRepeatable: true,
    baseCost: 85,
    costScale: 1.65,
    desc: (lvl) => {
      const delay = (l) => (0.5 + 2.5 * Math.pow(0.86, l)).toFixed(1);
      const rate = (l) => (l * 1.4 * Math.pow(1.06, Math.max(0, l - 1))).toFixed(1);
      return lvl === 0
        ? `Repairs ${rate(1)}% Max HP/sec (${delay(1)}s after hits); higher ranks heal faster & recover sooner!`
        : `Active: ${rate(lvl)}% HP/sec (${delay(lvl)}s delay). Next: ${rate(lvl + 1)}% HP/sec (${delay(lvl + 1)}s delay).`;
    },
  },
  {
    id: 'veteran',
    name: 'Veteran Mastery',
    unlockWave: 18,
    maxLevel: 99,
    baseCost: 900,
    costScale: 1.65,
    isRepeatable: true,
    desc: (lvl) =>
      `Compounding mastery (Rank ${lvl}): ×${formatMult(Math.pow(1.14, lvl))} dmg to ALL weapons, turrets, moat, spikes & abilities.`,
  },
  {
    id: 'warhorn',
    name: 'Warhorn Surge',
    unlockWave: 10,
    maxLevel: 99,
    baseCost: 300,
    costScale: 1.0,
    isConsumable: true,
    combatOnly: true,
    desc: () => 'Instantly resets all Siege Power cooldowns and boosts defender fire rate +40% for 15s (combat only).',
  },
  {
    id: 'repair',
    name: 'Patch Wall',
    maxLevel: 99,
    baseCost: 45,
    costScale: 1.0,
    isConsumable: true,
    desc: () => 'Immediately restores 25% of Max Castle Wall HP (minimum 140 HP).',
  },
  {
    id: 'sunfire',
    name: 'Sunfire Obelisk',
    unlockWave: 22,
    maxLevel: 99,
    isRepeatable: true,
    baseCost: 1200,
    costScale: 1.65,
    isLegendary: true,
    desc: (lvl) =>
      lvl === 0
        ? 'Legendary Relic: Mounts a Sunfire Obelisk that sears high-HP & armored foes with an armor-piercing beam.'
        : lvl === 1
          ? 'Rank 1: Single beam. Next: TWIN BEAMS + ×1.30 compounding DPS!'
          : lvl === 2
            ? 'Rank 2: Twin beams. Next: TRIPLE BEAMS + ×1.30 compounding DPS!'
            : `Rank ${lvl}: Triple beams (${formatCompact(Math.round(110 * Math.pow(1.3, lvl - 1)))} base DPS/beam). Next: ×1.30 compounding DPS!`,
  },
  {
    id: 'aegis',
    name: 'Aegis Citadel Ward',
    unlockWave: 20,
    maxLevel: 99,
    isRepeatable: true,
    baseCost: 1600,
    costScale: 1.75,
    isLegendary: true,
    desc: (lvl) => {
      const dr = (l) => (l <= 0 ? 0 : Math.round((1 - Math.max(0.25, 0.7 * Math.pow(0.85, l - 1))) * 100));
      if (lvl === 0) {
        return 'Legendary Relic: -30% all dmg taken, ×1.15 Max Wall HP (+350), and shocks wall attackers with lightning.';
      }
      const curDr = dr(lvl);
      const nextDr = dr(lvl + 1);
      const shock = formatCompact(Math.round(55 * Math.pow(1.28, lvl - 1)));
      return `Active: -${curDr}% dmg taken, ×${formatMult(Math.pow(1.15, lvl))} HP, ${shock} base shock. Next: -${nextDr}% dmg, ×1.15 HP, ×1.28 shock!`;
    },
  },
  {
    id: 'cataclysm',
    name: 'Rain of Ruin',
    unlockWave: 25,
    maxLevel: 99,
    baseCost: 750,
    costScale: 1.0,
    isConsumable: true,
    combatOnly: true,
    isLegendary: true,
    desc: () => 'Legendary Barrage: Instantly carpet-bombs the entire battlefield with 18 blazing boulders & fire-bolts (scales with Siege Craft & Braziers; combat only).',
  },
];

export const SIEGE_CONDITIONS = {
  calm: { id: 'calm', label: '', desc: '', wind: 0, speedMult: 1, dmgMult: 1, rewardMult: 1 },
  headwind: {
    id: 'headwind',
    label: 'GALE HEADWIND',
    desc: 'Fierce gusts push arrows back — draw harder!',
    wind: -220,
    speedMult: 1,
    dmgMult: 1,
    rewardMult: 1.15,
  },
  tailwind: {
    id: 'tailwind',
    label: 'TAILWIND GUSTS',
    desc: 'Strong tailwinds carry arrows farther & faster.',
    wind: 200,
    speedMult: 1.05,
    dmgMult: 1,
    rewardMult: 1.1,
  },
  bloodMoon: {
    id: 'bloodMoon',
    label: 'BLOOD MOON',
    desc: 'Invaders are frenzied (+15% speed & dmg), +30% bounty!',
    wind: 0,
    speedMult: 1.15,
    dmgMult: 1.15,
    rewardMult: 1.3,
  },
  ironRain: {
    id: 'ironRain',
    label: 'IRON RAIN',
    desc: 'Enemy ranged siege units fire 35% faster!',
    wind: -90,
    speedMult: 1.0,
    dmgMult: 1.08,
    rewardMult: 1.2,
    rangedHaste: 1.35,
  },
};

export const AUTOFIRE_BOW_COST = 2; // Gold per Spacebar autofire shot (manual shots are free)
export const AUTO_ABILITY_COSTS = {
  volley: 10,
  tar: 8,
  catapult: 15,
  gateslam: 12,
};

export const ABILITY_BASE = {
  volley: { name: 'Fire Volley (Q)', unlockWave: 7, cooldown: 14, arrows: 11, damage: 34 },
  tar: { name: 'Boiling Tar (W)', unlockWave: 10, cooldown: 16, duration: 7.5, dps: 28, slow: 0.45 },
  catapult: { name: 'Catapult (E)', unlockWave: 15, cooldown: 16, damage: 340, radius: 120 },
  gateslam: { name: 'Gate Slam (R)', unlockWave: 20, cooldown: 15, damage: 110, range: 265 },
};
