import { formatCompact } from './constants.js';
import { UPGRADE_BY_ID, UPGRADE_DEFS } from './upgrades.js';

export const MAX_QUICK_BUY_SLOTS = 3;
export const QUICK_BUY_HOTKEYS = ['Z', 'X', 'C'];

const SHORT_NAMES = {
  bowPower: 'Warbow',
  sharpshooter: 'Sharpshooter',
  wallFortify: 'Fortify Keep',
  moat: 'Spiked Moat',
  gateSpikes: 'Gate Spikes',
  brazier: 'Braziers',
  belltower: 'Belltower',
  treasury: 'Treasury',
  towerArchers: 'Train Archers',
  barracks: 'Train Pikemen',
  abilities: 'Siege Craft',
  ballista: 'Ballista',
  mortar: 'Mortar',
  masons: 'Masons',
  veteran: 'Veteran',
  warhorn: 'Warhorn',
  repair: 'Patch Wall',
  healDefenders: 'Healing Ward',
  sunfire: 'Sunfire',
  aegis: 'Aegis Ward',
  cataclysm: 'Rain of Ruin',
};

const DISPLAY_NAMES = {
  towerArchers: 'Train Archers',
  barracks: 'Train Pikemen',
};

export const HIRE_QUICK_BUY_DEFS = Object.freeze([
  Object.freeze({
    id: 'hire:towerArchers',
    defenderKind: 'towerArchers',
    parentUpgradeId: 'towerArchers',
    name: 'Hire Archer',
    shortName: 'Hire Archer',
    category: 'castle',
    cap: 12,
  }),
  Object.freeze({
    id: 'hire:barracks',
    defenderKind: 'barracks',
    parentUpgradeId: 'barracks',
    name: 'Hire Pikeman',
    shortName: 'Hire Pikeman',
    category: 'castle',
    cap: 8,
  }),
  Object.freeze({
    id: 'hire:champion',
    defenderKind: 'champion',
    parentUpgradeId: 'barracks',
    name: 'Hire Champion',
    shortName: 'Champion',
    category: 'castle',
  }),
]);

const HIRE_BY_ID = new Map(HIRE_QUICK_BUY_DEFS.map((d) => [d.id, d]));

export const QUICK_BUY_IDS = Object.freeze([
  ...UPGRADE_DEFS.map((d) => d.id),
  ...HIRE_QUICK_BUY_DEFS.map((d) => d.id),
]);

const VALID_ID_SET = new Set(QUICK_BUY_IDS);

export function isValidQuickBuyId(id) {
  return typeof id === 'string' && VALID_ID_SET.has(id);
}

export function sanitizeQuickBuyIds(ids) {
  if (!Array.isArray(ids)) return [];
  const seen = new Set();
  const out = [];
  for (const id of ids) {
    if (!isValidQuickBuyId(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= MAX_QUICK_BUY_SLOTS) break;
  }
  return out;
}

export function toggleQuickBuyId(currentIds, id) {
  if (!isValidQuickBuyId(id)) {
    return { ids: currentIds, action: 'invalid', slotIndex: -1 };
  }
  const existingIdx = currentIds.indexOf(id);
  if (existingIdx !== -1) {
    const next = currentIds.filter((item) => item !== id);
    return { ids: next, action: 'removed', slotIndex: -1 };
  }
  if (currentIds.length >= MAX_QUICK_BUY_SLOTS) {
    return { ids: currentIds, action: 'full', slotIndex: -1 };
  }
  const next = [...currentIds, id];
  return { ids: next, action: 'added', slotIndex: next.length - 1 };
}

export function getQuickBuyMeta(id) {
  const hire = HIRE_BY_ID.get(id);
  if (hire) {
    return {
      id: hire.id,
      name: hire.name,
      shortName: hire.shortName,
      category: hire.category,
      isConsumable: false,
      isLegendary: false,
      isHire: true,
      defenderKind: hire.defenderKind,
      unlockTier: 1,
    };
  }
  const def = UPGRADE_BY_ID.get(id);
  if (!def) return null;
  return {
    id: def.id,
    name: DISPLAY_NAMES[def.id] || def.name,
    shortName: SHORT_NAMES[def.id] || def.name,
    category: def.category,
    isConsumable: Boolean(def.isConsumable),
    isLegendary: Boolean(def.isLegendary),
    isHire: false,
    unlockTier: def.unlockTier || 1,
  };
}

export function getQuickBuyState(game, id) {
  const hire = HIRE_BY_ID.get(id);
  if (hire) {
    const inCombat = game.phase === 'playing';
    if (hire.defenderKind === 'towerArchers') {
      const alive = game.getLivingArchersCount();
      const cap = 12;
      const isFull = !game.canHireArcher();
      const cost = game.getHireArcherCost();
      const affordable = game.unlimitedGold || game.gold >= cost;
      const canBuy = inCombat && !isFull && affordable;
      return {
        id,
        name: hire.name,
        shortName: hire.shortName,
        category: hire.category,
        isConsumable: false,
        isLegendary: false,
        isHire: true,
        unlocked: true,
        unlockLabel: '',
        unlockTitle: '',
        statusBadge: `${alive}/${cap}`,
        fullReason: isFull ? 'Archers Full' : '',
        combatLocked: !inCombat,
        cost,
        priceText: isFull ? 'Full' : `${formatCompact(cost)}g`,
        canBuy,
        reasonText: !inCombat
          ? 'Available in battle'
          : isFull
            ? 'All 12 archer posts filled'
            : !affordable
              ? `Need ${formatCompact(cost - game.gold)}g more`
              : '',
      };
    }

    if (hire.defenderKind === 'barracks') {
      const alive = game.getLivingPikemenCount();
      const cap = 8;
      const isFull = !game.canHirePikeman();
      const cost = game.getHirePikemanCost();
      const affordable = game.unlimitedGold || game.gold >= cost;
      const canBuy = inCombat && !isFull && affordable;
      return {
        id,
        name: hire.name,
        shortName: hire.shortName,
        category: hire.category,
        isConsumable: false,
        isLegendary: false,
        isHire: true,
        unlocked: true,
        unlockLabel: '',
        unlockTitle: '',
        statusBadge: `${alive}/${cap}`,
        fullReason: isFull ? 'Pikemen Full' : '',
        combatLocked: !inCombat,
        cost,
        priceText: isFull ? 'Full' : `${formatCompact(cost)}g`,
        canBuy,
        reasonText: !inCombat
          ? 'Available in battle'
          : isFull
            ? 'All 8 pikeman slots filled'
            : !affordable
              ? `Need ${formatCompact(cost - game.gold)}g more`
              : '',
      };
    }

    // Champion
    const cap = game.getMaxChampions();
    const alive = game.getLivingChampionsCount();
    const unlocked = cap > 0;
    const isFull = unlocked && !game.canHireChampion();
    const cost = game.getHireChampionCost();
    const affordable = game.unlimitedGold || game.gold >= cost;
    const canBuy = inCombat && unlocked && !isFull && affordable;
    return {
      id,
      name: hire.name,
      shortName: hire.shortName,
      category: hire.category,
      isConsumable: false,
      isLegendary: false,
      isHire: true,
      unlocked,
      unlockLabel: unlocked ? '' : 'R6',
      unlockTitle: unlocked ? '' : 'Unlocks at Gate Pikemen Rank 6',
      statusBadge: unlocked ? `${alive}/${cap}` : 'Pikemen R6',
      fullReason: isFull ? 'Max Champs' : '',
      combatLocked: !inCombat,
      cost,
      priceText: !unlocked ? 'Pikemen R6' : isFull ? 'Full' : `${formatCompact(cost)}g`,
      canBuy,
      reasonText: !unlocked
        ? 'Train Gate Pikemen to Rank 6 to unlock'
        : !inCombat
          ? 'Available in battle'
          : isFull
            ? `Max Champions stationed (${alive}/${cap})`
            : !affordable
              ? `Need ${formatCompact(cost - game.gold)}g more`
              : '',
    };
  }

  const def = UPGRADE_BY_ID.get(id);
  if (!def) return null;

  const lvl = game.upgrades[def.id] || 0;
  const unlocked = game.isUpgradeUnlocked(def.id);
  const cost = game.getUpgradeCost(def.id);
  const fullWall = def.id === 'repair' && game.castleHp >= game.castleMaxHp;
  const fullDefenders = def.id === 'healDefenders' && !game.hasInjuredDefender();
  const isFull = fullWall || fullDefenders;
  const combatLocked = Boolean(def.combatOnly && game.phase !== 'playing');
  const affordable = Number.isFinite(cost) && (game.unlimitedGold || game.gold >= cost);
  const canBuy = unlocked && !isFull && !combatLocked && affordable;
  const name = DISPLAY_NAMES[def.id] || def.name;
  const shortName = SHORT_NAMES[def.id] || def.name;
  const fullReason = fullWall ? 'Wall Full' : fullDefenders ? 'All Full' : '';

  return {
    id: def.id,
    name,
    shortName,
    category: def.category,
    isConsumable: Boolean(def.isConsumable),
    isLegendary: Boolean(def.isLegendary),
    isHire: false,
    unlocked,
    unlockLabel: unlocked ? '' : `T${def.unlockTier || 1}`,
    unlockTitle: unlocked ? '' : `Unlocks at Tier ${def.unlockTier || 1}`,
    statusBadge: !unlocked ? `T${def.unlockTier || 1}` : def.isConsumable ? 'Instant' : `R${lvl}`,
    fullReason,
    combatLocked,
    cost,
    priceText: !unlocked ? `T${def.unlockTier || 1}` : isFull ? fullReason : `${formatCompact(cost)}g`,
    canBuy,
    reasonText: !unlocked
      ? `Unlocks at Tier ${def.unlockTier || 1}`
      : isFull
        ? fullReason
        : combatLocked
          ? 'Available in combat'
          : !affordable
            ? `Need ${formatCompact(cost - game.gold)}g more`
            : '',
  };
}

export function executeQuickBuy(game, id) {
  const state = getQuickBuyState(game, id);
  if (!state || !state.canBuy) return false;
  const hire = HIRE_BY_ID.get(id);
  if (hire) {
    return game.hireDefender(hire.defenderKind);
  }
  return game.buyUpgrade(id);
}

const SUPPLY_PRIORITY_IDS = [
  'repair',
  'healDefenders',
  'hire:towerArchers',
  'hire:barracks',
  'hire:champion',
  'warhorn',
  'cataclysm',
];

const SUPPLY_ID_SET = new Set(SUPPLY_PRIORITY_IDS);

export function getQuickBuyPickerGroups(game) {
  const sortByUnlock = (ids) =>
    ids.toSorted((a, b) => {
      const sa = getQuickBuyState(game, a);
      const sb = getQuickBuyState(game, b);
      const ua = sa?.unlocked ? 0 : 1;
      const ub = sb?.unlocked ? 0 : 1;
      if (ua !== ub) return ua - ub;
      const ma = getQuickBuyMeta(a);
      const mb = getQuickBuyMeta(b);
      return (ma?.unlockTier || 1) - (mb?.unlockTier || 1);
    });

  const supplies = sortByUnlock(SUPPLY_PRIORITY_IDS);
  const upgrades = sortByUnlock(UPGRADE_DEFS.filter((d) => !SUPPLY_ID_SET.has(d.id)).map((d) => d.id));

  return [
    { id: 'supplies', label: 'Supplies & Garrison', ids: supplies },
    { id: 'upgrades', label: 'Armory Upgrades', ids: upgrades },
  ];
}
