// Armory economic & build strategy policies (archetypes, controls, exploit hunters, and evolvable genome).
import { UPGRADE_BY_ID, UPGRADE_DEFS } from '../src/upgrades.js';

export const ALL_PERMANENT_IDS = UPGRADE_DEFS.filter((d) => !d.isConsumable).map((d) => d.id);
export const ALL_ACTION_KEYS = [
  ...ALL_PERMANENT_IDS,
  'hire:towerArchers',
  'hire:barracks',
  'hire:champion',
  'repair',
  'healDefenders',
  'warhorn',
  'cataclysm',
];

function isActionAllowed(game, actionKey, disabledSet) {
  if (disabledSet && disabledSet.has(actionKey)) return false;
  if (actionKey.startsWith('hire:')) {
    const kind = actionKey.slice(5);
    if (disabledSet && disabledSet.has(kind)) return false;
    if (kind === 'towerArchers') return game.canHireArcher();
    if (kind === 'barracks') return game.canHirePikeman();
    if (kind === 'champion') return game.canHireChampion();
    return false;
  }
  const def = UPGRADE_BY_ID.get(actionKey);
  if (!def) return false;
  if (!game.isUpgradeUnlocked(actionKey)) return false;
  if (def.maxLevel && (game.upgrades[actionKey] || 0) >= def.maxLevel) return false;
  if (def.combatOnly && game.phase !== 'playing') return false;
  if (actionKey === 'repair' && game.castleHp >= game.castleMaxHp * 0.99) return false;
  if (actionKey === 'healDefenders' && !game.hasInjuredDefender()) return false;
  return true;
}

function getActionCost(game, actionKey) {
  if (actionKey === 'hire:towerArchers') return game.getHireArcherCost();
  if (actionKey === 'hire:barracks') return game.getHirePikemanCost();
  if (actionKey === 'hire:champion') return game.getHireChampionCost();
  return game.getUpgradeCost(actionKey);
}

function executeAction(game, actionKey) {
  if (actionKey.startsWith('hire:')) {
    return game.hireDefender(actionKey.slice(5));
  }
  return game.buyUpgrade(actionKey);
}

// Generic priority-weighted buyer with realistic lookahead saving and emergency interrupts.
function runWeightedPolicy(game, weights, opts = {}, disabledSet = null) {
  const {
    repairHpThreshold = 0.48,
    healDefendersRatio = 0.55,
    warhornMinEnemies = 10,
    cataclysmMinEnemies = 12,
    saveHorizonMult = 2.6,
    maxBuysPerStep = 8,
    desiredArchers = 0,
    desiredPikemen = 0,
    desiredChampions = 0,
    treasuryEarlyBoost = 1.0,
    respecTreasuryBelowHp = 0,
    respecMinTier = 18,
    spamConsumables = false,
  } = opts;

  // Optional 75% sell-back respec test (e.g., selling treasury when wall is endangered late-game)
  if (
    respecTreasuryBelowHp > 0 &&
    game.tier >= respecMinTier &&
    game.castleHp / game.castleMaxHp < respecTreasuryBelowHp &&
    (game.upgrades.treasury || 0) > 0
  ) {
    game.sellUpgrade('treasury');
  }

  for (let iter = 0; iter < maxBuysPerStep; iter++) {
    const hpPct = game.castleMaxHp > 0 ? game.castleHp / game.castleMaxHp : 1;
    const livingEnemies = game.getLivingEnemyCount();

    // 1. Emergency wall repair
    if (hpPct < repairHpThreshold && isActionAllowed(game, 'repair', disabledSet)) {
      const rc = getActionCost(game, 'repair');
      if (game.gold >= rc) {
        if (executeAction(game, 'repair')) continue;
      }
    }

    // 2. Emergency defender heal
    if (
      (desiredArchers > 0 || desiredPikemen > 0 || desiredChampions > 0) &&
      isActionAllowed(game, 'healDefenders', disabledSet)
    ) {
      const injured =
        game.pikemen.filter((p) => p.alive && p.hp < p.maxHp * healDefendersRatio).length +
        game.towerArchers.filter((a) => a.alive && a.hp < a.maxHp * healDefendersRatio).length;
      if (injured >= 2) {
        const hc = getActionCost(game, 'healDefenders');
        if (game.gold >= hc && executeAction(game, 'healDefenders')) continue;
      }
    }

    // 3. Consumable loop spam (for siege_pyromancer / consumable_loop / genome)
    if (spamConsumables) {
      let didSpam = false;
      if (
        (weights.cataclysm || 0) > 0 &&
        livingEnemies >= cataclysmMinEnemies &&
        isActionAllowed(game, 'cataclysm', disabledSet) &&
        game.gold >= getActionCost(game, 'cataclysm')
      ) {
        if (executeAction(game, 'cataclysm')) didSpam = true;
      }
      if (
        !didSpam &&
        (weights.warhorn || 0) > 0 &&
        game.warhornTimer <= 0.5 &&
        livingEnemies >= warhornMinEnemies &&
        isActionAllowed(game, 'warhorn', disabledSet) &&
        game.gold >= getActionCost(game, 'warhorn')
      ) {
        if (executeAction(game, 'warhorn')) didSpam = true;
      }
      if (didSpam) continue;
    }

    // 4. Score all valid candidate actions using utility / cost^0.85 (slight preference for affordable steps without starving big spikes)
    let bestAction = null;
    let bestScore = -1;
    let bestCost = Infinity;

    for (const key of ALL_ACTION_KEYS) {
      let w = weights[key] || 0;
      if (key === 'hire:towerArchers') {
        const alive = game.getLivingArchersCount();
        if (desiredArchers > 0 && alive < desiredArchers) {
          w = Math.max(w, (weights.towerArchers || 1) * (alive === 0 ? 4.0 : 2.2));
        } else if (w <= 0) {
          continue;
        }
      } else if (key === 'hire:barracks') {
        const alive = game.getLivingPikemenCount();
        if (desiredPikemen > 0 && alive < desiredPikemen) {
          w = Math.max(w, (weights.barracks || 1) * (alive === 0 ? 3.5 : 1.9));
        } else if (w <= 0) {
          continue;
        }
      } else if (key === 'hire:champion') {
        const alive = game.getLivingChampionsCount();
        if (desiredChampions > 0 && alive < Math.min(desiredChampions, game.getMaxChampions())) {
          w = Math.max(w, (weights.barracks || 1) * 5.0);
        } else if (w <= 0) {
          continue;
        }
      } else if (key === 'repair' || key === 'healDefenders') {
        continue; // handled by reactive thresholds above
      } else if (key === 'warhorn') {
        if (w <= 0 || game.warhornTimer > 1.0 || livingEnemies < warhornMinEnemies) continue;
      } else if (key === 'cataclysm') {
        if (w <= 0 || livingEnemies < cataclysmMinEnemies) continue;
      }

      if (w <= 0) continue;
      if (!isActionAllowed(game, key, disabledSet)) continue;

      const cost = getActionCost(game, key);
      if (!Number.isFinite(cost) || cost <= 0) continue;

      // Apply dynamic game-phase modifiers
      let dynW = w;
      if (key === 'treasury') {
        dynW *= game.tier <= 12 ? treasuryEarlyBoost : 1.0;
      }
      if (key === 'bowPower') {
        const lvl = game.upgrades.bowPower || 0;
        if (lvl >= 3 && lvl <= 6) dynW *= 1.45; // Fire/Twin/Triple/Quad breakpoints
      }
      if (key === 'sharpshooter' && (game.upgrades.sharpshooter || 0) === 4) {
        dynW *= 1.6; // Guaranteed Perfect Overdraw breakpoint
      }
      if (key === 'barracks' && (game.upgrades.barracks || 0) === 5) {
        dynW *= 1.5; // Royal Champion unlock breakpoint
      }
      if (key === 'sunfire' && (game.upgrades.sunfire || 0) <= 2) {
        dynW *= 1.5; // Twin / Triple beam breakpoints
      }
      if (key === 'wallFortify' && hpPct < 0.72) {
        dynW *= 1.5;
      }
      if (key === 'masons' && hpPct < 0.8 && (game.upgrades.masons || 0) < 4) {
        dynW *= 1.4;
      }

      // Utility per cost with slight diminishing marginal return via cost exponent
      const score = dynW / Math.pow(cost, 0.82);
      if (score > bestScore) {
        bestScore = score;
        bestAction = key;
        bestCost = cost;
      }
    }

    if (!bestAction) break;

    if (game.gold >= bestCost) {
      if (!executeAction(game, bestAction)) break;
    } else {
      // Save for top desired action if reasonably close; otherwise buy best affordable fallback
      const affordableCap = Math.max(game.gold * saveHorizonMult, 120);
      if (bestCost <= affordableCap) {
        break; // hold gold to reach bestAction
      }
      // Fallback: buy best currently affordable item with weight > 0
      let fbAction = null;
      let fbScore = -1;
      for (const key of ALL_ACTION_KEYS) {
        if (key === 'repair' || key === 'healDefenders') continue;
        const w = weights[key] || 0;
        if (w <= 0) continue;
        if (key === 'warhorn' && (game.warhornTimer > 1.0 || livingEnemies < warhornMinEnemies)) continue;
        if (key === 'cataclysm' && livingEnemies < cataclysmMinEnemies) continue;
        if (!isActionAllowed(game, key, disabledSet)) continue;
        const cost = getActionCost(game, key);
        if (cost <= game.gold) {
          const sc = w / Math.pow(cost, 0.82);
          if (sc > fbScore) {
            fbScore = sc;
            fbAction = key;
          }
        }
      }
      if (!fbAction || !executeAction(game, fbAction)) break;
    }
  }
}

export const STRATEGY_DEFS = {
  no_upgrades: {
    id: 'no_upgrades',
    label: 'No Upgrades (Control)',
    decide() {},
  },

  marksman: {
    id: 'marksman',
    label: 'Marksman (Bow + Sharp + Brazier + Vet)',
    decide(game, disabled) {
      runWeightedPolicy(
        game,
        {
          bowPower: 10.0,
          sharpshooter: 6.5,
          brazier: 7.5,
          veteran: 8.5,
          treasury: 3.5,
          wallFortify: 1.8,
          masons: 1.2,
          moat: 1.4,
          belltower: 1.5,
          aegis: 3.0,
        },
        { repairHpThreshold: 0.45, desiredArchers: 0, desiredPikemen: 0 },
        disabled
      );
    },
  },

  archer_fortress: {
    id: 'archer_fortress',
    label: 'Archer Fortress (12 Archers + Brazier + Bow + Vet)',
    decide(game, disabled) {
      runWeightedPolicy(
        game,
        {
          towerArchers: 9.5,
          'hire:towerArchers': 11.0,
          brazier: 8.5,
          bowPower: 5.5,
          veteran: 9.0,
          treasury: 4.5,
          belltower: 3.5,
          wallFortify: 2.2,
          masons: 1.6,
          moat: 2.0,
          aegis: 3.2,
          sunfire: 2.8,
        },
        { repairHpThreshold: 0.45, desiredArchers: 12, healDefendersRatio: 0.55 },
        disabled
      );
    },
  },

  turret_engineer: {
    id: 'turret_engineer',
    label: 'Turret Engineer (Ballista + Mortar + Sunfire + Brazier)',
    decide(game, disabled) {
      runWeightedPolicy(
        game,
        {
          bowPower: 3.2,
          towerArchers: 2.4,
          'hire:towerArchers': 3.2,
          ballista: 9.5,
          mortar: 10.5,
          brazier: 9.0,
          sunfire: 11.0,
          veteran: 9.5,
          belltower: 4.0,
          treasury: 4.5,
          moat: 2.5,
          wallFortify: 2.4,
          masons: 1.6,
          aegis: 3.5,
        },
        { repairHpThreshold: 0.45, desiredArchers: 4 },
        disabled
      );
    },
  },

  garrison_wall: {
    id: 'garrison_wall',
    label: 'Garrison Frontline (Pikemen + Champions + Moat + Spikes)',
    decide(game, disabled) {
      runWeightedPolicy(
        game,
        {
          barracks: 10.5,
          'hire:barracks': 9.5,
          'hire:champion': 16.0,
          moat: 8.5,
          gateSpikes: 5.5,
          veteran: 9.0,
          wallFortify: 4.5,
          masons: 3.5,
          treasury: 4.0,
          towerArchers: 3.5,
          'hire:towerArchers': 4.5,
          belltower: 7.0,
          aegis: 6.0,
        },
        { repairHpThreshold: 0.48, desiredPikemen: 8, desiredChampions: 2, desiredArchers: 4, healDefendersRatio: 0.6 },
        disabled
      );
    },
  },

  siege_pyromancer: {
    id: 'siege_pyromancer',
    label: 'Siege Pyromancer (Abilities + Brazier + Warhorn + Cataclysm)',
    decide(game, disabled) {
      runWeightedPolicy(
        game,
        {
          bowPower: 4.5,
          abilities: 11.0,
          brazier: 9.5,
          veteran: 9.5,
          mortar: 6.0,
          treasury: 5.5,
          moat: 2.8,
          wallFortify: 2.5,
          masons: 1.8,
          warhorn: 5.0,
          cataclysm: 8.0,
          aegis: 3.5,
        },
        { repairHpThreshold: 0.48, warhornMinEnemies: 6, cataclysmMinEnemies: 10, spamConsumables: true },
        disabled
      );
    },
  },

  wall_turtle: {
    id: 'wall_turtle',
    label: 'Wall Turtle (Fortify + Masons + Belltower + Aegis + Moat + Spikes)',
    decide(game, disabled) {
      runWeightedPolicy(
        game,
        {
          wallFortify: 9.5,
          masons: 7.5,
          aegis: 12.0,
          belltower: 9.5,
          moat: 7.5,
          gateSpikes: 8.5,
          veteran: 8.5,
          barracks: 5.5,
          'hire:barracks': 6.0,
          'hire:champion': 10.0,
          towerArchers: 4.5,
          'hire:towerArchers': 5.5,
          treasury: 4.5,
        },
        { repairHpThreshold: 0.58, desiredPikemen: 6, desiredChampions: 2, desiredArchers: 6 },
        disabled
      );
    },
  },

  treasury_greed: {
    id: 'treasury_greed',
    label: 'Treasury Greed (Eco Snowball -> Relics & Multipliers)',
    decide(game, disabled) {
      runWeightedPolicy(
        game,
        {
          treasury: 12.0,
          bowPower: 6.0,
          towerArchers: 5.5,
          'hire:towerArchers': 7.5,
          brazier: 7.5,
          sharpshooter: 3.5,
          abilities: 4.5,
          mortar: 6.0,
          ballista: 4.0,
          veteran: 9.5,
          sunfire: 8.5,
          aegis: 7.5,
          moat: 3.0,
          wallFortify: 3.0,
          masons: 2.5,
          belltower: 3.0,
        },
        { repairHpThreshold: 0.45, treasuryEarlyBoost: 2.2, desiredArchers: 10 },
        disabled
      );
    },
  },

  treasury_respec: {
    id: 'treasury_respec',
    label: 'Treasury Greed + 75% Sell-Back Pivot',
    decide(game, disabled) {
      runWeightedPolicy(
        game,
        {
          treasury: 12.5,
          bowPower: 6.0,
          towerArchers: 5.5,
          'hire:towerArchers': 7.5,
          brazier: 7.5,
          sharpshooter: 3.5,
          abilities: 4.5,
          mortar: 6.0,
          ballista: 4.0,
          veteran: 9.5,
          sunfire: 8.5,
          aegis: 7.5,
          moat: 3.0,
          wallFortify: 3.0,
          masons: 2.5,
          belltower: 3.0,
        },
        {
          repairHpThreshold: 0.45,
          treasuryEarlyBoost: 2.2,
          desiredArchers: 10,
          respecTreasuryBelowHp: 0.45,
          respecMinTier: 18,
        },
        disabled
      );
    },
  },

  adaptive_balanced: {
    id: 'adaptive_balanced',
    label: 'Adaptive Counter-Builder',
    decide(game, disabled) {
      const t = game.tier;
      const weights = {
        bowPower: 7.0,
        sharpshooter: t >= 3 ? 4.2 : 0,
        towerArchers: 6.2,
        'hire:towerArchers': 8.0,
        barracks: 4.8,
        'hire:barracks': 5.5,
        'hire:champion': 11.0,
        treasury: t <= 16 ? 7.5 : 4.5,
        wallFortify: 3.4,
        masons: t >= 5 ? 3.2 : 0,
        moat: t >= 6 ? 5.0 : 0,
        gateSpikes: t >= 3 ? 2.4 : 0,
        brazier: t >= 7 ? 7.8 : 0,
        abilities: t >= 7 ? 5.8 : 0,
        ballista: t >= 8 ? 5.6 : 0,
        belltower: t >= 6 ? 6.2 : 0,
        mortar: t >= 15 ? 6.8 : 0,
        veteran: t >= 18 ? 9.5 : 0,
        aegis: t >= 20 ? 7.5 : 0,
        sunfire: t >= 22 ? 7.2 : 0,
        warhorn: t >= 14 ? 3.0 : 0,
        cataclysm: t >= 25 ? 4.5 : 0,
      };
      runWeightedPolicy(
        game,
        weights,
        {
          repairHpThreshold: 0.5,
          desiredArchers: Math.min(12, 2 + Math.floor(t * 0.7)),
          desiredPikemen: Math.min(8, 1 + Math.floor(t * 0.45)),
          desiredChampions: 2,
          healDefendersRatio: 0.55,
          warhornMinEnemies: 14,
          cataclysmMinEnemies: 18,
        },
        disabled
      );
    },
  },

  consumable_loop: {
    id: 'consumable_loop',
    label: 'Consumable Loop Exploiter (Treasury + Cataclysm/Warhorn/Repair)',
    decide(game, disabled) {
      runWeightedPolicy(
        game,
        {
          treasury: 13.0,
          bowPower: 5.5,
          towerArchers: 5.0,
          'hire:towerArchers': 7.5,
          brazier: 9.0,
          abilities: 9.5,
          veteran: 10.0,
          mortar: 5.5,
          wallFortify: 3.5,
          masons: 3.0,
          aegis: 6.5,
          warhorn: 12.0,
          cataclysm: 16.0,
        },
        {
          repairHpThreshold: 0.72,
          treasuryEarlyBoost: 2.3,
          desiredArchers: 10,
          warhornMinEnemies: 4,
          cataclysmMinEnemies: 5,
          spamConsumables: true,
        },
        disabled
      );
    },
  },

  commander_auto: {
    id: 'commander_auto',
    label: 'Commander Auto-Defense (Zero-Bow Garrison + Turrets + Belltower)',
    decide(game, disabled) {
      const t = game.tier;
      runWeightedPolicy(
        game,
        {
          towerArchers: 7.5,
          'hire:towerArchers': 11.0,
          barracks: 6.5,
          'hire:barracks': 9.0,
          'hire:champion': 13.0,
          treasury: t >= 3 && t <= 16 ? 7.0 : 4.0,
          wallFortify: 4.5,
          masons: t >= 5 ? 3.2 : 0,
          belltower: t >= 6 ? 8.5 : 0,
          moat: t >= 6 ? 4.2 : 0,
          brazier: t >= 7 ? 8.0 : 0,
          abilities: t >= 7 ? 6.5 : 0,
          ballista: t >= 8 ? 8.0 : 0,
          mortar: t >= 15 ? 8.0 : 0,
          veteran: t >= 18 ? 10.0 : 0,
          aegis: t >= 20 ? 8.0 : 0,
          sunfire: t >= 22 ? 9.5 : 0,
        },
        {
          repairHpThreshold: 0.55,
          desiredArchers: Math.min(12, 2 + Math.floor(t * 0.85)),
          desiredPikemen: Math.min(8, 2 + Math.floor(t * 0.5)),
          desiredChampions: 2,
          healDefendersRatio: 0.6,
        },
        disabled
      );
    },
  },
};

export function createMonoStrategy(upgradeId) {
  return {
    id: `mono_${upgradeId}`,
    label: `Mono-Stat (${upgradeId})`,
    decide(game, disabled) {
      const weights = { [upgradeId]: 10.0 };
      const opts = { repairHpThreshold: 0 };
      if (upgradeId === 'towerArchers') {
        weights['hire:towerArchers'] = 12.0;
        opts.desiredArchers = 12;
      } else if (upgradeId === 'barracks') {
        weights['hire:barracks'] = 10.0;
        weights['hire:champion'] = 15.0;
        opts.desiredPikemen = 8;
        opts.desiredChampions = 2;
      }
      runWeightedPolicy(game, weights, opts, disabled);
    },
  };
}

export function createGenomeStrategy(genome, label = 'Evolved Policy') {
  return {
    id: 'evolved_genome',
    label,
    decide(game, disabled) {
      runWeightedPolicy(
        game,
        genome.weights,
        {
          repairHpThreshold: genome.repairHpThreshold ?? 0.5,
          desiredArchers: Math.round(genome.desiredArchers ?? 8),
          desiredPikemen: Math.round(genome.desiredPikemen ?? 4),
          desiredChampions: Math.round(genome.desiredChampions ?? 2),
          treasuryEarlyBoost: genome.treasuryEarlyBoost ?? 1.4,
          spamConsumables: Boolean(genome.spamConsumables),
          warhornMinEnemies: genome.warhornMinEnemies ?? 8,
          cataclysmMinEnemies: genome.cataclysmMinEnemies ?? 10,
          respecTreasuryBelowHp: genome.respecTreasuryBelowHp ?? 0,
        },
        disabled
      );
    },
  };
}

export function resolveStrategy(strategyOrSpec) {
  if (typeof strategyOrSpec === 'string') {
    if (STRATEGY_DEFS[strategyOrSpec]) return STRATEGY_DEFS[strategyOrSpec];
    if (strategyOrSpec.startsWith('mono_')) return createMonoStrategy(strategyOrSpec.slice(5));
    throw new Error(`Unknown strategy: ${strategyOrSpec}`);
  }
  if (strategyOrSpec && strategyOrSpec.weights) {
    return createGenomeStrategy(strategyOrSpec, strategyOrSpec.label || 'Evolved Policy');
  }
  return strategyOrSpec;
}
