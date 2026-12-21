import { ABILITY_BASE, formatCompact } from './constants.js';
import { sound } from './audio.js';
import { createUpgradeArt } from './cardArt.js';
import { Game } from './game.js';
import {
  executeQuickBuy,
  getQuickBuyMeta,
  getQuickBuyPickerGroups,
  getQuickBuyState,
  MAX_QUICK_BUY_SLOTS,
  QUICK_BUY_HOTKEYS,
  sanitizeQuickBuyIds,
  toggleQuickBuyId,
} from './quickbuy.js';
import { Renderer } from './renderer.js';
import { loadQuickBuyData, saveQuickBuyData } from './storage.js';
import { UPGRADE_DEFS } from './upgrades.js';

// DOM Elements
const stageWrap = document.querySelector('.stage-wrap');
const canvas = document.getElementById('game-canvas');
const hudHpText = document.getElementById('hud-hp-text');
const hudHpBar = document.getElementById('hud-hp-bar');
const hudGold = document.getElementById('hud-gold');
const hudScore = document.getElementById('hud-score');
const hudWaveLabel = document.getElementById('hud-wave-label');
const hudEnemiesLeft = document.getElementById('hud-enemies-left');
const hudCondition = document.getElementById('hud-condition');
const hudConditionText = document.getElementById('hud-condition-text');
const hudCombo = document.getElementById('hud-combo');
const hudComboText = document.getElementById('hud-combo-text');
const cheatWarpForm = document.getElementById('cheat-warp');
const cheatWaveInput = document.getElementById('cheat-wave-input');

const btnSound = document.getElementById('btn-sound');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');
const btnShake = document.getElementById('btn-shake');
const btnSpeed = document.getElementById('btn-speed');
const labelSpeed = document.getElementById('label-speed');
const btnPause = document.getElementById('btn-pause');
const labelPause = document.getElementById('label-pause');
const armoryTabBtns = Array.from(document.querySelectorAll('.armory-tab'));
let activeArmoryTab = 'all';

const titleOverlay = document.getElementById('title-overlay');
const titleHighscore = document.getElementById('title-highscore');
const btnResume = document.getElementById('btn-resume');
const btnStart = document.getElementById('btn-start');

const waveBanner = document.getElementById('wave-banner');
const waveBannerTitle = document.getElementById('wave-banner-title');
const waveBannerSub = document.getElementById('wave-banner-sub');

const focusBtns = Array.from(document.querySelectorAll('.focus-btn'));
const abilityBtns = {
  volley: document.getElementById('ability-volley'),
  tar: document.getElementById('ability-tar'),
  catapult: document.getElementById('ability-catapult'),
  gateslam: document.getElementById('ability-gateslam'),
};
const cdOverlays = {
  volley: document.getElementById('cd-volley'),
  tar: document.getElementById('cd-tar'),
  catapult: document.getElementById('cd-catapult'),
  gateslam: document.getElementById('cd-gateslam'),
};
const cdTexts = {
  volley: document.getElementById('cd-text-volley'),
  tar: document.getElementById('cd-text-tar'),
  catapult: document.getElementById('cd-text-catapult'),
  gateslam: document.getElementById('cd-text-gateslam'),
};

const btnArmory = document.getElementById('btn-armory');
const armoryDot = document.getElementById('armory-dot');
const btnGrabMode = document.getElementById('btn-grab-mode');
const btnHelp = document.getElementById('btn-help');

const armoryDialog = document.getElementById('armory-dialog');
const armoryGold = document.getElementById('armory-gold');
const armoryWaveSummary = document.getElementById('armory-wave-summary');
const upgradeGrid = document.getElementById('upgrade-grid');
const armoryQbTray = document.getElementById('armory-qb-tray');
const armoryQbCount = document.getElementById('armory-qb-count');
const armoryQbSlots = document.getElementById('armory-qb-slots');
const armoryQbStatus = document.getElementById('armory-qb-status');

const quickBuyHud = document.getElementById('quick-buy-hud');
const quickBuyBar = document.getElementById('quick-buy-bar');
const quickBuySlotsEl = document.getElementById('quick-buy-slots');
const btnQbManage = document.getElementById('btn-qb-manage');
const quickBuyPicker = document.getElementById('quick-buy-picker');
const qbPickerCount = document.getElementById('qb-picker-count');
const qbPickerSlots = document.getElementById('qb-picker-slots');
const qbPickerNotice = document.getElementById('qb-picker-notice');
const qbPickerList = document.getElementById('qb-picker-list');
const btnQbClose = document.getElementById('btn-qb-close');
const uiStatus = document.getElementById('ui-status');

const helpDialog = document.getElementById('help-dialog');
const endDialog = document.getElementById('end-dialog');
const endBadge = document.getElementById('end-badge');
const endTitle = document.getElementById('end-title');
const endMessage = document.getElementById('end-message');
const endStats = document.getElementById('end-stats');
const btnRestart = document.getElementById('btn-restart');

const renderer = new Renderer(canvas);
const SHAKE_PREF_KEY = 'stick_bastion_shake_v1';

function initShakePref() {
  if (renderer.reducedMotion) {
    renderer.shakeEnabled = false;
  } else {
    try {
      const saved = localStorage.getItem(SHAKE_PREF_KEY);
      if (saved === 'off') renderer.shakeEnabled = false;
      else if (saved === 'on') renderer.shakeEnabled = true;
    } catch {
      // Ignore storage errors
    }
  }
  syncShakeButton();
}

function syncShakeButton() {
  const active = renderer.shakeEnabled && !renderer.reducedMotion;
  btnShake.setAttribute('aria-pressed', String(active));
  btnShake.title = renderer.reducedMotion
    ? 'Screen shake disabled by system Reduced Motion preference'
    : active
      ? 'Disable Screen Shake'
      : 'Enable Screen Shake';
}

renderer.onMotionChange = () => syncShakeButton();
initShakePref();

let bannerTimeout = null;
let pausedByModal = false;
const hudState = Object.create(null);

const hasNativeFocusgroup = Object.hasOwn(HTMLElement.prototype, 'focusGroup');
const hasNativePopover = Object.hasOwn(HTMLElement.prototype, 'popover');
const hasAnchorPositioning =
  typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('position-area', 'block-end');

let quickBuyIds = sanitizeQuickBuyIds(loadQuickBuyData());
let quickBuySlotEntries = [];
let qbNoticeTimer = null;

const SVG_NS = 'http://www.w3.org/2000/svg';

function createIconSvg(paths, { className = 'ui-icon', viewBox = '0 0 20 20', strokeWidth = '1.8' } = {}) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', strokeWidth);
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

function createPinIcon() {
  return createIconSvg(
    ['M11.5 3.5 16.5 8.5 12.5 9.5 14 13.5 6.5 6 10.5 7.5Z', 'M10.25 9.75 4 16'],
    {
      className: 'ui-icon pin-icon',
      strokeWidth: '1.7',
    }
  );
}

function createPlusIcon() {
  return createIconSvg(['M10 4.5v11', 'M4.5 10h11'], { strokeWidth: '2' });
}

function createSlidersIcon() {
  return createIconSvg(['M4 6h12', 'M4 10h12', 'M4 14h12', 'M8 4.5v3', 'M13 8.5v3', 'M7 12.5v3'], {
    strokeWidth: '1.7',
  });
}

function createRemoveIcon() {
  return createIconSvg(['m5.5 5.5 9 9', 'm14.5 5.5-9 9'], { className: 'ui-icon remove-icon', strokeWidth: '2' });
}

function announceStatus(message) {
  if (!uiStatus) return;
  uiStatus.textContent = '';
  requestAnimationFrame(() => {
    uiStatus.textContent = message;
  });
}

function isQuickBuyPickerOpen() {
  if (!quickBuyPicker) return false;
  return hasNativePopover
    ? quickBuyPicker.matches(':popover-open')
    : quickBuyPicker.classList.contains(':popover-open');
}

// TODO(baseline/anchor-positioning): Remove JS getBoundingClientRect() positioning fallback for #quick-buy-picker.
function positionQuickBuyPickerFallback() {
  if (hasAnchorPositioning || !quickBuyPicker || !btnQbManage || !isQuickBuyPickerOpen()) return;
  const triggerRect = btnQbManage.getBoundingClientRect();
  const pickerRect = quickBuyPicker.getBoundingClientRect();
  const margin = 8;
  const fitsBelow = triggerRect.bottom + 6 + pickerRect.height <= window.innerHeight - margin;
  const top = fitsBelow
    ? triggerRect.bottom + 6
    : Math.max(margin, triggerRect.top - pickerRect.height - 6);
  const left = Math.max(margin, Math.min(triggerRect.left, window.innerWidth - pickerRect.width - margin));
  quickBuyPicker.style.top = `${Math.round(top)}px`;
  quickBuyPicker.style.left = `${Math.round(left)}px`;
}

function closeQuickBuyPicker() {
  if (!isQuickBuyPickerOpen()) return;
  if (hasNativePopover) {
    quickBuyPicker.hidePopover();
  } else {
    quickBuyPicker.classList.remove(':popover-open');
    onQuickBuyPickerToggle(false);
  }
}

function openQuickBuyPickerFallback() {
  if (hasNativePopover || isQuickBuyPickerOpen()) return;
  quickBuyPicker.classList.add(':popover-open');
  onQuickBuyPickerToggle(true);
}

const game = new Game({
  onHudUpdate: syncHud,
  onWaveBanner: showWaveBanner,
  onGameEnd: showEndDialog,
});

// TODO(baseline/invoker-commands): Remove click fallbacks for command/commandfor dialog buttons.
if (!('commandForElement' in HTMLButtonElement.prototype)) {
  if (btnHelp) {
    btnHelp.addEventListener('click', () => {
      openHelp();
    });
  }
  for (const closeBtn of document.querySelectorAll('button[command="close"][commandfor]')) {
    closeBtn.addEventListener('click', () => {
      const target = document.getElementById(closeBtn.getAttribute('commandfor'));
      if (target && target.open) target.close();
    });
  }
}

// TODO(baseline/dialog-closedby): Remove pointer outside-click and cancel fallbacks for closedby="any" and closedby="none".
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
  for (const dialog of document.querySelectorAll('dialog[closedby="none"]')) {
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
    });
  }
}

// Preserve rich HTML tooltips on ability buttons before dynamic HUD sync
for (const key of ['volley', 'tar', 'catapult', 'gateslam']) {
  abilityBtns[key].dataset.baseTitle = abilityBtns[key].title || ABILITY_BASE[key].name;
}

function formatTime(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function updateHighscoreBanner() {
  const rec = game.loadRecord();
  if (rec.bestScore > 0) {
    const timePart = rec.bestTime > 0 ? ` · ${formatTime(rec.bestTime)}` : '';
    titleHighscore.textContent = `Best Record: Tier ${rec.bestTier}${timePart} · ${rec.bestScore.toLocaleString()} pts`;
  } else {
    titleHighscore.textContent = '';
  }

  const saved = game.loadSavedRun();
  if (saved) {
    const mode = saved.difficulty === 'hardcore' ? 'Hardcore' : 'Standard';
    const savedTier = Math.max(1, Math.floor(Number(saved.tier ?? saved.wave) || 1));
    btnResume.hidden = false;
    btnResume.textContent = `Resume Tier ${savedTier} (${mode} · ${saved.unlimitedGold ? '∞' : `${formatCompact(saved.gold)}g`})`;
    btnStart.className = 'secondary-btn';
    btnStart.textContent = 'Start New Run';
  } else {
    btnResume.hidden = true;
    btnStart.className = 'primary-btn';
    btnStart.textContent = 'Defend the Keep';
  }
}
updateHighscoreBanner();

function showWaveBanner(title, sub) {
  waveBannerTitle.textContent = title;
  waveBannerSub.textContent = sub;
  waveBanner.hidden = false;
  clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => {
    waveBanner.hidden = true;
  }, 2400);
}

function syncText(key, el, val) {
  if (hudState[key] !== val) {
    hudState[key] = val;
    el.textContent = val;
  }
}

function syncHud(g) {
  // Wall HP (native <progress>)
  const pct = Math.max(0, Math.min(100, (g.castleHp / g.castleMaxHp) * 100));
  const roundedHp = Math.ceil(g.castleHp);
  syncText('hpText', hudHpText, `${formatCompact(roundedHp)} / ${formatCompact(g.castleMaxHp)}`);
  if (hudState.hpMax !== g.castleMaxHp) {
    hudState.hpMax = g.castleMaxHp;
    hudHpBar.max = g.castleMaxHp;
  }
  if (hudState.hpVal !== roundedHp) {
    hudState.hpVal = roundedHp;
    hudHpBar.value = roundedHp;
  }
  const hpState = pct <= 25 ? 'danger' : pct <= 55 ? 'warn' : 'ok';
  if (hudState.hpState !== hpState) {
    hudState.hpState = hpState;
    hudHpBar.classList.toggle('warn', hpState === 'warn');
    hudHpBar.classList.toggle('danger', hpState === 'danger');
  }

  // Gold & Score
  syncText('gold', hudGold, g.unlimitedGold ? '∞' : formatCompact(g.gold));
  syncText('score', hudScore, formatCompact(g.score));

  // Endless Siege status
  syncText('tier', hudWaveLabel, `Tier ${g.tier}`);
  if (g.phase === 'playing') {
    const alive = g.getLivingEnemyCount();
    syncText('sub', hudEnemiesLeft, `${formatTime(g.elapsed)} · ${alive} invader${alive === 1 ? '' : 's'}`);
  } else {
    syncText('sub', hudEnemiesLeft, 'Prepare your bow');
  }

  // Siege condition badge (Wind / Blood Moon / Iron Rain / Warhorn)
  if (g.warhornTimer > 0) {
    const label = `Warhorn ${Math.ceil(g.warhornTimer)}s`;
    if (hudState.condVis !== 'warhorn') {
      hudState.condVis = 'warhorn';
      hudCondition.hidden = false;
      hudCondition.classList.remove('blood-moon');
      hudCondition.title = '+40% defender fire rate active';
    }
    syncText('condText', hudConditionText, label);
  } else if (g.phase === 'playing' && g.condition && g.condition.label) {
    const condKey = `cond:${g.condition.id}`;
    if (hudState.condVis !== condKey) {
      hudState.condVis = condKey;
      hudCondition.hidden = false;
      hudCondition.classList.toggle('blood-moon', g.condition.id === 'bloodMoon');
      hudCondition.title = g.condition.desc;
      const dir = g.condition.wind < 0 ? '← ' : g.condition.wind > 0 ? '→ ' : '';
      syncText('condText', hudConditionText, `${dir}${g.condition.label}`);
    }
  } else if (hudState.condVis !== 'none') {
    hudState.condVis = 'none';
    hudCondition.hidden = true;
  }

  // Combo
  const mult = g.getComboMultiplier();
  if (mult > 1) {
    if (hudState.comboHidden !== false) {
      hudState.comboHidden = false;
      hudCombo.hidden = false;
    }
    syncText('comboText', hudComboText, `${mult.toFixed(1).replace('.0', '')}× Combo (${g.combo})`);
  } else if (hudState.comboHidden !== true) {
    hudState.comboHidden = true;
    hudCombo.hidden = true;
  }

  // Konami Code Tier Warp control
  const hideCheat = !g.unlimitedGold || g.phase === 'title';
  if (hudState.hideCheat !== hideCheat) {
    hudState.hideCheat = hideCheat;
    cheatWarpForm.hidden = hideCheat;
  }
  if (g.unlimitedGold && document.activeElement !== cheatWaveInput) {
    const ph = `T${g.tier}`;
    if (hudState.cheatPh !== ph) {
      hudState.cheatPh = ph;
      cheatWaveInput.placeholder = ph;
    }
  }

  // Canvas cursor class & Grab toggle
  const showReticle = g.phase === 'playing' && !g.paused && !g.grabbedEnemy;
  const grabOn = g.activeTool === 'grab';
  const isGrabbing = Boolean(g.grabbedEnemy);
  if (hudState.showReticle !== showReticle) {
    hudState.showReticle = showReticle;
    canvas.classList.toggle('reticle-active', showReticle);
  }
  if (hudState.grabOn !== grabOn) {
    hudState.grabOn = grabOn;
    canvas.classList.toggle('tool-grab', grabOn);
    if (btnGrabMode) {
      btnGrabMode.classList.toggle('active', grabOn);
      btnGrabMode.setAttribute('aria-pressed', String(grabOn));
    }
  }
  if (hudState.isGrabbing !== isGrabbing) {
    hudState.isGrabbing = isGrabbing;
    canvas.classList.toggle('grabbing', isGrabbing);
  }

  // AI Focus Fire buttons
  if (hudState.focusTarget !== g.focusTarget) {
    hudState.focusTarget = g.focusTarget;
    for (const btn of focusBtns) {
      const active = btn.dataset.focus === g.focusTarget;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
      // TODO(baseline/focusgroup): Replace manual roving tabIndex with focusgroupstart.
      btn.tabIndex = active ? 0 : -1;
    }
  }

  // Abilities cooldowns & tier locks
  for (const key of ['volley', 'tar', 'catapult', 'gateslam']) {
    const unlocked = g.isAbilityUnlocked(key);
    const cd = g.cooldowns[key];
    const maxCd = g.getAbilityCooldownMax(key);
    const ratio = !unlocked ? 1 : maxCd > 0 ? Math.min(1, cd / maxCd) : 0;
    const disabled = !unlocked || cd > 0 || g.phase !== 'playing';
    const targeting = unlocked && g.targetingAbility === key;
    const ratioStr = ratio.toFixed(3);

    if (hudState[`abDis:${key}`] !== disabled) {
      hudState[`abDis:${key}`] = disabled;
      abilityBtns[key].disabled = disabled;
    }
    if (hudState[`abTgt:${key}`] !== targeting) {
      hudState[`abTgt:${key}`] = targeting;
      abilityBtns[key].classList.toggle('targeting', targeting);
    }
    if (hudState[`abRatio:${key}`] !== ratioStr) {
      hudState[`abRatio:${key}`] = ratioStr;
      cdOverlays[key].style.transform = `scaleY(${ratioStr})`;
    }
    const cdLabel = !unlocked ? `T${ABILITY_BASE[key].unlockTier}` : cd > 0 ? `${Math.ceil(cd)}s` : '';
    syncText(`abCd:${key}`, cdTexts[key], cdLabel);
    if (hudState[`abUnl:${key}`] !== unlocked) {
      hudState[`abUnl:${key}`] = unlocked;
      abilityBtns[key].title = !unlocked
        ? `${ABILITY_BASE[key].name} — Unlocks at Tier ${ABILITY_BASE[key].unlockTier}`
        : abilityBtns[key].dataset.baseTitle || ABILITY_BASE[key].name;
    }
  }

  const hideArmoryDot = !g.canAffordAnyUpgrade();
  if (hudState.hideArmoryDot !== hideArmoryDot) {
    hudState.hideArmoryDot = hideArmoryDot;
    armoryDot.hidden = hideArmoryDot;
  }
  if (hudState.gameSpeed !== g.gameSpeed) {
    hudState.gameSpeed = g.gameSpeed;
    labelSpeed.textContent = `${g.gameSpeed}×`;
    btnSpeed.classList.toggle('active', g.gameSpeed > 1);
    btnSpeed.setAttribute('aria-label', `Game speed: ${g.gameSpeed}x`);
  }
  const paused = Boolean(g.paused);
  if (hudState.paused !== paused) {
    hudState.paused = paused;
    labelPause.textContent = paused ? 'Resume' : 'Pause';
    btnPause.setAttribute('aria-label', paused ? 'Resume game' : 'Pause game');
    btnPause.setAttribute('aria-pressed', String(paused));
  }

  syncQuickBuyBar(g);
}

function getQuickBuyToolbarItems() {
  const items = quickBuySlotEntries.map((entry) => entry.btn);
  if (btnQbManage) items.push(btnQbManage);
  return items;
}

// TODO(baseline/focusgroup): Remove manual roving tabindex sync for #quick-buy-bar.
function syncQuickBuyToolbarTabIndex(preferredBtn = null) {
  if (hasNativeFocusgroup) return;
  const items = getQuickBuyToolbarItems();
  if (items.length === 0) return;
  const active = preferredBtn && items.includes(preferredBtn)
    ? preferredBtn
    : items.find((b) => b.tabIndex === 0) || items[0];
  for (const item of items) {
    item.tabIndex = item === active ? 0 : -1;
  }
}

function updateQuickBuyManageButton() {
  if (!btnQbManage) return;
  const count = quickBuyIds.length;
  btnQbManage.classList.toggle('is-empty', count === 0);
  btnQbManage.setAttribute('aria-expanded', String(isQuickBuyPickerOpen()));
  if (count === 0) {
    const label = document.createElement('span');
    label.className = 'qb-manage-label';
    label.textContent = 'Quick-Buy';
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = ' (0 of 3 pinned)';
    btnQbManage.replaceChildren(createPlusIcon(), label, sr);
    btnQbManage.removeAttribute('aria-label');
    btnQbManage.title = 'Add up to 3 Armory quick-buy buttons to the battle screen';
  } else if (count < MAX_QUICK_BUY_SLOTS) {
    btnQbManage.replaceChildren(createPlusIcon());
    btnQbManage.setAttribute('aria-label', `Add Quick-Buy item (${count} of ${MAX_QUICK_BUY_SLOTS} pinned)`);
    btnQbManage.title = `Add or edit Quick-Buy slots (${count}/${MAX_QUICK_BUY_SLOTS})`;
  } else {
    btnQbManage.replaceChildren(createSlidersIcon());
    btnQbManage.setAttribute('aria-label', `Manage Quick-Buy items (${count} of ${MAX_QUICK_BUY_SLOTS} pinned)`);
    btnQbManage.title = `Manage Quick-Buy slots (${count}/${MAX_QUICK_BUY_SLOTS})`;
  }
}

function rebuildQuickBuyBar() {
  if (!quickBuySlotsEl) return;
  const entries = [];
  const fragment = document.createDocumentFragment();

  for (let i = 0; i < quickBuyIds.length; i++) {
    const id = quickBuyIds[i];
    const meta = getQuickBuyMeta(id);
    if (!meta) continue;
    const hotkey = QUICK_BUY_HOTKEYS[i];

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'quick-buy-btn';
    btn.dataset.quickBuyId = id;
    btn.dataset.slotIndex = String(i);
    btn.setAttribute('aria-disabled', 'true');

    const hkEl = document.createElement('span');
    hkEl.className = 'hotkey';
    hkEl.setAttribute('aria-hidden', 'true');
    hkEl.textContent = hotkey;

    const body = document.createElement('span');
    body.className = 'qb-btn-body';

    const top = document.createElement('span');
    top.className = 'qb-btn-top';

    const nameEl = document.createElement('span');
    nameEl.className = 'qb-btn-name';
    nameEl.textContent = meta.shortName;

    const metaEl = document.createElement('span');
    metaEl.className = 'qb-btn-meta num';

    top.append(nameEl, metaEl);

    const priceEl = document.createElement('span');
    priceEl.className = 'qb-btn-price num';

    body.append(top, priceEl);
    btn.append(hkEl, body);

    btn.addEventListener('click', (e) => {
      if (btn.getAttribute('aria-disabled') === 'true') return;
      triggerQuickBuySlot(i, btn);
      if (e.detail > 0) btn.blur();
    });

    fragment.append(btn);
    entries.push({ id, btn, metaEl, priceEl, lastKey: '' });
  }

  quickBuySlotEntries = entries;
  quickBuySlotsEl.replaceChildren(fragment);
  quickBuySlotsEl.hidden = entries.length === 0;
  updateQuickBuyManageButton();
  syncQuickBuyToolbarTabIndex();
}

function syncQuickBuyBar(g, force = false) {
  if (!quickBuyHud) return;
  const hideQuickBuy = g.phase !== 'playing';
  if (hudState.hideQuickBuy !== hideQuickBuy) {
    hudState.hideQuickBuy = hideQuickBuy;
    quickBuyHud.hidden = hideQuickBuy;
    if (hideQuickBuy && isQuickBuyPickerOpen()) {
      closeQuickBuyPicker();
    }
  }
  if (hideQuickBuy) return;

  for (let i = 0; i < quickBuySlotEntries.length; i++) {
    const entry = quickBuySlotEntries[i];
    const state = getQuickBuyState(g, entry.id);
    if (!state) continue;

    const key = `${state.canBuy}|${state.unlocked}|${state.statusBadge}|${state.priceText}|${state.reasonText}|${state.isLegendary}`;
    if (!force && entry.lastKey === key) continue;
    entry.lastKey = key;

    const hotkey = QUICK_BUY_HOTKEYS[i];
    entry.btn.setAttribute('aria-disabled', String(!state.canBuy));
    entry.btn.classList.toggle('ready', state.canBuy);
    entry.btn.classList.toggle('locked', !state.unlocked);
    entry.btn.classList.toggle('legendary', state.isLegendary);

    const showMeta = state.unlocked && !state.isConsumable && Boolean(state.statusBadge);
    entry.metaEl.hidden = !showMeta;
    if (showMeta) entry.metaEl.textContent = state.statusBadge;

    entry.priceEl.textContent = state.priceText;

    const detail = state.canBuy ? state.priceText : state.reasonText || state.priceText;
    entry.btn.title = `${state.name} (${hotkey}) — ${detail}`;
    entry.btn.setAttribute(
      'aria-label',
      `${state.shortName}${showMeta ? ` ${state.statusBadge}` : ''} — ${detail} (Shortcut ${hotkey})`
    );
  }
}

const SELF_ANNOUNCING_UPGRADES = new Set(['healDefenders', 'warhorn', 'aegis', 'cataclysm']);

function triggerQuickBuySlot(slotIdx, btnEl = null) {
  const id = quickBuyIds[slotIdx];
  if (!id || game.phase !== 'playing') return false;
  const before = getQuickBuyState(game, id);
  if (!before || !before.canBuy) return false;

  const purchased = executeQuickBuy(game, id);
  if (!purchased) return false;

  const targetBtn = btnEl || quickBuySlotEntries[slotIdx]?.btn;
  if (targetBtn) {
    targetBtn.classList.remove('just-bought');
    void targetBtn.offsetWidth;
    targetBtn.classList.add('just-bought');
  }

  if (!game.paused && !SELF_ANNOUNCING_UPGRADES.has(id)) {
    if (id === 'repair') {
      game.announceQuickBuy('PATCH WALL!', '#2a6b43');
    } else if (id === 'hire:towerArchers') {
      game.announceQuickBuy('+1 ARCHER!', '#274f7d');
    } else if (id === 'hire:barracks') {
      game.announceQuickBuy('+1 PIKEMAN!', '#274f7d');
    } else if (id === 'hire:champion') {
      game.announceQuickBuy('+1 CHAMPION!', '#a66f14');
    } else {
      const nextLvl = game.upgrades[id] || 0;
      game.announceQuickBuy(`${before.shortName.toUpperCase()} R${nextLvl}!`, '#9c670b');
    }
  }

  announceStatus(`Purchased ${before.name}`);
  syncHud(game);
  return true;
}

function showQuickBuyNotice(message, source, pulseEl = null) {
  clearTimeout(qbNoticeTimer);
  const targetEl = source === 'armory' ? armoryQbStatus : source === 'picker' ? qbPickerNotice : uiStatus;
  if (targetEl) {
    targetEl.textContent = message;
    if (targetEl === qbPickerNotice || targetEl === armoryQbStatus) {
      targetEl.classList.toggle('is-warn', message.includes('full'));
    }
  }
  if (pulseEl) {
    pulseEl.classList.remove('pulse-full');
    void pulseEl.offsetWidth;
    pulseEl.classList.add('pulse-full');
  }
  if (message && (targetEl === qbPickerNotice || targetEl === armoryQbStatus)) {
    qbNoticeTimer = setTimeout(() => {
      targetEl.textContent = '';
      targetEl.classList.remove('is-warn');
    }, 3200);
  }
}

function setQuickBuyIds(nextIds) {
  quickBuyIds = sanitizeQuickBuyIds(nextIds);
  saveQuickBuyData(quickBuyIds);
  rebuildQuickBuyBar();
  syncQuickBuyBar(game, true);
  if (isQuickBuyPickerOpen()) {
    renderQuickBuyPicker();
    positionQuickBuyPickerFallback();
  }
  if (armoryDialog.open) {
    renderArmory();
  }
}

function handleToggleQuickBuy(id, source = 'picker') {
  const meta = getQuickBuyMeta(id);
  const res = toggleQuickBuyId(quickBuyIds, id);
  if (res.action === 'added') {
    setQuickBuyIds(res.ids);
    showQuickBuyNotice(`${meta.name} pinned to slot ${QUICK_BUY_HOTKEYS[res.slotIndex]}.`, source);
  } else if (res.action === 'removed') {
    setQuickBuyIds(res.ids);
    showQuickBuyNotice(`${meta.name} removed from Quick-Buy.`, source);
  } else if (res.action === 'full') {
    const pulseEl = source === 'armory' ? armoryQbTray : qbPickerSlots;
    showQuickBuyNotice(`All ${MAX_QUICK_BUY_SLOTS} Quick-Buy slots are full — remove one first.`, source, pulseEl);
  }
}

function renderSlotChips(container, source) {
  if (!container) return;
  const hadFocus = container.contains(document.activeElement);
  const prevBtns = hadFocus ? Array.from(container.querySelectorAll('.qb-slot-remove')) : [];
  const prevIdx = hadFocus ? prevBtns.indexOf(document.activeElement) : -1;

  const frag = document.createDocumentFragment();
  for (let i = 0; i < MAX_QUICK_BUY_SLOTS; i++) {
    const id = quickBuyIds[i];
    const hotkey = QUICK_BUY_HOTKEYS[i];
    if (id) {
      const meta = getQuickBuyMeta(id);
      const chip = document.createElement('div');
      chip.className = `qb-slot-chip filled${meta?.isLegendary ? ' legendary' : ''}`;

      const hk = document.createElement('span');
      hk.className = 'hotkey';
      hk.setAttribute('aria-hidden', 'true');
      hk.textContent = hotkey;

      const label = document.createElement('span');
      label.className = 'qb-slot-chip-name';
      label.textContent = meta ? meta.shortName : id;

      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'qb-slot-remove';
      rm.setAttribute('aria-label', `Remove ${meta ? meta.name : id} from Quick-Buy slot ${hotkey}`);
      rm.title = `Remove ${meta ? meta.name : id}`;
      rm.append(createRemoveIcon());
      rm.addEventListener('click', () => handleToggleQuickBuy(id, source));

      chip.append(hk, label, rm);
      frag.append(chip);
    } else {
      const empty = document.createElement('div');
      empty.className = 'qb-slot-chip empty';

      const hk = document.createElement('span');
      hk.className = 'hotkey';
      hk.setAttribute('aria-hidden', 'true');
      hk.textContent = hotkey;

      const label = document.createElement('span');
      label.className = 'qb-slot-chip-empty';
      label.textContent = 'Empty';

      empty.append(hk, label);
      frag.append(empty);
    }
  }
  container.replaceChildren(frag);

  if (hadFocus) {
    const nextBtns = Array.from(container.querySelectorAll('.qb-slot-remove'));
    if (nextBtns.length > 0) {
      const target = nextBtns[Math.min(Math.max(0, prevIdx), nextBtns.length - 1)];
      target.focus({ preventScroll: true });
    } else if (source === 'picker' && btnQbClose) {
      btnQbClose.focus({ preventScroll: true });
    } else if (source === 'armory') {
      armoryDialog.querySelector('button[command="close"]')?.focus({ preventScroll: true });
    }
  }
}

function renderArmoryQuickBuyTray() {
  if (armoryQbCount) {
    armoryQbCount.textContent = `${quickBuyIds.length} / ${MAX_QUICK_BUY_SLOTS}`;
  }
  renderSlotChips(armoryQbSlots, 'armory');
}

function renderQuickBuyPicker() {
  if (!quickBuyPicker || !qbPickerList) return;
  const prevScroll = qbPickerList.scrollTop;
  const activeId = document.activeElement?.dataset?.pickerItemId || null;

  if (qbPickerCount) {
    qbPickerCount.textContent = `${quickBuyIds.length} / ${MAX_QUICK_BUY_SLOTS}`;
  }
  renderSlotChips(qbPickerSlots, 'picker');

  const isFull = quickBuyIds.length >= MAX_QUICK_BUY_SLOTS;
  const frag = document.createDocumentFragment();
  const groups = getQuickBuyPickerGroups(game);

  for (const group of groups) {
    const section = document.createElement('div');
    section.className = 'qb-picker-group';

    const heading = document.createElement('div');
    heading.className = 'qb-picker-group-label';
    heading.textContent = group.label;
    section.append(heading);

    for (const id of group.ids) {
      const state = getQuickBuyState(game, id);
      if (!state) continue;
      const slotIdx = quickBuyIds.indexOf(id);
      const pinned = slotIdx !== -1;
      const blocked = !pinned && isFull;

      const row = document.createElement('button');
      row.type = 'button';
      row.className = `qb-picker-item${state.isLegendary ? ' legendary' : ''}${!state.unlocked ? ' locked' : ''}`;
      row.dataset.pickerItemId = id;
      row.setAttribute('aria-pressed', String(pinned));
      row.setAttribute('aria-disabled', String(blocked));

      const left = document.createElement('span');
      left.className = 'qb-picker-item-main';

      const nameEl = document.createElement('span');
      nameEl.className = 'qb-picker-item-name';
      nameEl.textContent = state.name;

      const statusEl = document.createElement('span');
      statusEl.className = 'qb-picker-item-status num';
      statusEl.textContent = state.statusBadge;

      left.append(nameEl, statusEl);

      const right = document.createElement('span');
      right.className = 'qb-picker-item-right';

      const priceEl = document.createElement('span');
      priceEl.className = 'qb-picker-item-price num';
      priceEl.textContent = state.priceText;

      const badgeEl = document.createElement('span');
      badgeEl.className = 'qb-picker-item-pin num';
      badgeEl.setAttribute('aria-hidden', 'true');
      badgeEl.textContent = pinned ? `Slot ${QUICK_BUY_HOTKEYS[slotIdx]}` : blocked ? 'Full' : 'Pin';

      right.append(priceEl, badgeEl);
      row.append(left, right);

      row.addEventListener('click', () => {
        handleToggleQuickBuy(id, 'picker');
      });

      section.append(row);
    }

    frag.append(section);
  }

  qbPickerList.replaceChildren(frag);
  qbPickerList.scrollTop = prevScroll;

  if (activeId) {
    const restored = qbPickerList.querySelector(`button[data-picker-item-id="${activeId}"]`);
    if (restored) restored.focus({ preventScroll: true });
  }
}

function onQuickBuyPickerToggle(isOpen) {
  if (btnQbManage) {
    btnQbManage.setAttribute('aria-expanded', String(isOpen));
  }
  if (isOpen) {
    if (qbPickerNotice) {
      qbPickerNotice.textContent = '';
      qbPickerNotice.classList.remove('is-warn');
    }
    if (game.phase === 'playing' && !game.paused) {
      game.paused = true;
      pausedByModal = true;
    }
    renderQuickBuyPicker();
    positionQuickBuyPickerFallback();
    syncHud(game);
  } else {
    if (qbPickerNotice) {
      qbPickerNotice.textContent = '';
      qbPickerNotice.classList.remove('is-warn');
    }
    if (pausedByModal && !armoryDialog.open && !helpDialog.open) {
      pausedByModal = false;
      game.paused = false;
    }
    syncHud(game);
  }
}

if (quickBuyPicker) {
  if (hasNativePopover) {
    quickBuyPicker.addEventListener('toggle', (e) => {
      onQuickBuyPickerToggle(e.newState === 'open');
    });
  } else {
    // TODO(baseline/popover): Remove fallback click, outside-click, and Escape handlers for #quick-buy-picker.
    btnQbManage?.addEventListener('click', () => {
      if (isQuickBuyPickerOpen()) closeQuickBuyPicker();
      else openQuickBuyPickerFallback();
    });
    btnQbClose?.addEventListener('click', () => {
      closeQuickBuyPicker();
      btnQbManage?.focus();
    });
    document.addEventListener('pointerdown', (e) => {
      if (!isQuickBuyPickerOpen()) return;
      if (quickBuyPicker.contains(e.target) || btnQbManage?.contains(e.target)) return;
      closeQuickBuyPicker();
    });
  }
}

if (!hasAnchorPositioning) {
  window.addEventListener('resize', positionQuickBuyPickerFallback);
}

// TODO(baseline/focusgroup): Remove manual roving-tabindex arrow-key fallback for #quick-buy-bar.
if (!hasNativeFocusgroup && quickBuyBar) {
  quickBuyBar.addEventListener('focusin', (e) => {
    const items = getQuickBuyToolbarItems();
    if (items.includes(e.target)) {
      syncQuickBuyToolbarTabIndex(e.target);
    }
  });
  quickBuyBar.addEventListener('keydown', (e) => {
    const items = getQuickBuyToolbarItems();
    const curIdx = items.indexOf(document.activeElement);
    if (curIdx === -1 || items.length < 2) return;
    const rtl = getComputedStyle(quickBuyBar).direction === 'rtl';
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (curIdx + (rtl ? -1 : 1) + items.length) % items.length;
    else if (e.key === 'ArrowLeft') nextIdx = (curIdx + (rtl ? 1 : -1) + items.length) % items.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = items.length - 1;
    if (nextIdx !== -1) {
      e.preventDefault();
      syncQuickBuyToolbarTabIndex(items[nextIdx]);
      items[nextIdx].focus();
    }
  });
}

rebuildQuickBuyBar();
syncQuickBuyBar(game, true);

const armoryCardCache = new Map();
let lastArmoryOrder = '';

function createArmoryPinButton(quickBuyId, upgradeId, actionKey) {
  const meta = getQuickBuyMeta(quickBuyId);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'upgrade-pin-btn';
  btn.dataset.upgradeId = upgradeId;
  btn.dataset.action = actionKey;
  btn.dataset.quickBuyId = quickBuyId;
  btn.setAttribute('aria-pressed', 'false');
  btn.setAttribute('aria-label', `Pin ${meta ? meta.name : quickBuyId} to Battle Quick-Buy`);

  const tag = document.createElement('span');
  tag.className = 'pin-slot-tag num';
  tag.setAttribute('aria-hidden', 'true');
  tag.hidden = true;

  btn.append(createPinIcon(), tag);
  btn.addEventListener('click', () => {
    handleToggleQuickBuy(quickBuyId, 'armory');
  });
  return { btn, tag, quickBuyId };
}

function syncArmoryPinButton(pinEntry) {
  const slotIdx = quickBuyIds.indexOf(pinEntry.quickBuyId);
  const pinned = slotIdx !== -1;
  const full = !pinned && quickBuyIds.length >= MAX_QUICK_BUY_SLOTS;
  pinEntry.btn.setAttribute('aria-pressed', String(pinned));
  pinEntry.btn.setAttribute('aria-disabled', String(full));
  pinEntry.tag.hidden = !pinned;
  if (pinned) {
    pinEntry.tag.textContent = QUICK_BUY_HOTKEYS[slotIdx];
  }
  const meta = getQuickBuyMeta(pinEntry.quickBuyId);
  const label = meta ? meta.name : pinEntry.quickBuyId;
  pinEntry.btn.title = pinned
    ? `${label} pinned to Quick-Buy (${QUICK_BUY_HOTKEYS[slotIdx]}) — click to unpin`
    : full
      ? `Quick-Buy full (${MAX_QUICK_BUY_SLOTS}/${MAX_QUICK_BUY_SLOTS}) — remove a slot first`
      : `Pin ${label} to battle screen Quick-Buy`;
}

function createHireButton(upgradeId, action, defenderKind, quickBuyId) {
  const group = document.createElement('div');
  group.className = 'upgrade-buy-group';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'upgrade-buy-btn';
  btn.dataset.upgradeId = upgradeId;
  btn.dataset.action = action;
  const label = document.createElement('span');
  const price = document.createElement('span');
  price.className = 'price';
  btn.append(label, price);
  btn.addEventListener('click', () => {
    if (game.hireDefender(defenderKind)) {
      renderArmory();
    }
  });

  const pin = createArmoryPinButton(quickBuyId, upgradeId, `${action}Pin`);
  group.append(btn, pin.btn);
  return { group, btn, label, price, pin };
}

function getOrCreateArmoryCard(def) {
  let entry = armoryCardCache.get(def.id);
  if (entry) return entry;

  const card = document.createElement('div');
  card.className = `upgrade-card${def.isLegendary ? ' legendary' : ''}`;

  const artWrap = document.createElement('div');
  artWrap.className = 'upgrade-art-wrap';
  artWrap.append(createUpgradeArt(def.id));

  const lvlEl = document.createElement('span');
  lvlEl.className = 'upgrade-lvl';
  artWrap.append(lvlEl);

  const content = document.createElement('div');
  content.className = 'upgrade-content';

  const nameEl = document.createElement('div');
  nameEl.className = 'upgrade-name';
  nameEl.textContent = def.name;

  const descEl = document.createElement('p');
  descEl.className = 'upgrade-desc';

  const actions = document.createElement('div');
  actions.className = 'upgrade-actions';

  const buyGroup = document.createElement('div');
  buyGroup.className = 'upgrade-buy-group';

  const buyBtn = document.createElement('button');
  buyBtn.type = 'button';
  buyBtn.className = 'upgrade-buy-btn';
  buyBtn.dataset.upgradeId = def.id;
  buyBtn.dataset.action = 'buy';

  const actionSpan = document.createElement('span');
  const priceSpan = document.createElement('span');
  priceSpan.className = 'price';
  buyBtn.append(actionSpan, priceSpan);
  buyBtn.addEventListener('click', () => {
    if (game.buyUpgrade(def.id)) {
      renderArmory();
    }
  });
  const pin = createArmoryPinButton(def.id, def.id, 'pin');
  buyGroup.append(buyBtn, pin.btn);
  actions.append(buyGroup);

  let sellBtn = null;
  if (!def.isConsumable) {
    sellBtn = document.createElement('button');
    sellBtn.type = 'button';
    sellBtn.className = 'upgrade-sell-btn';
    sellBtn.dataset.upgradeId = def.id;
    sellBtn.dataset.action = 'sell';
    sellBtn.addEventListener('click', () => {
      if (game.sellUpgrade(def.id)) {
        renderArmory();
      }
    });
    actions.append(sellBtn);
  }

  let hire = null;
  let champ = null;
  if (def.id === 'towerArchers') {
    hire = createHireButton(def.id, 'hire', 'towerArchers', 'hire:towerArchers');
    actions.append(hire.group);
  } else if (def.id === 'barracks') {
    hire = createHireButton(def.id, 'hire', 'barracks', 'hire:barracks');
    champ = createHireButton(def.id, 'hireChamp', 'champion', 'hire:champion');
    actions.append(hire.group, champ.group);
  }

  content.append(nameEl, descEl, actions);
  card.append(artWrap, content);

  entry = { card, lvlEl, descEl, buyBtn, actionSpan, priceSpan, pin, hire, champ, sellBtn };
  armoryCardCache.set(def.id, entry);
  return entry;
}

function updateArmoryCard(entry, def) {
  const lvl = game.upgrades[def.id] || 0;
  const unlocked = game.isUpgradeUnlocked(def.id);
  const cost = game.getUpgradeCost(def.id);
  const fullHp =
    (def.id === 'repair' && game.castleHp >= game.castleMaxHp) ||
    (def.id === 'healDefenders' && !game.hasInjuredDefender());
  const combatLocked = Boolean(def.combatOnly && game.phase !== 'playing');
  const canBuy = unlocked && !fullHp && !combatLocked && Number.isFinite(cost) && (game.unlimitedGold || game.gold >= cost);

  entry.card.classList.toggle('locked', !unlocked);
  entry.lvlEl.textContent = !unlocked ? `Tier ${def.unlockTier}` : def.isConsumable ? 'Instant' : `Rank ${lvl}`;

  const baseDesc = def.desc(lvl);
  if (def.id === 'towerArchers') {
    const alive = game.getLivingArchersCount();
    const fallen = game.getFallenArchersCount();
    entry.descEl.textContent = `${baseDesc} (${alive}/12 stationed${fallen > 0 ? `, ${fallen} fallen` : ''})`;
  } else if (def.id === 'barracks') {
    const alive = game.getLivingPikemenCount();
    const fallen = game.getFallenPikemenCount();
    const champAlive = game.getLivingChampionsCount();
    const champCap = game.getMaxChampions();
    const champNote = champCap > 0 ? `, ${champAlive}/${champCap} Champ` : '';
    entry.descEl.textContent = `${baseDesc} (${alive}/8 stationed${champNote}${fallen > 0 ? `, ${fallen} fallen` : ''})`;
  } else {
    entry.descEl.textContent = baseDesc;
  }

  entry.buyBtn.disabled = !canBuy;
  entry.actionSpan.textContent = !unlocked
    ? `Unlocks Tier ${def.unlockTier}`
    : fullHp
      ? def.id === 'healDefenders'
        ? 'All Full'
        : 'Wall Full'
      : combatLocked
        ? 'In Combat'
        : def.isConsumable
          ? 'Use'
          : def.id === 'towerArchers' || def.id === 'barracks'
            ? 'Train'
            : 'Upgrade';

  const showPrice = !unlocked || !fullHp;
  entry.priceSpan.hidden = !showPrice;
  if (showPrice) {
    entry.priceSpan.textContent = `${formatCompact(cost)}g`;
  }

  syncArmoryPinButton(entry.pin);

  if (entry.hire) {
    const isArchers = def.id === 'towerArchers';
    const canHire = isArchers ? game.canHireArcher() : game.canHirePikeman();
    const alive = isArchers ? game.getLivingArchersCount() : game.getLivingPikemenCount();
    const cap = isArchers ? 12 : 8;
    const hireCost = isArchers ? game.getHireArcherCost() : game.getHirePikemanCost();
    entry.hire.group.hidden = false;
    entry.hire.btn.disabled = !canHire || (!game.unlimitedGold && game.gold < hireCost);
    entry.hire.label.textContent = canHire
      ? isArchers
        ? `Hire Archer (${alive}/${cap})`
        : `Hire Pikeman (${alive}/${cap})`
      : isArchers
        ? `Archers Full (${alive}/${cap})`
        : `Pikemen Full (${alive}/${cap})`;
    entry.hire.price.hidden = !canHire;
    if (canHire) {
      entry.hire.price.textContent = `${formatCompact(hireCost)}g`;
    }
    syncArmoryPinButton(entry.hire.pin);
  }

  if (entry.champ) {
    const maxChamps = game.getMaxChampions();
    const champPinned = quickBuyIds.includes('hire:champion');
    const showChamp = maxChamps > 0 || champPinned;
    entry.champ.group.hidden = !showChamp;
    if (showChamp) {
      const canHireChamp = game.canHireChampion();
      const champAlive = game.getLivingChampionsCount();
      const champCost = game.getHireChampionCost();
      entry.champ.btn.disabled = !canHireChamp || (!game.unlimitedGold && game.gold < champCost);
      entry.champ.label.textContent = maxChamps === 0
        ? 'Hire Champion (Rank 6)'
        : canHireChamp
          ? `Hire Champion (${champAlive}/${maxChamps})`
          : `Champions Full (${champAlive}/${maxChamps})`;
      entry.champ.price.hidden = !canHireChamp;
      if (canHireChamp) {
        entry.champ.price.textContent = `${formatCompact(champCost)}g`;
      }
      syncArmoryPinButton(entry.champ.pin);
    }
  }

  if (entry.sellBtn) {
    const sellValue = game.getUpgradeSellValue(def.id);
    entry.sellBtn.hidden = sellValue <= 0;
    if (sellValue > 0) {
      entry.sellBtn.title = `Sell 1 rank for ${formatCompact(sellValue)} gold (75% refund)`;
      entry.sellBtn.textContent = `Sell +${formatCompact(sellValue)}g`;
    }
  }
}

function renderArmory() {
  const prevFocus = document.activeElement;
  const focusUpgradeId = prevFocus?.dataset?.upgradeId || null;
  const focusAction = prevFocus?.dataset?.action || null;

  armoryGold.textContent = game.unlimitedGold ? '∞' : formatCompact(game.gold);
  armoryWaveSummary.textContent = `Tier ${game.tier} · ${formatTime(game.elapsed)} — Pause anytime to spend gold and fortify your defenses.`;

  const filteredDefs =
    activeArmoryTab === 'all' ? UPGRADE_DEFS : UPGRADE_DEFS.filter((def) => def.category === activeArmoryTab);

  // Show unlocked items first, then upcoming locked teasers ordered by unlock tier
  const visibleDefs = filteredDefs.toSorted((a, b) => {
    const ua = game.isUpgradeUnlocked(a.id) ? 0 : 1;
    const ub = game.isUpgradeUnlocked(b.id) ? 0 : 1;
    if (ua !== ub) return ua - ub;
    return (a.unlockTier || 1) - (b.unlockTier || 1);
  });

  const orderKey = visibleDefs.map((d) => d.id).join(',');
  const cards = [];
  for (const def of visibleDefs) {
    const entry = getOrCreateArmoryCard(def);
    updateArmoryCard(entry, def);
    cards.push(entry.card);
  }

  if (orderKey !== lastArmoryOrder) {
    lastArmoryOrder = orderKey;
    upgradeGrid.replaceChildren(...cards);
  }

  renderArmoryQuickBuyTray();

  // Keep keyboard focus on an active button if the interacted control became disabled or hidden
  if (focusUpgradeId && focusAction && armoryDialog.open) {
    const stillFocused = document.activeElement === prevFocus && !prevFocus.disabled && !prevFocus.closest('[hidden]');
    if (!stillFocused) {
      const candidates = upgradeGrid.querySelectorAll(
        `button[data-upgrade-id="${focusUpgradeId}"][data-action="${focusAction}"]:not(:disabled), button[data-upgrade-id="${focusUpgradeId}"]:not(:disabled)`
      );
      const nextBtn = Array.from(candidates).find((b) => !b.closest('[hidden]'));
      if (nextBtn) nextBtn.focus({ preventScroll: true });
    }
  }
}

function selectArmoryTab(tabBtn, moveFocus = false) {
  const nextTab = tabBtn.dataset.tab || 'all';
  if (activeArmoryTab === nextTab && !moveFocus) return;
  activeArmoryTab = nextTab;
  for (const b of armoryTabBtns) {
    const isSelected = b === tabBtn;
    b.setAttribute('aria-selected', String(isSelected));
    // TODO(baseline/focusgroup): Remove manual roving tabIndex assignment (focusgroupstart is already toggled below).
    b.tabIndex = isSelected ? 0 : -1;
    b.toggleAttribute('focusgroupstart', isSelected);
  }
  upgradeGrid.setAttribute('aria-labelledby', tabBtn.id);
  tabBtn.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' });
  if (moveFocus) tabBtn.focus();
  renderArmory();
}

for (let i = 0; i < armoryTabBtns.length; i++) {
  const tabBtn = armoryTabBtns[i];
  tabBtn.addEventListener('click', () => selectArmoryTab(tabBtn, false));
  if (hasNativeFocusgroup) {
    tabBtn.addEventListener('focus', () => selectArmoryTab(tabBtn, false));
  } else {
    // TODO(baseline/focusgroup): Remove manual arrow-key roving focus fallback and feature check.
    tabBtn.addEventListener('keydown', (e) => {
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (i + 1) % armoryTabBtns.length;
      else if (e.key === 'ArrowLeft') nextIdx = (i - 1 + armoryTabBtns.length) % armoryTabBtns.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = armoryTabBtns.length - 1;
      if (nextIdx !== -1) {
        e.preventDefault();
        selectArmoryTab(armoryTabBtns[nextIdx], true);
      }
    });
  }
}

function openArmory() {
  if (game.phase !== 'playing') return;
  closeQuickBuyPicker();
  if (!game.paused) {
    game.paused = true;
    pausedByModal = true;
  }
  if (armoryQbStatus) {
    armoryQbStatus.textContent = '';
    armoryQbStatus.classList.remove('is-warn');
  }
  renderArmory();
  if (!armoryDialog.open) armoryDialog.showModal();
  syncHud(game);
}

function openHelp() {
  closeQuickBuyPicker();
  if (game.phase === 'playing' && !game.paused) {
    game.paused = true;
    pausedByModal = true;
  }
  if (!helpDialog.open) helpDialog.showModal();
  syncHud(game);
}

function handleModalClose(dialog) {
  dialog.returnValue = '';
  if (pausedByModal && !armoryDialog.open && !helpDialog.open && !isQuickBuyPickerOpen()) {
    pausedByModal = false;
    game.paused = false;
  }
  syncHud(game);
}

armoryDialog.addEventListener('close', () => handleModalClose(armoryDialog));
helpDialog.addEventListener('close', () => handleModalClose(helpDialog));
endDialog.addEventListener('close', () => {
  endDialog.returnValue = '';
});

function showEndDialog(g) {
  closeQuickBuyPicker();
  const accuracy = g.arrowsFired > 0 ? Math.round((g.arrowsHit / g.arrowsFired) * 100) : 0;
  endBadge.textContent = 'KEEP FALLEN';
  endTitle.textContent = `Fallen at Tier ${g.tier}`;
  endMessage.textContent = `You held the keep for ${formatTime(g.elapsed)}. Refine your upgrades and push further next run!`;

  const statItems = [
    ['FINAL SCORE', g.score.toLocaleString()],
    ['TIER / TIME', `Tier ${g.tier} · ${formatTime(g.elapsed)}`],
    ['INVADERS SLAIN', g.flings > 0 ? `${g.kills} (${g.flings} flung)` : String(g.kills)],
    ['HEADSHOTS / ACCURACY', `${g.headshots} (${accuracy}%)`],
  ];
  const statBoxes = statItems.map(([label, val]) => {
    const box = document.createElement('div');
    box.className = 'end-stat-box';
    const labelEl = document.createElement('span');
    labelEl.className = 'label';
    labelEl.textContent = label;
    const valEl = document.createElement('span');
    valEl.className = 'val';
    valEl.textContent = val;
    box.append(labelEl, valEl);
    return box;
  });
  endStats.replaceChildren(...statBoxes);

  if (!endDialog.open) endDialog.showModal();
  btnRestart.focus();
  updateHighscoreBanner();
}

// Button listeners
btnResume.addEventListener('click', () => {
  titleOverlay.hidden = true;
  if (!game.resumeSavedRun()) {
    titleOverlay.hidden = false;
    updateHighscoreBanner();
  }
});

btnStart.addEventListener('click', () => {
  const diff = document.querySelector('input[name="difficulty"]:checked')?.value || 'standard';
  game.clearSavedRun();
  titleOverlay.hidden = true;
  game.reset(diff, false);
});

function syncSoundIcons(muted) {
  iconSoundOn.hidden = muted;
  iconSoundOff.hidden = !muted;
  btnSound.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
  btnSound.setAttribute('aria-pressed', String(muted));
}
syncSoundIcons(sound.muted);

btnSound.addEventListener('click', () => {
  syncSoundIcons(sound.toggleMute());
});

btnShake.addEventListener('click', () => {
  if (renderer.reducedMotion) {
    renderer.shakeEnabled = false;
    syncShakeButton();
    return;
  }
  renderer.shakeEnabled = !renderer.shakeEnabled;
  try {
    localStorage.setItem(SHAKE_PREF_KEY, renderer.shakeEnabled ? 'on' : 'off');
  } catch {
    // Ignore storage errors
  }
  syncShakeButton();
});

btnSpeed.addEventListener('click', () => {
  game.cycleGameSpeed();
  btnSpeed.blur();
  syncHud(game);
});

btnPause.addEventListener('click', () => {
  game.togglePause();
});

// Pause gameplay automatically when Help dialog opens via declarative Invoker Command
helpDialog.addEventListener('command', (e) => {
  if (e.command === 'show-modal') {
    closeQuickBuyPicker();
    if (game.phase === 'playing' && !game.paused) {
      game.paused = true;
      pausedByModal = true;
      syncHud(game);
    }
  }
});

cheatWarpForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const target = parseInt(cheatWaveInput.value, 10);
  if (!Number.isFinite(target) || target < 1) return;
  closeQuickBuyPicker();
  if (armoryDialog.open) armoryDialog.close();
  if (helpDialog.open) helpDialog.close();
  if (endDialog.open) endDialog.close();
  pausedByModal = false;
  game.warpToTier(target);
  cheatWaveInput.value = '';
  cheatWaveInput.blur();
  syncHud(game);
});

btnArmory.addEventListener('click', openArmory);

btnRestart.addEventListener('click', () => {
  endDialog.close();
  game.clearSavedRun();
  titleOverlay.hidden = false;
  game.reset(game.difficulty, true);
  updateHighscoreBanner();
});

for (let i = 0; i < focusBtns.length; i++) {
  const btn = focusBtns[i];
  btn.addEventListener('click', () => {
    game.setFocusTarget(btn.dataset.focus);
  });
  // TODO(baseline/focusgroup): Remove manual arrow-key roving focus handler in favor of focusgroup="radiogroup nomemory".
  btn.addEventListener('keydown', (e) => {
    let next = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % focusBtns.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + focusBtns.length) % focusBtns.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = focusBtns.length - 1;
    if (next !== -1) {
      e.preventDefault();
      game.setFocusTarget(focusBtns[next].dataset.focus);
      focusBtns[next].focus();
    }
  });
}

if (btnGrabMode) {
  btnGrabMode.addEventListener('click', () => {
    game.toggleGrabMode();
    btnGrabMode.blur();
  });
}

for (const key of ['volley', 'tar', 'catapult', 'gateslam']) {
  abilityBtns[key].addEventListener('click', () => {
    game.activateAbility(key, false);
    syncHud(game);
  });
}

// Canvas Pointer Events
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  const pos = renderer.screenToWorld(e.clientX, e.clientY);
  game.onPointerDown(pos, e.button);
  syncHud(game);
});

canvas.addEventListener('pointermove', (e) => {
  const pos = renderer.screenToWorld(e.clientX, e.clientY);
  game.onPointerMove(pos);
});

canvas.addEventListener('pointerup', (e) => {
  game.onPointerUp(e.button);
  syncHud(game);
});

canvas.addEventListener('pointercancel', () => {
  game.onPointerUp(null);
  syncHud(game);
});

// Keyboard shortcuts (including Spacebar Longbow + Konami Code unlimited gold cheat)
let spaceDrawing = false;
const KONAMI_SEQ = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let konamiIdx = 0;

window.addEventListener('keydown', (e) => {
  // Don't hijack typing when entering a wave number in the Konami warp input
  if (document.activeElement === cheatWaveInput) return;

  // Track Konami Code sequence (works during gameplay and inside Armory!)
  const expected = KONAMI_SEQ[konamiIdx];
  const pressed = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (pressed === expected) {
    konamiIdx++;
    if (konamiIdx === KONAMI_SEQ.length) {
      konamiIdx = 0;
      if (game.phase !== 'title') {
        game.enableUnlimitedGold();
        if (armoryDialog.open) renderArmory();
        if (isQuickBuyPickerOpen()) renderQuickBuyPicker();
      }
    }
  } else {
    konamiIdx = pressed === KONAMI_SEQ[0] ? 1 : 0;
  }

  if (isQuickBuyPickerOpen()) {
    if (!hasNativePopover && e.key === 'Escape') {
      closeQuickBuyPicker();
      btnQbManage?.focus();
    }
    return;
  }

  if (armoryDialog.open || helpDialog.open || endDialog.open) {
    if (e.key.toLowerCase() === 'u' && armoryDialog.open) {
      armoryDialog.close();
    }
    return;
  }

  if (game.phase === 'title') return;

  if (e.code === 'Space' || e.key === ' ') {
    e.preventDefault();
    if (!e.repeat && game.startBowDraw()) {
      spaceDrawing = true;
      syncHud(game);
    }
    return;
  }

  if (e.metaKey || e.ctrlKey || e.altKey) return;

  const k = e.key.toLowerCase();
  const focusHotkeys = { 0: 'auto', 1: 'air', 2: 'drummers', 3: 'runners', 4: 'bosses', 5: 'catapult' };
  if (focusHotkeys[k]) {
    game.setFocusTarget(focusHotkeys[k]);
  } else if (k === 'q') {
    game.activateAbility('volley', true);
  } else if (k === 'w') {
    game.activateAbility('tar', true);
  } else if (k === 'e') {
    game.activateAbility('catapult', true);
  } else if (k === 'r') {
    game.activateAbility('gateslam', true);
  } else if (k === 'z') {
    triggerQuickBuySlot(0);
  } else if (k === 'x') {
    triggerQuickBuySlot(1);
  } else if (k === 'c') {
    triggerQuickBuySlot(2);
  } else if (k === 'u') {
    openArmory();
  } else if (k === 'f') {
    game.cycleGameSpeed();
  } else if (k === 'p') {
    game.togglePause();
  } else if (k === 'm') {
    syncSoundIcons(sound.toggleMute());
  } else if (k === '?' || k === '/') {
    openHelp();
  } else if (k === 'escape') {
    game.targetingAbility = null;
  }
  syncHud(game);
});

window.addEventListener('keyup', (e) => {
  if ((e.code === 'Space' || e.key === ' ') && spaceDrawing) {
    spaceDrawing = false;
    game.releaseBowDraw();
    syncHud(game);
  }
});

window.addEventListener('blur', () => {
  spaceDrawing = false;
  game.cancelActiveInputs();
});

// Responsive resize (ResizeObserver tracks both window resize and HUD/dock line-wrap reflows)
if (typeof ResizeObserver !== 'undefined' && stageWrap) {
  new ResizeObserver(() => renderer.resize()).observe(stageWrap);
} else {
  window.addEventListener('resize', () => renderer.resize());
}
renderer.resize();

let rafId = null;
let lastTime = performance.now();

function loop(now) {
  rafId = null;
  const dt = (now - lastTime) / 1000;
  lastTime = now;
  game.update(dt);
  renderer.render(game);
  if (!document.hidden) {
    rafId = requestAnimationFrame(loop);
  }
}

function startLoop() {
  if (rafId !== null || document.hidden) return;
  lastTime = performance.now();
  rafId = requestAnimationFrame(loop);
}

function stopLoop() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopLoop();
  else startLoop();
});

startLoop();
