# Stick Bastion

A web-based stick-figure castle defense game built with vanilla HTML5 Canvas, Web Audio API, and ES modules.

**[Play live on GitHub Pages →](https://rviscomi.github.io/defend/)**

## Controls

- **Longbow (Left-Hold or `Space`)**: Point directly at any target (auto-aims for gravity & wind) and hold to charge power. Release during the gold **Overdraw** flash for a high-damage fire-bolt (guaranteed at Sharpshooter's Eye Rank 5). Aim for heads for **2.25× Crits** (scales with Sharpshooter's Eye).
- **Grab & Fling (Right-Click Drag or Grab toggle)**: Grab light stick invaders and hurl them sky-high for fall & splash damage.
- **AI Focus Fire (`0`–`5`)**: Direct all Tower Archers, Castle Ballista, Greek Fire Mortar, and Sunfire Obelisk onto a priority class (`0` Auto, `1` Air, `2` Drummers, `3` Fast, `4` Heavy, `5` Catapults).
- **Siege Powers** (unlock as Siege Tiers advance):
  - `Q` — **Fire Volley**: Rain flaming arrows on your cursor zone.
  - `W` — **Boiling Tar**: Pour burning pitch before the gate to scorch and slow ground units.
  - `E` — **Catapult**: Launch heavy boulders that shatter shields/armor and scatter formations.
  - `R` — **Gate Slam**: Erupt a shockwave from the gatehouse to clear gate attackers and knock Climbers off the wall.
- **Battle Quick-Buy (`Z` `X` `C`)**: Pin up to 3 Armory upgrades, consumables, or defender hires inside the Armory to display instant quick-buy buttons on the battle screen.
- **Armory (`U`) · Speed 1×–8× (`F`) · Pause (`P`) · Mute (`M`) · Field Guide (`?`)**

## Features

- **Continuous Endless Siege** with smooth Tier escalation, rotating Warlord Bosses, and **Standard** / **Hardcore** difficulties.
- **12 Enemy Classes**: Footmen, Shieldbearers, Archers, Powder-Keg Sappers, Wall Climbers, Battering Rams, Siege Catapults, War Drummers, Armored Lancers, Iron Juggernauts, Sky Raiders (hang-gliders), and Warlord Bosses.
- **Dynamic Siege Conditions**: Gale Headwind, Tailwind Gusts, Blood Moon, and Iron Rain.
- **Quartermaster's Armory**: Compounding weapon & wall upgrades (Warbow Draw, Sharpshooter's Eye, Fortify Keep, Siege Craft, Veteran Mastery), castle infrastructure (Spiked Moat, Iron Gate Spikes, Flaming Braziers, Dread Belltower, Royal Treasury, Royal Masons), hireable & trainable garrison (Tower Archers, Gate Pikemen & Royal Champions), automated turrets (Castle Ballista, Greek Fire Mortar), consumables (Patch Wall, Healing Ward, Warhorn Surge), Legendary Relics (Sunfire Obelisk, Aegis Citadel Ward, Rain of Ruin), and 75% sell-back respec.
- **Auto-Save & Resume**: Active runs and best records persist automatically to `localStorage`.

## Run Locally

```bash
python3 -m http.server 4180
```

Then open `http://localhost:4180`.

## Balance Simulations & Tests

The repo includes a zero-dependency Node.js (v22+) headless simulation suite and automated balance regression tests under `sim/` (see [sim/BALANCE_PLAYBOOK.md](sim/BALANCE_PLAYBOOK.md) for the 7-pillar balance contract, target bands, and tuning methodology):

```bash
# Run automated balance & determinism regression tests
node --test sim/test-balance.mjs

# Run closed-form scaling & economy math audit
node sim/analyze-math.mjs

# Run the full strategy matrix, upgrade/condition ablations, and evolutionary meta-breaker
node sim/run-suite.mjs --all --seeds 24 --max-tier 65
```
