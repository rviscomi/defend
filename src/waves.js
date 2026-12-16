// Hand-crafted 10-wave campaign + procedural Endless Siege scaling
const CAMPAIGN = [
  {
    title: 'The Vanguard',
    groups: [
      { type: 'footman', count: 7, interval: 1.55, delay: 0.4 },
      { type: 'footman', count: 5, interval: 1.1, delay: 11 },
    ],
  },
  {
    title: 'Shields & Arrows',
    groups: [
      { type: 'shieldbearer', count: 3, interval: 2.6, delay: 0.5 },
      { type: 'footman', count: 8, interval: 1.3, delay: 2.0 },
      { type: 'archer', count: 4, interval: 2.2, delay: 7.0 },
    ],
  },
  {
    title: 'Black Powder Run',
    groups: [
      { type: 'footman', count: 7, interval: 1.15, delay: 0.4 },
      { type: 'sapper', count: 4, interval: 3.1, delay: 3.5 },
      { type: 'shieldbearer', count: 4, interval: 2.3, delay: 6.0 },
      { type: 'archer', count: 4, interval: 2.0, delay: 10.5 },
    ],
  },
  {
    title: 'Scale the Walls',
    condition: 'headwind',
    groups: [
      { type: 'climber', count: 5, interval: 2.2, delay: 0.6 },
      { type: 'shieldbearer', count: 5, interval: 2.0, delay: 2.5 },
      { type: 'sapper', count: 4, interval: 2.8, delay: 8.0 },
      { type: 'archer', count: 5, interval: 1.8, delay: 10.0 },
      { type: 'footman', count: 8, interval: 0.9, delay: 13.0 },
    ],
  },
  {
    title: 'The Iron Warlord',
    condition: 'calm',
    groups: [
      { type: 'shieldbearer', count: 4, interval: 2.0, delay: 0.4 },
      { type: 'ram', count: 1, interval: 1.0, delay: 2.5 },
      { type: 'archer', count: 5, interval: 1.8, delay: 5.0 },
      { type: 'footman', count: 9, interval: 1.0, delay: 7.5 },
      { type: 'warlord', count: 1, interval: 1.0, delay: 12.5 },
    ],
  },
  {
    title: 'Drums of Siege',
    condition: 'ironRain',
    groups: [
      { type: 'catapult', count: 2, interval: 7.0, delay: 1.0 },
      { type: 'drummer', count: 2, interval: 8.0, delay: 3.0 },
      { type: 'shieldbearer', count: 6, interval: 1.8, delay: 0.8 },
      { type: 'climber', count: 6, interval: 2.0, delay: 5.5 },
      { type: 'sapper', count: 5, interval: 2.4, delay: 9.0 },
      { type: 'footman', count: 10, interval: 0.85, delay: 12.0 },
    ],
  },
  {
    title: 'Twin Rams',
    condition: 'tailwind',
    groups: [
      { type: 'ram', count: 2, interval: 8.5, delay: 0.8 },
      { type: 'lancer', count: 5, interval: 2.4, delay: 2.0 },
      { type: 'drummer', count: 2, interval: 9.0, delay: 2.5 },
      { type: 'shieldbearer', count: 6, interval: 1.6, delay: 1.2 },
      { type: 'archer', count: 6, interval: 1.5, delay: 4.5 },
      { type: 'sapper', count: 5, interval: 2.2, delay: 8.0 },
      { type: 'climber', count: 5, interval: 2.1, delay: 12.0 },
    ],
  },
  {
    title: 'Crimson Storm',
    condition: 'bloodMoon',
    groups: [
      { type: 'glider', count: 5, interval: 2.4, delay: 1.2 },
      { type: 'lancer', count: 6, interval: 2.0, delay: 0.8 },
      { type: 'sapper', count: 7, interval: 1.7, delay: 0.6 },
      { type: 'climber', count: 6, interval: 1.6, delay: 2.0 },
      { type: 'drummer', count: 3, interval: 6.5, delay: 3.5 },
      { type: 'catapult', count: 2, interval: 6.5, delay: 4.0 },
      { type: 'juggernaut', count: 2, interval: 6.5, delay: 5.5 },
      { type: 'archer', count: 7, interval: 1.3, delay: 9.5 },
      { type: 'ram', count: 1, interval: 1.0, delay: 13.0 },
    ],
  },
  {
    title: 'The Black Legion',
    condition: 'headwind',
    groups: [
      { type: 'juggernaut', count: 4, interval: 4.2, delay: 0.8 },
      { type: 'glider', count: 6, interval: 2.2, delay: 2.0 },
      { type: 'lancer', count: 7, interval: 1.8, delay: 1.5 },
      { type: 'ram', count: 2, interval: 7.0, delay: 0.5 },
      { type: 'catapult', count: 3, interval: 5.5, delay: 2.5 },
      { type: 'drummer', count: 3, interval: 6.0, delay: 3.0 },
      { type: 'sapper', count: 7, interval: 1.6, delay: 6.0 },
      { type: 'climber', count: 6, interval: 1.5, delay: 8.0 },
    ],
  },
  {
    title: 'Final Reckoning',
    condition: 'bloodMoon',
    groups: [
      { type: 'warlord', count: 1, interval: 1.0, delay: 1.5 },
      { type: 'lancer', count: 8, interval: 1.6, delay: 0.8 },
      { type: 'glider', count: 7, interval: 2.1, delay: 2.5 },
      { type: 'juggernaut', count: 4, interval: 4.5, delay: 3.5 },
      { type: 'ram', count: 2, interval: 8.0, delay: 3.0 },
      { type: 'catapult', count: 3, interval: 6.0, delay: 4.0 },
      { type: 'drummer', count: 3, interval: 6.0, delay: 4.5 },
      { type: 'sapper', count: 8, interval: 1.6, delay: 7.0 },
      { type: 'climber', count: 7, interval: 1.5, delay: 9.5 },
      { type: 'warlord', count: 1, interval: 1.0, delay: 16.0 },
    ],
  },
];

const ENDLESS_CONDITIONS = ['bloodMoon', 'headwind', 'ironRain', 'tailwind'];

export function buildWaveSchedule(waveNum, isHardcore) {
  const speedMult = isHardcore ? 0.9 : 1.0;
  let def;

  if (waveNum <= CAMPAIGN.length) {
    def = CAMPAIGN[waveNum - 1];
  } else {
    const extra = waveNum - CAMPAIGN.length;
    const isBossWave = waveNum % 3 === 0;
    const pace = Math.max(0.45, 1 - extra * 0.05);
    const groups = [
      { type: 'lancer', count: 6 + extra * 2, interval: 1.45 * pace, delay: 0.5 },
      { type: 'glider', count: 5 + extra * 2, interval: 1.85 * pace, delay: 1.4 },
      { type: 'juggernaut', count: 3 + Math.floor(extra * 1.4), interval: 3.6 * pace, delay: 1.8 },
      { type: 'footman', count: 10 + extra * 2, interval: 0.7 * pace, delay: 0.4 },
      { type: 'shieldbearer', count: 7 + extra * 2, interval: 1.2 * pace, delay: 1.0 },
      { type: 'drummer', count: 2 + Math.floor(extra / 2), interval: 5.5, delay: 2.5 },
      { type: 'archer', count: 6 + extra * 2, interval: 1.2 * pace, delay: 3.0 },
      { type: 'sapper', count: 7 + extra * 2, interval: 1.4 * pace, delay: 4.5 },
      { type: 'climber', count: 6 + extra * 2, interval: 1.35 * pace, delay: 6.0 },
      { type: 'ram', count: Math.min(4, 2 + Math.floor(extra / 3)), interval: 6.5 * pace, delay: 3.5 },
      { type: 'catapult', count: Math.min(4, 2 + Math.floor(extra / 3)), interval: Math.max(4.8, 6.2 * pace), delay: 4.5 },
    ];
    if (isBossWave) {
      groups.push({ type: 'warlord', count: 1 + Math.floor(extra / 3), interval: 6.5, delay: 5.5 });
    }
    def = {
      title: isBossWave ? `Endless Warlord Wave ${waveNum}` : `Endless Siege ${waveNum}`,
      condition: ENDLESS_CONDITIONS[(extra - 1) % ENDLESS_CONDITIONS.length],
      groups,
    };
  }

  const events = [];
  for (const g of def.groups) {
    // Never double single-unit bosses or rams in Hardcore
    const count = isHardcore && g.count >= 3 ? Math.round(g.count * 1.15) : g.count;
    for (let i = 0; i < count; i++) {
      events.push({
        time: (g.delay + i * g.interval) * speedMult,
        type: g.type,
      });
    }
  }
  events.sort((a, b) => a.time - b.time);

  return {
    title: def.title,
    condition: def.condition || 'calm',
    events,
    totalCount: events.length,
  };
}
