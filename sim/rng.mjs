// Deterministic PRNG (Mulberry32) and scoped Math.random override for reproducible sims.
import { resetEntityIds } from '../src/entities.js';

export function createRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function withSeededRandom(seed, fn) {
  const prevRandom = Math.random;
  Math.random = createRng(seed);
  resetEntityIds();
  try {
    return fn();
  } finally {
    Math.random = prevRandom;
  }
}
