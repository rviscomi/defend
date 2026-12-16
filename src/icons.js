// Bespoke uniform-stroke ink SVG emblems for every Quartermaster's Armory card
// Constructed via createElementNS so zero innerHTML parsing is ever needed.
const SVG_NS = 'http://www.w3.org/2000/svg';

// Each emblem is a list of [tag, attrs] rendered inside a 32x32 viewBox
const EMBLEMS = {
  bowPower: [
    ['path', { d: 'M8 25C7 14 14 7 25 8' }],
    ['path', { d: 'M8 25L25 8' }],
    ['path', { d: 'M12 21L26 7' }],
    ['path', { d: 'M21 7h5v5' }],
    ['path', { d: 'M9 22l-3 1 1-3' }],
  ],
  wallFortify: [
    ['path', { d: 'M5 27V11h4V7h4v4h6V7h4v4h4v16Z' }],
    ['path', { d: 'M13 27v-6a3 3 0 0 1 6 0v6' }],
    ['path', { d: 'M5 17h22' }],
  ],
  moat: [
    ['path', { d: 'M4 23c3-2 5 2 8 0s5 2 8 0 5 2 8 0' }],
    ['path', { d: 'M4 27c3-2 5 2 8 0s5 2 8 0 5 2 8 0' }],
    ['path', { d: 'M9 22l2-11' }],
    ['path', { d: 'M16 22l1-13' }],
    ['path', { d: 'M23 22l-1-11' }],
  ],
  gateSpikes: [
    ['path', { d: 'M8 5v22' }],
    ['path', { d: 'M8 8l14 2.5L8 13' }],
    ['path', { d: 'M8 14.5l16 2.5-16 2.5' }],
    ['path', { d: 'M8 21l14 2.5L8 26' }],
  ],
  brazier: [
    ['path', { d: 'M9 17h14l-2 5H11Z' }],
    ['path', { d: 'M12 22l-2 5m10-5 2 5' }],
    ['path', { d: 'M16 5c2.2 3 5 5 5 8.5a5 5 0 0 1-10 0c0-2 1-4 2.3-5.2.3 1.4 1.2 2.2 2 2.5-.5-1.8-.2-3.8.7-5.8Z', fill: 'rgba(196,98,26,0.22)' }],
  ],
  treasury: [
    ['path', { d: 'M7 26V15h18v11Z' }],
    ['path', { d: 'M7 15a9 9 0 0 1 18 0', fill: 'rgba(217,155,38,0.25)' }],
    ['circle', { cx: '16', cy: '20.5', r: '3' }],
    ['path', { d: 'M16 4v2' }],
  ],
  towerArchers: [
    ['circle', { cx: '13', cy: '9', r: '3' }],
    ['path', { d: 'M13 12v8m0 0-3 6m3-6 3 6' }],
    ['path', { d: 'M13 15h8' }],
    ['path', { d: 'M20 9c3.5 2.5 3.5 9.5 0 12' }],
    ['path', { d: 'M20 9v12' }],
  ],
  barracks: [
    ['path', { d: 'M7 26L23 7' }],
    ['path', { d: 'M25 26L9 7' }],
    ['path', { d: 'M20 6l4 1-1 4' }],
    ['path', { d: 'M12 6 8 7l1 4' }],
    ['path', { d: 'M12 21a4 4 0 0 1 8 0v4h-8Z', fill: 'rgba(39,79,125,0.18)' }],
  ],
  abilities: [
    ['path', { d: 'M16 5l2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8Z', fill: 'rgba(169,50,38,0.16)' }],
    ['path', { d: 'M7 25h18' }],
  ],
  ballista: [
    ['path', { d: 'M10 26l6-8 6 8' }],
    ['path', { d: 'M6 16h20' }],
    ['path', { d: 'M18 7c5 4 5 14 0 18' }],
    ['path', { d: 'M22 13l5 3-5 3' }],
  ],
  mortar: [
    ['path', { d: 'M6 25h20' }],
    ['path', { d: 'M9 25l3-4h8l3 4' }],
    ['path', { d: 'M11 21l7-11 6 4-7 11Z', fill: 'rgba(34,29,24,0.12)' }],
    ['circle', { cx: '23', cy: '9', r: '2.5', fill: 'rgba(196,98,26,0.35)' }],
  ],
  masons: [
    ['path', { d: 'M6 24h10v-5H6Z' }],
    ['path', { d: 'M16 24h10v-5H16Z' }],
    ['path', { d: 'M11 19v-5h10v5' }],
    ['path', { d: 'M21 6l5 5-4 4-5-5Z' }],
    ['path', { d: 'M17 10l-3 3' }],
  ],
  veteran: [
    ['path', { d: 'M7 11l4 4 5-7 5 7 4-4-2 13H9Z', fill: 'rgba(217,155,38,0.22)' }],
    ['path', { d: 'M9 27h14' }],
  ],
  warhorn: [
    ['path', { d: 'M6 22c6 0 10-4 13-13l5 4c-4 9-9 13-18 13Z', fill: 'rgba(217,155,38,0.2)' }],
    ['path', { d: 'M24 7a5 5 0 0 1 3 6' }],
    ['path', { d: 'M26.5 4.5a8.5 8.5 0 0 1 3 10' }],
  ],
  repair: [
    ['path', { d: 'M7 25l9-9' }],
    ['path', { d: 'M14 10l4-4 7 7-4 4-3-3-1 1-3-3Z' }],
    ['path', { d: 'M21 21h6m-3-3v6' }],
  ],
  sunfire: [
    ['path', { d: 'M11 27l3-11h4l3 11Z' }],
    ['path', { d: 'M16 5l4 5-4 5-4-5Z', fill: 'rgba(217,155,38,0.35)' }],
    ['path', { d: 'M6 10h3m14 0h3M8.5 5.5l2 2m11-2-2 2' }],
  ],
  aegis: [
    ['path', { d: 'M16 5l10 4v7c0 6.2-4.2 10.2-10 12-5.8-1.8-10-5.8-10-12V9Z', fill: 'rgba(39,79,125,0.18)' }],
    ['path', { d: 'M16 10v12m-5-6h10' }],
  ],
  cataclysm: [
    ['circle', { cx: '11', cy: '22', r: '4', fill: 'rgba(196,98,26,0.28)' }],
    ['circle', { cx: '22', cy: '19', r: '3.5', fill: 'rgba(196,98,26,0.28)' }],
    ['path', { d: 'M14 19l9-12M7 18l7-10M24 16l4-7' }],
  ],
};

export function createUpgradeEmblem(id) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('upgrade-emblem-svg');

  const shapes = EMBLEMS[id] || EMBLEMS.abilities;
  for (const [tag, attrs] of shapes) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    svg.appendChild(el);
  }
  return svg;
}
