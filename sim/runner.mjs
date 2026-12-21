// Single-run and parallel worker-pool runner for headless Stick Bastion simulations.
import os from 'node:os';
import { Worker } from 'node:worker_threads';
import { SIEGE_CONDITIONS, TIER_DURATION } from '../src/constants.js';
import { sound } from '../src/audio.js';
import { Game } from '../src/game.js';
import { CombatController } from './controllers.mjs';
import { withSeededRandom } from './rng.mjs';
import { resolveStrategy } from './strategies.mjs';
import { TelemetryCollector } from './telemetry.mjs';

const NOOP_CALLBACKS = {
  onHudUpdate() {},
  onWaveBanner() {},
  onGameEnd() {},
};

export function runSingleSimulation({
  seed = 1,
  difficulty = 'standard',
  skill = 'skilled',
  strategy = 'adaptive_balanced',
  maxTier = 70,
  dt = 1 / 60,
  decisionInterval = 0.5,
  disabledUpgrades = null,
  conditionOverride = null,
  headless = true,
  includeTierSnapshots = false,
} = {}) {
  sound.muted = true;
  const disabledSet = disabledUpgrades && disabledUpgrades.length > 0 ? new Set(disabledUpgrades) : null;
  const stratObj = resolveStrategy(strategy);

  return withSeededRandom(seed, () => {
    const telemetry = new TelemetryCollector();
    const game = new Game(NOOP_CALLBACKS, { headless, telemetry });
    telemetry.bindGame(game);
    game.reset(difficulty, false);

    const controller = new CombatController(skill);
    const maxTime = (maxTier - 1) * TIER_DURATION;
    let decisionTimer = 0;
    let lastTier = game.tier;
    let sampleTick = 0;

    // Initial purchase check at t=0
    stratObj.decide(game, disabledSet);

    while (game.phase === 'playing' && game.elapsed < maxTime) {
      if (conditionOverride && game.tier >= 4) {
        game.condition = SIEGE_CONDITIONS[conditionOverride] || SIEGE_CONDITIONS.calm;
      }

      controller.update(game, dt);
      game._updateStep(dt);

      if (conditionOverride && game.tier >= 4) {
        game.condition = SIEGE_CONDITIONS[conditionOverride] || SIEGE_CONDITIONS.calm;
      }

      sampleTick++;
      if (sampleTick >= 6) {
        sampleTick = 0;
        telemetry.tickSample(game);
      }

      decisionTimer += dt;
      if (decisionTimer >= decisionInterval || game.tier > lastTier) {
        decisionTimer = 0;
        lastTier = game.tier;
        if (game.phase === 'playing') {
          stratObj.decide(game, disabledSet);
        }
      }
    }

    telemetry.tickSample(game);
    const terminatedBy = game.phase === 'defeat' ? 'defeat' : 'cap_reached';
    const summary = telemetry.summarize(game, terminatedBy);
    summary.seed = seed;
    summary.skill = typeof skill === 'string' ? skill : skill.id;
    summary.strategy = stratObj.id;
    if (!includeTierSnapshots) {
      delete summary.tierSnapshots;
    }
    return summary;
  });
}

export async function runBatchParallel(jobs, { concurrency = Math.max(1, Math.min(os.cpus().length - 1, 8)) } = {}) {
  if (jobs.length === 0) return [];
  const workerCount = Math.min(concurrency, jobs.length);
  if (workerCount <= 1) {
    return jobs.map((job) => runSingleSimulation(job));
  }

  const workerUrl = new URL('./worker.mjs', import.meta.url);
  const results = new Array(jobs.length);
  let nextIdx = 0;

  return new Promise((resolve, reject) => {
    let completed = 0;
    let settled = false;
    const workers = [];

    const cleanup = () => {
      for (const w of workers) {
        w.terminate().catch(() => {});
      }
    };

    const dispatch = (worker) => {
      if (nextIdx >= jobs.length) return;
      const idx = nextIdx++;
      worker.postMessage({ idx, job: jobs[idx] });
    };

    for (let i = 0; i < workerCount; i++) {
      const worker = new Worker(workerUrl, { execArgv: [] });
      workers.push(worker);

      worker.on('message', ({ idx, result, error }) => {
        if (settled) return;
        if (error) {
          settled = true;
          cleanup();
          reject(new Error(error));
          return;
        }
        results[idx] = result;
        completed++;
        if (completed === jobs.length) {
          settled = true;
          cleanup();
          resolve(results);
        } else {
          dispatch(worker);
        }
      });

      worker.on('error', (err) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      });

      dispatch(worker);
    }
  });
}
