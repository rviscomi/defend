# Stick Bastion — Balance Playbook & Simulation Guide

This playbook defines what **"well balanced"** means for *Stick Bastion*, documents the math behind the Endless difficulty curve, records the before/after Scope B rebalance results, and explains how to run the headless simulation and automated regression test suite whenever mechanics or Armory numbers change.

---

## 1. What "Balanced" Means: The 7-Pillar Contract

*Stick Bastion* is an endless action + tower-defense hybrid combining manual skill (Longbow headshots, Overdraw timing, Sapper keg-sniping, Grab & Fling, Siege Powers `Q`/`W`/`E`/`R`, AI Focus Fire `0`–`5`) with Armory economy (21 upgrades/consumables/relics, garrison hiring vs. training, 75% sell-back respec) against 12 enemy classes and 4 Siege Conditions.

A release is considered **balanced** when it satisfies all seven measurable pillars:

| # | Pillar | Target Contract |
| :-: | :--- | :--- |
| **1** | **Bounded Endless Curve** | Every legal strategy — including TAS and evolutionary optimizers — must eventually lose (`0%` cap rate by Tier 60). Standard targets: `no_upgrades` T5–8, `casual` T13–26, `skilled` T24–40, `pro`/`evolved` T35–50. |
| **2** | **Strategic Diversity** | ≥ 4–5 distinct build archetypes finish within ~25–28% of the top strategy's median Tier; all core archetypes reach past Tier 20 Relics; adaptive builds beat mono-stat spam by ≥ 40%; consumable spamming does not beat balanced builds. |
| **3** | **Active Agency vs. Automation** | Monotonic skill gradient (`tas >= pro >= skilled > casual > idle`). Zero-bow Commander (`commander_auto`) is viable from Tier 1 (~60–80% of skilled active), but never #1. |
| **4** | **Armory Economy Health** | Zero mandatory auto-win crutches (leave-one-out ablation ≤ 20–25% of top Tier); consumables & defender hires remain tactical (no late-tier cost inversion); Score tracks survival/skill fairly across archetypes. |
| **5** | **Enemy Roster & Counter-Play** | No single enemy class deals `> 45–48%` of wall damage across standard archetypes; late specialists (`lancer`, `glider`, `ram`, `juggernaut`, `warlord`) exert meaningful pressure (`≥ 15%` wall damage + defender attrition); each build loses to its intended counters. |
| **6** | **Pacing, Attrition & Fairness** | Gradual siege tension (average archetype Time-to-Collapse from first dip below 75% HP `≥ 18s`, no instant 1-frame dam-breaks) and low RNG dominance (`CV ≤ 15%` on core builds). |
| **7** | **Difficulty Calibration** | Hardcore shifts median survival to **~65–78%** of Standard across skilled archetypes while preserving ≥ 4 viable builds (T16+ Hardcore) and `0%` infinite runs. |

---

## 2. The Ideal 4-Act Difficulty Curve & Scaling Math

### Four-Act Arc (Standard Mode)

1. **Act I — Onboarding (Tiers 1–8 · 0:00–3:20 at 1×)**: Teaches all 12 enemy classes without unfair early wipes. Starting gold (`100g` Std / `85g` HC) and accessible first garrison hires (`35g`) allow both active bow and zero-bow Commander openings.
2. **Act II — Build Identity & Sawtooth Tension (Tiers 9–19 · 3:20–8:00)**: Unlocks Siege Powers, Braziers, Belltower, Mortar, and Veteran Mastery. Discrete purchase spikes push the player ahead briefly before enemy escalation and Warlords catch back up.
3. **Act III — Relic Climax & Attrition (Tiers 20–32 · 8:00–13:20)**: Gate Slam (T20), Aegis Citadel Ward (T20), Sunfire Obelisk (T22), and Rain of Ruin (T25) stabilize a pressured keep and buy 6–12 intense tiers of siege attrition.
4. **Act IV — Inevitable Collapse (Tiers 33–50+ · 13:20–21:00)**: Smooth post-Tier-20 acceleration ensures every build eventually buckles cleanly under overwhelming HP and frontline overflow (`4` melee block cap per Pikeman, `10` per Champion).

### The Core Asymptotic Inequality

Let per-tier Endless enemy HP grow by $h$, base enemy gold grow by $g$, and upgrade $i$ have power-per-gold elasticity $\alpha_i = \frac{\ln(\text{powerMult}_i)}{\ln(\text{costScale}_i)}$. To guarantee a finite ceiling while preserving rewarding mid-game scaling:

$$\sum_{i \in \text{stack}} \alpha_i \;<\; \frac{\ln(h)}{\ln(g)} \cdot (1 - \alpha_{\text{treas}})$$

Companion structural invariants enforced in `src/`:
* **Capped Multiplicative Accelerators**: `Royal Treasury` caps at Rank 6 (`maxLevel: 6`, $\alpha_{\text{treas}} = 0$ asymptotically) and `Flaming Braziers` caps at Rank 5 (`maxLevel: 5`), preventing unbounded multi-axis fire/gold runaways.
* **No Consumable or Rehire Cost Inversion**: Consumables scale at `1.14–1.15^tier` **plus** per-use escalation (`1.22×`–`1.40×` per use, persisted in saves), and defender hires scale at `1.11–1.12^tier` (`≥` Endless gold growth `1.08^tier`).
* **No Uncapped `% Max HP` Damage**: Sapper keg chain blasts cap `% Max HP` against player-upgrade scaling (and damage intercepting Pikemen); knockup fall damage uses `% Max HP` only for manual player Grab & Fling, not incidental turret/ability knockups.
* **Hardcore Scales Exponentially, Not Just at Tier 1**: Hardcore uses a steeper post-Tier-10 exponent (`hpRate 1.33` vs `1.235`, `dmgRate 1.22` vs `1.16`) paired with mild early multipliers (`1.12×` HP/Dmg, `0.90×` gold), producing a consistent ~70–75% survival ratio without a Tier 4–5 casual brick wall.

---

## 3. Running Simulations & Regression Tests

All tooling is zero-dependency Node.js (v22+) ESM under `sim/` and executes the **real `src/game.js` 60Hz engine** headless with deterministic seeded PRNG (`Mulberry32`) and multi-core `node:worker_threads`.

```bash
# 1. Fast automated 7-pillar balance & determinism regression gate (~18s)
node --test sim/test-balance.mjs

# 2. Instant closed-form elasticity, synergy cluster, and economy audit (<1s)
node sim/analyze-math.mjs

# 3. Determinism & headless-vs-full fidelity verification (~4s)
node sim/run-suite.mjs --fidelity

# 4. Full Strategy x Skill x Difficulty matrix + Upgrade & Siege Condition ablations (~2.5m)
node sim/run-suite.mjs --matrix --ablations --seeds 24 --max-tier 65

# 5. Evolutionary meta-breaker optimizer (actively hunts for exploits across 4 regimes, ~4m)
node sim/run-suite.mjs --optimizer --max-tier 65

# 6. Full suite with JSON export (write to /tmp or scratch dir outside git)
node sim/run-suite.mjs --all --seeds 24 --max-tier 65 --out /tmp/stick_bastion_sim.json
```

### Simulation Modules (`sim/`)

* `sim/analyze-math.mjs` — Closed-form elasticity tables, synergy stack break-even checks, tier economy curves, and Treasury payback horizons.
* `sim/rng.mjs` — Deterministic Mulberry32 PRNG and `withSeededRandom` helper (resets entity IDs for exact replay).
* `sim/telemetry.mjs` — Per-source effective damage, per-enemy wall/defender damage, gold flow, Time-to-Collapse, and final-15s lethal autopsies.
* `sim/controllers.mjs` — 6 mechanical skill profiles (`pure_afk`, `idle_commander`, `casual`, `skilled`, `pro_sharpshooter`, `tas_ceiling`) driving real `Game` pointer/bow/fling/ability/focus APIs.
* `sim/strategies.mjs` — 12 Armory build archetypes (`marksman`, `archer_fortress`, `turret_engineer`, `garrison_wall`, `siege_pyromancer`, `wall_turtle`, `treasury_greed`, `treasury_respec`, `adaptive_balanced`, `commander_auto`, `consumable_loop`, `no_upgrades`), `mono_<id>` controls, and evolvable genome policies.
* `sim/runner.mjs` & `sim/worker.mjs` — Single-run and parallel worker-pool execution harness.
* `sim/optimizer.mjs` — Evolutionary `(μ + λ)` strategy searcher validated on unseen holdout seeds.
* `sim/run-suite.mjs` — Master CLI orchestrator.
* `sim/test-balance.mjs` — Automated `node:test` regression suite guarding determinism, headless fidelity, economy invariants, and all 7 balance pillars.

---

## 4. Before vs. After Rebalance Summary

The initial baseline simulation (7,300+ runs) scored **0/7 pillars passing** due to four simultaneous infinite-scaling loops, a Tier 4–6 Hardcore casual brick wall, melee builds stalling at Tier 14 against Archers/Catapults (99.6% of wall damage), eclipsed heavy turrets (`ballista` 0.9% dmg), and toothless Climbers/Warlords.

After applying the Scope B economy and mechanical rebalance:

| Metric | Baseline (Before) | Rebalanced (After) | Status |
| :--- | :---: | :---: | :---: |
| Standard `skilled` top archetypes | Tier 70–120+ (**95–100% infinite**) | **Tier 23.8–38.1** (`0%` cap) | **PASS** |
| Evolutionary Meta-Breaker (Std / HC) | Tier 70 (**100% infinite**) | **Tier 37.4** Std / **27.4** HC (`0%` cap) | **PASS** |
| Hardcore / Standard ratio (`skilled`) | 100% (`skilled`) / 7–12% (`casual`) | **~72–76%** across archetypes (`73.2%` evolved) | **PASS** |
| Viable archetypes within ~26% of top | 0 (split: infinite vs. Tier 14) | **7 distinct archetypes** (T27.8–38.1), all 8 ≥ T23.8 | **PASS** |
| Adaptive vs. best Mono-Stat (`bowPower`) | ∞ vs. T24.0 | **T38.1 vs. T17.6** (`+116%` edge) | **PASS** |
| Zero-bow Commander (`commander_auto`) | Tier 2.0–2.5 (unplayable) | **Tier 25.6** (`67%` of active skilled) | **PASS** |
| Consumable spam exploit (`consumable_loop`) | Infinite (`51.9%` `cataclysm` dmg) | **Tier 27.5** (trails balanced builds) | **PASS** |
| `turret_engineer` Ballista + Mortar share | `0.9%` + `6.3%` | **`19.4%` + `15.9%`** | **PASS** |
| Enemy wall damage diversity (top threat) | `95.1%` from 4 early units (`climber` 0%) | Balanced: `lancer` 29.6%, `catapult` 27.8%, `ram` 14.3%, `glider` 12.3%, `juggernaut` 10.5% | **PASS** |
| `adaptive_balanced` RNG variance (`CV`) | Bimodal (`IQR 62.7` on HC casual) | **`1.3%`** (`avg archetype TTC75: 24.2s`) | **PASS** |

---

## 5. Playbook Checklist for Future Balance Changes

Whenever you add a new enemy, upgrade, relic, ability, or Siege Condition:

1. **Check syntax & math invariants first**:
   ```bash
   node --check src/*.js sim/*.mjs && node sim/analyze-math.mjs
   ```
   Verify every cluster stays below `breakEvenHpWithTreas` and no new consumable/hire scales slower than `endlessGoldRate`.
2. **Run the fast automated balance gate**:
   ```bash
   node --test sim/test-balance.mjs
   ```
   Confirm determinism, fidelity, economy caps, finite ceiling, archetype spread, skill gradient, enemy threat diversity, pacing, and Hardcore calibration all stay green.
3. **Run deep verification for major formula changes**:
   If you add a new multiplicative upgrade, boss, or relic, run `node sim/run-suite.mjs --ablations --optimizer --max-tier 65` to ensure the evolutionary meta-breaker cannot assemble an unexpected infinite combo or push an existing upgrade to zero value.
