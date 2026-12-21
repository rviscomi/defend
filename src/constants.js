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
    isHeavy: true,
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
    isHeavy: true,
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
    isHeavy: true,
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
    isHeavy: true,
  },
};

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

export const ABILITY_BASE = {
  volley: { name: 'Fire Volley (Q)', unlockTier: 7, cooldown: 14, arrows: 11, damage: 34 },
  tar: { name: 'Boiling Tar (W)', unlockTier: 10, cooldown: 16, duration: 7.5, dps: 28 },
  catapult: { name: 'Catapult (E)', unlockTier: 15, cooldown: 16, damage: 340, radius: 120 },
  gateslam: { name: 'Gate Slam (R)', unlockTier: 20, cooldown: 15, damage: 110, range: 265 },
};
