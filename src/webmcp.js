import { ABILITY_BASE, CASTLE_TOP_Y, CASTLE_X, GROUND_Y, RIGHT_BARRIER_X, WORLD_H, WORLD_W } from './constants.js';
import { sound } from './audio.js';
import { getUpgradeSellValueFor, UPGRADE_BY_ID, UPGRADE_DEFS } from './upgrades.js';

const VALID_FOCUS_MODES = ['auto', 'air', 'drummers', 'runners', 'bosses', 'catapult'];
const VALID_ABILITIES = ['volley', 'tar', 'catapult', 'gateslam'];
const VALID_GAME_SPEEDS = [1, 2, 4, 8];
const VALID_DIFFICULTIES = ['standard', 'hardcore'];
const VALID_AIM_PARTS = ['head', 'body'];
const VALID_DEFENDER_KINDS = ['archer', 'pikeman', 'champion'];
const VALID_UPGRADE_ACTIONS = ['buy', 'sell'];

const ERROR_SCHEMA = {
  type: 'object',
  properties: {
    error: { type: 'string' },
  },
  required: ['error'],
};

const SUMMARY_PROPERTIES = {
  phase: { type: 'string', enum: ['title', 'playing', 'defeat'] },
  paused: { type: 'boolean' },
  difficulty: { type: 'string', enum: VALID_DIFFICULTIES },
  tier: { type: 'number' },
  elapsedSeconds: { type: 'number' },
  gameSpeed: { type: 'number', enum: VALID_GAME_SPEEDS },
  castleHp: { type: 'number' },
  castleMaxHp: { type: 'number' },
  gold: { type: ['number', 'null'] },
  unlimitedGold: { type: 'boolean' },
  score: { type: 'number' },
  combo: { type: 'number' },
  kills: { type: 'number' },
  enemyCount: { type: 'number' },
  focusTarget: { type: 'string', enum: VALID_FOCUS_MODES },
};

function getSummary(g) {
  return {
    phase: g.phase,
    paused: g.paused,
    difficulty: g.difficulty,
    tier: g.tier,
    elapsedSeconds: Number(g.elapsed.toFixed(1)),
    gameSpeed: g.gameSpeed,
    castleHp: Math.ceil(g.castleHp),
    castleMaxHp: g.castleMaxHp,
    gold: g.unlimitedGold ? null : Math.floor(g.gold),
    unlimitedGold: g.unlimitedGold,
    score: g.score,
    combo: g.combo,
    kills: g.kills,
    enemyCount: g.getLivingEnemyCount(),
    focusTarget: g.focusTarget,
  };
}

function serializeEnemy(e) {
  const head = e.getHeadPos();
  return {
    id: e.id,
    type: e.type,
    name: e.spec.name,
    state: e.state,
    x: Math.round(e.x),
    y: Math.round(e.y),
    head: head ? { x: Math.round(head.x), y: Math.round(head.y) } : null,
    hp: Math.ceil(e.hp),
    maxHp: e.maxHp,
    shieldHp: Math.ceil(e.shieldHp || 0),
    canBeGrabbed: e.canBeGrabbed,
    isHeavy: Boolean(e.spec.isHeavy),
    isFlying: Boolean(e.spec.isFlying),
    isBoss: Boolean(e.spec.isBoss),
  };
}

function pickDefaultAbilityTargetX(g) {
  const live = g.enemies.filter((e) => e.state !== 'dead' && e.x > CASTLE_X + 20 && e.x < WORLD_W - 10);
  if (live.length === 0) return CASTLE_X + 240;
  let bestX = live[0].x;
  let bestCount = -1;
  for (const candidate of live) {
    let count = 0;
    for (const other of live) {
      if (Math.abs(other.x - candidate.x) <= 95) count++;
    }
    if (count > bestCount || (count === bestCount && candidate.x < bestX)) {
      bestCount = count;
      bestX = candidate.x;
    }
  }
  return Math.max(CASTLE_X + 45, Math.min(WORLD_W - 25, bestX));
}

function computeAimPoint(g, enemy, aimPart = 'head', leadTarget = true, power = 1.0) {
  const head = enemy.getHeadPos();
  const bodyX = enemy.x;
  const bodyY = enemy.y - enemy.spec.height * 0.5;
  let targetX = aimPart === 'head' && head ? head.x : bodyX;
  let targetY = aimPart === 'head' && head ? head.y : bodyY;

  if (leadTarget) {
    const vel = g.getEnemyVelocity(enemy);
    const origin = g.getBowOrigin();
    const prevPower = g.bowPower;
    g.bowPower = power;
    const speed = g.getBowSpeed();
    g.bowPower = prevPower;
    const estTime = Math.max(0.05, Math.hypot(targetX - origin.x, targetY - origin.y) / Math.max(120, speed));
    targetX = Math.max(CASTLE_X + 12, Math.min(RIGHT_BARRIER_X, targetX + vel.vx * estTime));
    targetY = Math.max(30, Math.min(GROUND_Y - 4, targetY + vel.vy * estTime));
  }

  return { x: targetX, y: targetY };
}

function serializeArmory(g) {
  const upgrades = UPGRADE_DEFS.map((def) => {
    const level = g.upgrades[def.id] || 0;
    const maxLevel = def.maxLevel || null;
    const unlocked = g.isUpgradeUnlocked(def.id);
    const uses = g.consumableUses?.[def.id] || 0;
    const cost = g.getUpgradeCost(def.id);
    const isMaxed = Boolean(maxLevel && level >= maxLevel);
    const affordable = g.unlimitedGold || (Number.isFinite(cost) && g.gold >= cost);
    let canBuy = unlocked && !isMaxed && affordable && Number.isFinite(cost);
    if (def.combatOnly && g.phase !== 'playing') canBuy = false;
    if (def.id === 'repair' && g.castleHp >= g.castleMaxHp) canBuy = false;
    if (def.id === 'healDefenders' && !g.hasInjuredDefender()) canBuy = false;

    return {
      id: def.id,
      name: def.name,
      category: def.category,
      isConsumable: Boolean(def.isConsumable),
      level,
      maxLevel,
      unlockTier: def.unlockTier || 1,
      unlocked,
      cost: Number.isFinite(cost) ? cost : null,
      sellValue: def.isConsumable || level <= 0 ? 0 : getUpgradeSellValueFor(def, level),
      canBuy,
      affordable,
      description: def.desc(level, uses),
    };
  });

  const defenders = [
    {
      kind: 'archer',
      name: 'Tower Archer',
      living: g.getLivingArchersCount(),
      max: 12,
      cost: g.getHireArcherCost(),
      canHire: g.canHireArcher(),
      affordable: g.unlimitedGold || g.gold >= g.getHireArcherCost(),
    },
    {
      kind: 'pikeman',
      name: 'Gate Pikeman',
      living: g.getLivingPikemenCount(),
      max: 8,
      cost: g.getHirePikemanCost(),
      canHire: g.canHirePikeman(),
      affordable: g.unlimitedGold || g.gold >= g.getHirePikemanCost(),
    },
    {
      kind: 'champion',
      name: 'Royal Champion',
      living: g.getLivingChampionsCount(),
      max: g.getMaxChampions(),
      cost: g.getHireChampionCost(),
      canHire: g.canHireChampion(),
      affordable: g.unlimitedGold || g.gold >= g.getHireChampionCost(),
    },
  ];

  return {
    gold: g.unlimitedGold ? null : Math.floor(g.gold),
    unlimitedGold: g.unlimitedGold,
    tier: g.tier,
    upgrades,
    defenders,
  };
}

/**
 * Registers Stick Bastion gameplay tools with the experimental WebMCP Imperative API.
 * Gracefully no-ops when `document.modelContext` is unavailable.
 */
export function registerWebMcp({ game, syncHud, onStartGame, onAfterPurchase }) {
  // TODO(baseline/document-modelcontext): Remove the 'modelContext' in document feature check.
  if (typeof document === 'undefined' || !('modelContext' in document) || !document.modelContext) {
    return null;
  }

  const modelContext = document.modelContext;
  if (typeof modelContext.registerTool !== 'function') {
    return null;
  }

  const controller = new AbortController();
  const { signal } = controller;

  const tools = [
    {
      name: 'get_game_state',
      description: 'Read the current battlefield state, economy, cooldowns, garrison, and active enemies. Use before deciding combat actions.',
      inputSchema: {
        type: 'object',
        properties: {
          includeEnemies: {
            type: 'boolean',
            default: true,
            description: 'Include active enemies sorted by proximity to the castle.',
          },
          maxEnemies: {
            type: 'integer',
            minimum: 1,
            maximum: 100,
            default: 25,
            description: 'Cap on how many enemies to return.',
          },
        },
      },
      outputSchema: {
        anyOf: [
          {
            type: 'object',
            properties: {
              ...SUMMARY_PROPERTIES,
              headshots: { type: 'number' },
              flings: { type: 'number' },
              accuracy: { type: 'number' },
              activeTool: { type: 'string' },
              targetingAbility: { type: ['string', 'null'] },
              warhornTimer: { type: 'number' },
              condition: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  label: { type: 'string' },
                  wind: { type: 'number' },
                },
                required: ['id', 'label', 'wind'],
              },
              cooldowns: { type: 'object' },
              garrison: { type: 'object' },
              hasSavedRun: { type: 'boolean' },
              world: { type: 'object' },
              enemies: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'number', description: 'Pass to fire_bow or grab_and_fling.' },
                    type: { type: 'string' },
                    name: { type: 'string' },
                    state: { type: 'string' },
                    x: { type: 'number' },
                    y: { type: 'number' },
                    head: {
                      type: ['object', 'null'],
                      properties: { x: { type: 'number' }, y: { type: 'number' } },
                    },
                    hp: { type: 'number' },
                    maxHp: { type: 'number' },
                    shieldHp: { type: 'number' },
                    canBeGrabbed: { type: 'boolean' },
                    isHeavy: { type: 'boolean' },
                    isFlying: { type: 'boolean' },
                    isBoss: { type: 'boolean' },
                  },
                  required: ['id', 'type', 'state', 'x', 'y', 'hp', 'maxHp', 'canBeGrabbed'],
                },
              },
              enemiesTruncated: { type: 'boolean' },
            },
            required: ['phase', 'paused', 'tier', 'castleHp', 'castleMaxHp', 'gold', 'score', 'enemyCount'],
          },
          ERROR_SCHEMA,
        ],
      },
      execute(input = {}) {
        const includeEnemies = input.includeEnemies !== false;
        const rawMax = Number(input.maxEnemies);
        const maxEnemies = Math.max(1, Math.min(100, Number.isFinite(rawMax) ? Math.floor(rawMax) : 25));
        const cooldowns = {};
        for (const key of VALID_ABILITIES) {
          cooldowns[key] = {
            unlocked: game.isAbilityUnlocked(key),
            unlockTier: ABILITY_BASE[key].unlockTier,
            remainingSeconds: Number(Math.max(0, game.cooldowns[key]).toFixed(1)),
            maxSeconds: Number(game.getAbilityCooldownMax(key).toFixed(1)),
            ready: game.isAbilityUnlocked(key) && game.cooldowns[key] <= 0,
          };
        }

        const liveEnemies = game.enemies.filter((e) => e.state !== 'dead');
        liveEnemies.sort((a, b) => a.x - b.x);
        const accuracy = game.arrowsFired > 0 ? Math.round((game.arrowsHit / game.arrowsFired) * 100) : 0;

        return {
          ...getSummary(game),
          headshots: game.headshots,
          flings: game.flings,
          accuracy,
          activeTool: game.activeTool,
          targetingAbility: game.targetingAbility,
          warhornTimer: Number(Math.max(0, game.warhornTimer).toFixed(1)),
          condition: {
            id: game.condition.id,
            label: game.condition.label,
            wind: game.condition.wind,
          },
          cooldowns,
          garrison: {
            archers: { living: game.getLivingArchersCount(), max: 12 },
            pikemen: { living: game.getLivingPikemenCount(), max: 8 },
            champions: { living: game.getLivingChampionsCount(), max: game.getMaxChampions() },
          },
          hasSavedRun: Boolean(game.loadSavedRun()),
          world: {
            width: WORLD_W,
            height: WORLD_H,
            groundY: GROUND_Y,
            castleX: CASTLE_X,
            castleTopY: CASTLE_TOP_Y,
            bowOrigin: game.getBowOrigin(),
          },
          ...(includeEnemies ? { enemies: liveEnemies.slice(0, maxEnemies).map(serializeEnemy) } : {}),
          enemiesTruncated: includeEnemies && liveEnemies.length > maxEnemies,
        };
      },
      annotations: { readOnlyHint: true },
    },
    {
      name: 'start_game',
      description: 'Start a new Stick Bastion run or resume an existing saved run.',
      inputSchema: {
        type: 'object',
        properties: {
          difficulty: {
            type: 'string',
            enum: VALID_DIFFICULTIES,
            default: 'standard',
            description: 'Difficulty level for a new run.',
          },
          resume: {
            type: 'boolean',
            default: false,
            description: 'Resume the saved run instead of starting fresh.',
          },
        },
      },
      execute(input = {}) {
        const difficulty = input.difficulty ?? 'standard';
        if (!VALID_DIFFICULTIES.includes(difficulty)) {
          return { error: `Invalid difficulty "${difficulty}".`, allowedDifficulties: VALID_DIFFICULTIES };
        }
        const resume = Boolean(input.resume);
        const started = onStartGame({ difficulty, resume });
        if (!started) {
          return { error: 'No saved run available to resume.', ...getSummary(game) };
        }
        syncHud(game);
        return getSummary(game);
      },
      annotations: { readOnlyHint: false },
    },
    {
      name: 'set_game_controls',
      description: 'Adjust pause state, simulation speed, or AI turret focus priority.',
      inputSchema: {
        type: 'object',
        properties: {
          paused: {
            type: 'boolean',
            description: 'Pause or resume active gameplay.',
          },
          gameSpeed: {
            type: 'integer',
            enum: VALID_GAME_SPEEDS,
            description: 'Simulation speed multiplier.',
          },
          focusTarget: {
            type: 'string',
            enum: VALID_FOCUS_MODES,
            description: 'Priority target class for automated archers, turrets, and Sunfire Obelisk.',
          },
        },
      },
      execute(input = {}) {
        if (typeof input.paused === 'boolean' && game.phase === 'playing') {
          game.paused = input.paused;
        }
        if (input.gameSpeed !== undefined) {
          const speed = Number(input.gameSpeed);
          if (!VALID_GAME_SPEEDS.includes(speed)) {
            return { error: `Invalid gameSpeed "${input.gameSpeed}".`, allowedSpeeds: VALID_GAME_SPEEDS };
          }
          game.setGameSpeed(speed);
        }
        if (input.focusTarget !== undefined) {
          if (!VALID_FOCUS_MODES.includes(input.focusTarget)) {
            return { error: `Invalid focusTarget "${input.focusTarget}".`, allowedFocusModes: VALID_FOCUS_MODES };
          }
          game.setFocusTarget(input.focusTarget);
        }
        syncHud(game);
        return getSummary(game);
      },
      annotations: { readOnlyHint: false },
    },
    {
      name: 'fire_bow',
      description: 'Fire the castle longbow at an active enemy or at explicit battlefield coordinates.',
      inputSchema: {
        type: 'object',
        properties: {
          enemyId: {
            type: 'integer',
            description: 'Target enemy ID from get_game_state. Auto-aims for gravity and wind.',
          },
          aimPart: {
            type: 'string',
            enum: VALID_AIM_PARTS,
            default: 'head',
            description: 'Part of the target enemy to aim at.',
          },
          leadTarget: {
            type: 'boolean',
            default: true,
            description: 'Compensate for enemy movement while the arrow is in flight.',
          },
          x: {
            type: 'number',
            minimum: CASTLE_X + 8,
            maximum: WORLD_W,
            description: 'Horizontal world coordinate when firing without enemyId.',
          },
          y: {
            type: 'number',
            minimum: 0,
            maximum: WORLD_H,
            description: 'Vertical world coordinate when firing without enemyId.',
          },
          power: {
            type: 'number',
            minimum: 0.35,
            maximum: 1.0,
            default: 1.0,
            description: 'Bow draw strength.',
          },
          overdraw: {
            type: 'boolean',
            default: false,
            description: 'Hold the bow draw in real time until the golden Overdraw sweet spot before releasing.',
          },
        },
      },
      async execute(input = {}, options = {}) {
        const execSignal = options?.signal;
        if (game.phase !== 'playing' || game.paused) {
          return { error: game.paused ? 'Game is paused.' : `Cannot fire while phase is "${game.phase}".` };
        }

        const wantOverdraw = Boolean(input.overdraw);
        const rawPower = wantOverdraw ? 1.0 : input.power === undefined ? 1.0 : Number(input.power);
        if (!Number.isFinite(rawPower)) {
          return { error: 'Bow power must be a finite number.' };
        }
        const power = Math.max(0.35, Math.min(1.0, rawPower));
        const aimPart = input.aimPart ?? 'head';
        if (input.enemyId !== undefined && !VALID_AIM_PARTS.includes(aimPart)) {
          return { error: `Invalid aimPart "${aimPart}".`, allowedAimParts: VALID_AIM_PARTS };
        }
        const leadTarget = input.leadTarget !== false;

        let aimPoint = null;
        let targetedEnemy = null;

        if (input.enemyId !== undefined) {
          targetedEnemy = game.enemies.find((e) => e.id === Number(input.enemyId) && e.state !== 'dead');
          if (!targetedEnemy) {
            return { error: `Living enemy ${input.enemyId} not found.` };
          }
          aimPoint = computeAimPoint(game, targetedEnemy, aimPart, leadTarget, power);
        } else if (Number.isFinite(Number(input.x)) && Number.isFinite(Number(input.y))) {
          aimPoint = {
            x: Math.max(CASTLE_X + 8, Math.min(WORLD_W, Number(input.x))),
            y: Math.max(0, Math.min(WORLD_H, Number(input.y))),
          };
        } else {
          return { error: 'Provide either enemyId or both x and y world coordinates.' };
        }

        if (wantOverdraw) {
          if (execSignal?.aborted) execSignal.throwIfAborted();
          if (!game.startBowDraw(aimPoint)) {
            return { error: 'Could not start drawing the bow right now.' };
          }
          syncHud(game);

          const startMs = Date.now();
          const maxWaitMs = 3000;
          let aborted = false;
          let isOverdraw = false;

          await new Promise((resolve, reject) => {
            let timerId = null;

            const cleanup = () => {
              if (timerId !== null) {
                clearTimeout(timerId);
                timerId = null;
              }
              if (execSignal) {
                execSignal.removeEventListener('abort', onAbort);
              }
            };

            const onAbort = () => {
              aborted = true;
              cleanup();
              game.cancelActiveInputs();
              syncHud(game);
              reject(execSignal.reason ?? new DOMException('Aborted', 'AbortError'));
            };

            if (execSignal) {
              if (execSignal.aborted) {
                onAbort();
                return;
              }
              execSignal.addEventListener('abort', onAbort, { once: true });
            }

            const tick = () => {
              if (aborted) return;
              if (game.phase !== 'playing' || game.paused || !game.isDrawingBow) {
                cleanup();
                resolve();
                return;
              }
              if (targetedEnemy) {
                if (targetedEnemy.state === 'dead') {
                  cleanup();
                  resolve();
                  return;
                }
                aimPoint = computeAimPoint(game, targetedEnemy, aimPart, leadTarget, game.bowPower);
                game.pointerWorld = aimPoint;
                game.updateBowAim(aimPoint);
              }
              if (game.isOverdrawSweetSpot()) {
                isOverdraw = true;
                cleanup();
                resolve();
                return;
              }
              if (Date.now() - startMs >= maxWaitMs) {
                cleanup();
                resolve();
                return;
              }
              timerId = setTimeout(tick, 16);
            };

            tick();
          });

          if (targetedEnemy && targetedEnemy.state === 'dead') {
            game.cancelActiveInputs();
            syncHud(game);
            return { error: `Enemy ${targetedEnemy.id} died while drawing the bow.`, ...getSummary(game) };
          }

          if (game.phase !== 'playing' || game.paused || !game.isDrawingBow) {
            return { error: 'Bow draw was interrupted before release.', ...getSummary(game) };
          }

          const releasePower = game.bowPower;
          game.releaseBowDraw();
          syncHud(game);

          return {
            aimPoint: { x: Math.round(aimPoint.x), y: Math.round(aimPoint.y) },
            enemyId: targetedEnemy ? targetedEnemy.id : null,
            power: Number(releasePower.toFixed(2)),
            overdraw: isOverdraw,
            drawDurationMs: Date.now() - startMs,
            ...getSummary(game),
          };
        }

        game.pointerWorld = aimPoint;
        game.isDrawingBow = true;
        game.bowPower = power;
        game.overdrawTimer = 0;
        game.updateBowAim(aimPoint);
        const isOverdraw = game.isOverdrawSweetSpot();
        game.firePlayerBow();
        game.isDrawingBow = false;
        game.bowPower = 0.35;
        syncHud(game);

        return {
          aimPoint: { x: Math.round(aimPoint.x), y: Math.round(aimPoint.y) },
          enemyId: targetedEnemy ? targetedEnemy.id : null,
          power,
          overdraw: isOverdraw,
          ...getSummary(game),
        };
      },
      annotations: { readOnlyHint: false },
    },
    {
      name: 'grab_and_fling',
      description: 'Grab a grabbable enemy and fling them skyward for fall and splash damage.',
      inputSchema: {
        type: 'object',
        properties: {
          enemyId: {
            type: 'integer',
            description: 'Target enemy ID from get_game_state.',
          },
          vx: {
            type: 'number',
            minimum: -950,
            maximum: 950,
            default: 420,
            description: 'Horizontal launch velocity (positive throws right, away from the castle).',
          },
          vy: {
            type: 'number',
            minimum: -1100,
            maximum: 400,
            default: -820,
            description: 'Vertical launch velocity (negative throws upward).',
          },
        },
        required: ['enemyId'],
      },
      execute(input = {}) {
        if (game.phase !== 'playing' || game.paused) {
          return { error: game.paused ? 'Game is paused.' : `Cannot fling while phase is "${game.phase}".` };
        }
        const e = game.enemies.find((en) => en.id === Number(input.enemyId) && en.state !== 'dead');
        if (!e) {
          return { error: `Living enemy ${input.enemyId} not found.` };
        }
        if (!e.canBeGrabbed) {
          return { error: `Enemy ${e.id} (${e.type}) cannot be grabbed right now.` };
        }
        const vx = Math.max(-950, Math.min(950, Number.isFinite(Number(input.vx)) ? Number(input.vx) : 420));
        const vy = Math.max(-1100, Math.min(400, Number.isFinite(Number(input.vy)) ? Number(input.vy) : -820));
        e.state = 'flung';
        e.wasGrabFlung = true;
        e.vx = vx;
        e.vy = vy;
        e.vRot = (vx >= 0 ? 1 : -1) * 8;
        e.peakAirY = e.y;
        sound.playGrab();
        syncHud(game);
        return { enemyId: e.id, vx, vy, ...getSummary(game) };
      },
      annotations: { readOnlyHint: false },
    },
    {
      name: 'use_ability',
      description: 'Activate an unlocked siege power when it is off cooldown.',
      inputSchema: {
        type: 'object',
        properties: {
          ability: {
            type: 'string',
            enum: VALID_ABILITIES,
            description: 'Siege ability to cast.',
          },
          targetX: {
            type: 'number',
            minimum: CASTLE_X + 45,
            maximum: WORLD_W - 25,
            description: 'Horizontal impact zone for targeted powers. Omit to target the densest enemy cluster.',
          },
        },
        required: ['ability'],
      },
      execute(input = {}) {
        if (game.phase !== 'playing' || game.paused) {
          return { error: game.paused ? 'Game is paused.' : `Cannot use abilities while phase is "${game.phase}".` };
        }
        const key = input.ability;
        if (!VALID_ABILITIES.includes(key)) {
          return { error: `Invalid ability "${key}".`, allowedAbilities: VALID_ABILITIES };
        }
        if (!game.isAbilityUnlocked(key)) {
          return { error: `Ability "${key}" unlocks at Tier ${ABILITY_BASE[key].unlockTier}.` };
        }
        if (game.cooldowns[key] > 0) {
          return { error: `Ability "${key}" is on cooldown (${game.cooldowns[key].toFixed(1)}s remaining).` };
        }

        let targetX = null;
        if (key === 'volley' || key === 'catapult') {
          targetX = Number.isFinite(Number(input.targetX))
            ? Math.max(CASTLE_X + 45, Math.min(WORLD_W - 25, Number(input.targetX)))
            : pickDefaultAbilityTargetX(game);
          game.executeTargetedAbility(key, targetX);
        } else {
          game.activateAbility(key, false);
        }
        game.targetingAbility = null;
        syncHud(game);

        return { ability: key, targetX: targetX === null ? null : Math.round(targetX), ...getSummary(game) };
      },
      annotations: { readOnlyHint: false },
    },
    {
      name: 'get_armory',
      description: 'Inspect Armory upgrades, consumables, and hireable defenders with their costs and availability. Use before purchasing or hiring.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
      outputSchema: {
        anyOf: [
          {
            type: 'object',
            properties: {
              gold: { type: ['number', 'null'] },
              unlimitedGold: { type: 'boolean' },
              tier: { type: 'number' },
              upgrades: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string', description: 'Pass to buy_upgrade.' },
                    name: { type: 'string' },
                    category: { type: 'string' },
                    isConsumable: { type: 'boolean' },
                    level: { type: 'number' },
                    maxLevel: { type: ['number', 'null'] },
                    unlockTier: { type: 'number' },
                    unlocked: { type: 'boolean' },
                    cost: { type: ['number', 'null'] },
                    sellValue: { type: 'number' },
                    canBuy: { type: 'boolean' },
                    affordable: { type: 'boolean' },
                    description: { type: 'string' },
                  },
                  required: ['id', 'name', 'category', 'level', 'unlocked', 'canBuy', 'affordable'],
                },
              },
              defenders: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    kind: { type: 'string', enum: VALID_DEFENDER_KINDS, description: 'Pass to hire_defender.' },
                    name: { type: 'string' },
                    living: { type: 'number' },
                    max: { type: 'number' },
                    cost: { type: 'number' },
                    canHire: { type: 'boolean' },
                    affordable: { type: 'boolean' },
                  },
                  required: ['kind', 'living', 'max', 'cost', 'canHire', 'affordable'],
                },
              },
            },
            required: ['gold', 'tier', 'upgrades', 'defenders'],
          },
          ERROR_SCHEMA,
        ],
      },
      execute() {
        return serializeArmory(game);
      },
      annotations: { readOnlyHint: true },
    },
    {
      name: 'buy_upgrade',
      description: 'Purchase an Armory upgrade or consumable, or sell one rank for a 75% gold refund.',
      inputSchema: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'Upgrade ID from get_armory.',
          },
          action: {
            type: 'string',
            enum: VALID_UPGRADE_ACTIONS,
            default: 'buy',
            description: 'Whether to buy or refund one rank.',
          },
        },
        required: ['id'],
      },
      execute(input = {}) {
        const id = input.id;
        if (typeof id !== 'string' || !UPGRADE_BY_ID.has(id)) {
          return { error: `Unknown upgrade id "${id}".` };
        }
        const action = input.action ?? 'buy';
        if (!VALID_UPGRADE_ACTIONS.includes(action)) {
          return { error: `Invalid action "${action}".`, allowedActions: VALID_UPGRADE_ACTIONS };
        }
        const success = action === 'sell' ? game.sellUpgrade(id) : game.buyUpgrade(id);
        if (!success) {
          return {
            error: `Could not ${action} "${id}". Check unlock tier, gold, max level, or condition.`,
            ...getSummary(game),
          };
        }
        onAfterPurchase?.();
        syncHud(game);
        return {
          action,
          id,
          newLevel: game.upgrades[id] || 0,
          ...getSummary(game),
        };
      },
      annotations: { readOnlyHint: false },
    },
    {
      name: 'hire_defender',
      description: 'Hire a garrison defender using gold.',
      inputSchema: {
        type: 'object',
        properties: {
          kind: {
            type: 'string',
            enum: VALID_DEFENDER_KINDS,
            description: 'Defender class to recruit.',
          },
        },
        required: ['kind'],
      },
      execute(input = {}) {
        const kindMap = {
          archer: 'towerArchers',
          pikeman: 'barracks',
          champion: 'champion',
        };
        const mapped = kindMap[input.kind];
        if (!mapped) {
          return { error: `Invalid defender kind "${input.kind}".`, allowedKinds: VALID_DEFENDER_KINDS };
        }
        if (!game.hireDefender(mapped)) {
          return {
            error: `Could not hire ${input.kind}. Check capacity, champion unlock, or gold.`,
            ...getSummary(game),
          };
        }
        onAfterPurchase?.();
        syncHud(game);
        return {
          kind: input.kind,
          garrison: {
            archers: game.getLivingArchersCount(),
            pikemen: game.getLivingPikemenCount(),
            champions: game.getLivingChampionsCount(),
          },
          ...getSummary(game),
        };
      },
      annotations: { readOnlyHint: false },
    },
  ];

  const registered = [];
  for (const tool of tools) {
    try {
      modelContext.registerTool(tool, { signal });
      registered.push(tool.name);
    } catch (err) {
      console.warn(`WebMCP: failed to register tool "${tool.name}"`, err);
    }
  }

  return {
    tools: registered,
    abort: () => controller.abort(),
  };
}
