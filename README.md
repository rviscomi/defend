# Stick Bastion

A web-based stick-figure castle defense game built with vanilla HTML5 Canvas, Web Audio API, and ES modules.

**[Play live on GitHub Pages →](https://rviscomi.github.io/defend/)**

## Controls

- **Longbow (`1` / Left-Hold or `Space`)**: Point directly at any target (auto-aims for gravity & wind) and hold to charge power. Release during the gold **Overdraw** flash for an explosive piercing fire-bolt. Aim for heads for **2.2× Crits**.
- **Grab & Fling (`2` or Right-Click Drag)**: Grab light stick invaders and hurl them sky-high for fall & splash damage.
- **Siege Powers**:
  - `Q` — **Fire Volley**: Rain flaming arrows on your cursor zone.
  - `W` — **Boiling Tar**: Pour burning pitch before the gate to scorch and slow siege units.
  - `E` — **Catapult**: Launch a heavy boulder that shatters shields and scatters formations.
  - `R` — **Gate Slam**: Erupt a shockwave from the gatehouse to clear gate attackers and knock Climbers off the wall.
- **Armory (`U`) · Pause (`P`) · Mute (`M`) · Field Guide (`?`)**

## Features

- **10-Wave Campaign + Exponential Endless Siege** with **Standard** and **Hardcore** modes.
- **12 Enemy Classes**: Footmen, Shieldbearers, Archers, Powder-Keg Sappers, Wall Climbers, Battering Rams, Siege Catapults, War Drummers, Armored Lancers, Iron Juggernauts, Sky Raiders (hang-gliders), and Warlord Bosses.
- **Dynamic Siege Conditions**: Gale Headwind, Tailwind Gusts, Blood Moon, and Iron Rain.
- **Quartermaster's Armory**: Unlimited scaling upgrades, castle infrastructure (Spiked Moat, Iron Gate Spikes, Flaming Braziers, Royal Treasury), automated turrets (Tower Archers, Castle Ballista, Greek Fire Mortar), Legendary Relics (Sunfire Obelisk, Aegis Citadel Ward, Rain of Ruin), and 75% sell-back respec.
- **Auto-Save & Retry Wave**: Runs automatically persist to `localStorage`.

## Run Locally

```bash
python3 -m http.server 4180
```

Then open `http://localhost:4180`.
