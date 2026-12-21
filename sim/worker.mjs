// Worker thread entrypoint for parallel batch simulations.
import { parentPort } from 'node:worker_threads';
import { runSingleSimulation } from './runner.mjs';

parentPort.on('message', ({ idx, job }) => {
  try {
    const result = runSingleSimulation(job);
    parentPort.postMessage({ idx, result });
  } catch (err) {
    parentPort.postMessage({ idx, error: err?.stack || String(err) });
  }
});
