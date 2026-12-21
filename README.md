# Stick Bastion

A web-based stick-figure castle defense game built with vanilla HTML5 Canvas, Web Audio API, and ES modules.

**[Play live on GitHub Pages →](https://rviscomi.github.io/defend/)**

## Controls

- **Longbow (Left-Hold or `Space`)**: Point directly at any target (auto-aims for gravity & wind) and hold to charge power. Release during the gold **Overdraw** flash for a high-damage fire-bolt (guaranteed at Sharpshooter's Eye Rank 5). Aim for heads for **2.2× Crits** (scales with Sharpshooter's Eye).
- **Grab & Fling (Right-Click Drag or Grab toggle)**: Grab light stick invaders and hurl them sky-high for fall & splash damage.
- **AI Focus Fire (`0`–`5`)**: Direct all Tower Archers, Castle Ballista, Greek Fire Mortar, and Sunfire Obelisk onto a priority class (`0` Auto, `1` Air, `2` Drummers, `3` Fast, `4` Heavy, `5` Catapults).
- **Siege Powers** (unlock as Siege Tiers advance):
  - `Q` — **Fire Volley**: Rain flaming arrows on your cursor zone.
  - `W` — **Boiling Tar**: Pour burning pitch before the gate to scorch and slow ground units.
  - `E` — **Catapult**: Launch heavy boulders that shatter shields/armor and scatter formations.
  - `R` — **Gate Slam**: Erupt a shockwave from the gatehouse to clear gate attackers and knock Climbers off the wall.
- **Battle Quick-Buy (`Z` `X` `C`)**: Pin up to 3 Armory upgrades, consumables, or defender hires onto the battle screen from the Quick-Buy bar or the Armory for instant mid-combat purchasing.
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
