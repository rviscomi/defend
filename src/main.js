import { ABILITY_BASE, formatCompact, UPGRADE_DEFS } from './constants.js';
import { sound } from './audio.js';
import { createUpgradeArt } from './cardArt.js';
import { Game } from './game.js';
import { Renderer } from './renderer.js';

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

function syncHud(g) {
  // Wall HP (native <progress>)
  const pct = Math.max(0, Math.min(100, (g.castleHp / g.castleMaxHp) * 100));
  const roundedHp = Math.ceil(g.castleHp);
  hudHpText.textContent = `${formatCompact(roundedHp)} / ${formatCompact(g.castleMaxHp)}`;
  hudHpBar.max = g.castleMaxHp;
  hudHpBar.value = roundedHp;
  hudHpBar.classList.toggle('warn', pct <= 55 && pct > 25);
  hudHpBar.classList.toggle('danger', pct <= 25);

  // Gold & Score
  hudGold.textContent = g.unlimitedGold ? '∞' : formatCompact(g.gold);
  hudScore.textContent = formatCompact(g.score);

  // Endless Siege status
  hudWaveLabel.textContent = `Tier ${g.tier}`;
  if (g.phase === 'playing') {
    const alive = g.enemies.filter((e) => e.state !== 'dead').length;
    hudEnemiesLeft.textContent = `${formatTime(g.elapsed)} · ${alive} invader${alive === 1 ? '' : 's'}`;
  } else {
    hudEnemiesLeft.textContent = 'Prepare your bow';
  }

  // Siege condition badge (Wind / Blood Moon / Iron Rain / Warhorn)
  if (g.warhornTimer > 0) {
    hudCondition.hidden = false;
    hudCondition.classList.remove('blood-moon');
    hudConditionText.textContent = `Warhorn ${Math.ceil(g.warhornTimer)}s`;
    hudCondition.title = '+40% defender fire rate active';
  } else if (g.phase === 'playing' && g.condition && g.condition.label) {
    hudCondition.hidden = false;
    hudCondition.classList.toggle('blood-moon', g.condition.id === 'bloodMoon');
    const dir = g.condition.wind < 0 ? '← ' : g.condition.wind > 0 ? '→ ' : '';
    hudConditionText.textContent = `${dir}${g.condition.label}`;
    hudCondition.title = g.condition.desc;
  } else {
    hudCondition.hidden = true;
  }

  // Combo
  const mult = g.getComboMultiplier();
  if (mult > 1) {
    hudCombo.hidden = false;
    hudComboText.textContent = `${mult.toFixed(1).replace('.0', '')}× Combo (${g.combo})`;
  } else {
    hudCombo.hidden = true;
  }

  // Konami Code Tier Warp control
  cheatWarpForm.hidden = !g.unlimitedGold || g.phase === 'title';
  if (g.unlimitedGold && document.activeElement !== cheatWaveInput) {
    cheatWaveInput.placeholder = `T${g.tier}`;
  }

  // Canvas cursor class & AI Focus Fire buttons
  const showReticle = g.phase === 'playing' && !g.paused && !g.grabbedEnemy;
  canvas.classList.toggle('reticle-active', showReticle);
  canvas.classList.toggle('tool-grab', g.activeTool === 'grab');
  canvas.classList.toggle('grabbing', Boolean(g.grabbedEnemy));
  canvas.classList.toggle('tool-target', Boolean(g.targetingAbility));

  if (btnGrabMode) {
    const grabOn = g.activeTool === 'grab';
    btnGrabMode.classList.toggle('active', grabOn);
    btnGrabMode.setAttribute('aria-pressed', String(grabOn));
  }

  for (const btn of focusBtns) {
    const active = btn.dataset.focus === g.focusTarget;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
    // TODO(baseline/focusgroup): Replace manual roving tabIndex with focusgroupstart.
    btn.tabIndex = active ? 0 : -1;
  }

  // Abilities cooldowns & tier locks
  for (const key of ['volley', 'tar', 'catapult', 'gateslam']) {
    const unlocked = g.isAbilityUnlocked(key);
    const cd = g.cooldowns[key];
    const maxCd = g.getAbilityCooldownMax(key);
    const ratio = !unlocked ? 1 : maxCd > 0 ? Math.min(1, cd / maxCd) : 0;
    abilityBtns[key].disabled = !unlocked || cd > 0 || g.phase !== 'playing';
    abilityBtns[key].classList.toggle('targeting', unlocked && g.targetingAbility === key);
    cdOverlays[key].style.transform = `scaleY(${ratio})`;
    if (!unlocked) {
      const t = ABILITY_BASE[key].unlockWave;
      cdTexts[key].textContent = `T${t}`;
      abilityBtns[key].title = `${ABILITY_BASE[key].name} — Unlocks at Tier ${t}`;
    } else {
      cdTexts[key].textContent = cd > 0 ? `${Math.ceil(cd)}s` : '';
      abilityBtns[key].title = abilityBtns[key].dataset.baseTitle || ABILITY_BASE[key].name;
    }
  }

  armoryDot.hidden = !g.canAffordAnyUpgrade();
  labelSpeed.textContent = `${g.gameSpeed}×`;
  btnSpeed.classList.toggle('active', g.gameSpeed > 1);
  btnSpeed.setAttribute('aria-label', `Game speed: ${g.gameSpeed}x`);
  labelPause.textContent = g.paused ? 'Resume' : 'Pause';
  btnPause.setAttribute('aria-label', g.paused ? 'Resume game' : 'Pause game');
  btnPause.setAttribute('aria-pressed', String(Boolean(g.paused)));
}

const ARMORY_CATEGORIES = {
  offense: new Set(['bowPower', 'sharpshooter', 'ballista', 'mortar', 'abilities', 'veteran']),
  castle: new Set(['wallFortify', 'moat', 'gateSpikes', 'brazier', 'belltower', 'treasury', 'towerArchers', 'barracks', 'masons']),
  relics: new Set(['sunfire', 'aegis', 'cataclysm', 'warhorn', 'repair', 'healDefenders']),
};

function renderArmory() {
  const prevFocus = document.activeElement;
  const focusUpgradeId = prevFocus?.dataset?.upgradeId || null;
  const focusAction = prevFocus?.dataset?.action || null;

  armoryGold.textContent = game.unlimitedGold ? '∞' : formatCompact(game.gold);
  armoryWaveSummary.textContent = `Tier ${game.tier} · ${formatTime(game.elapsed)} — Pause anytime to spend gold and fortify your defenses.`;

  const filteredDefs =
    activeArmoryTab === 'all'
      ? UPGRADE_DEFS
      : UPGRADE_DEFS.filter((def) => ARMORY_CATEGORIES[activeArmoryTab]?.has(def.id));

  // Show unlocked items first, then upcoming locked teasers ordered by unlock wave
  const visibleDefs = filteredDefs.toSorted((a, b) => {
    const ua = game.isUpgradeUnlocked(a.id) ? 0 : 1;
    const ub = game.isUpgradeUnlocked(b.id) ? 0 : 1;
    if (ua !== ub) return ua - ub;
    return (a.unlockWave || 1) - (b.unlockWave || 1);
  });

  const cards = visibleDefs.map((def) => {
    const lvl = game.upgrades[def.id] || 0;
    const unlocked = game.isUpgradeUnlocked(def.id);
    const maxed = !def.isConsumable && !def.isRepeatable && lvl >= def.maxLevel;
    const cost = game.getUpgradeCost(def.id);
    const fullHp =
      (def.id === 'repair' && game.castleHp >= game.castleMaxHp) ||
      (def.id === 'healDefenders' && !game.hasInjuredDefender());
    const combatLocked = Boolean(def.combatOnly && game.phase !== 'playing');
    const canBuy = unlocked && !maxed && !fullHp && !combatLocked && (game.unlimitedGold || game.gold >= cost);

    const card = document.createElement('div');
    card.className = `upgrade-card${def.isLegendary ? ' legendary' : ''}${unlocked ? '' : ' locked'}`;

    const artWrap = document.createElement('div');
    artWrap.className = 'upgrade-art-wrap';
    artWrap.append(createUpgradeArt(def.id));

    const lvlEl = document.createElement('span');
    lvlEl.className = 'upgrade-lvl';
    lvlEl.textContent = !unlocked
      ? `Tier ${def.unlockWave}`
      : def.isConsumable
        ? 'Instant'
        : def.isRepeatable
          ? `Rank ${lvl}`
          : `Lvl ${lvl}/${def.maxLevel}`;
    artWrap.append(lvlEl);

    const content = document.createElement('div');
    content.className = 'upgrade-content';

    const nameEl = document.createElement('div');
    nameEl.className = 'upgrade-name';
    nameEl.textContent = def.name;

    const descEl = document.createElement('p');
    descEl.className = 'upgrade-desc';
    const baseDesc = def.desc(lvl);
    if (def.id === 'towerArchers') {
      const alive = game.getLivingArchersCount();
      const fallen = game.getFallenArchersCount();
      descEl.textContent = `${baseDesc} (${alive}/12 stationed${fallen > 0 ? `, ${fallen} fallen` : ''})`;
    } else if (def.id === 'barracks') {
      const alive = game.getLivingPikemenCount();
      const fallen = game.getFallenPikemenCount();
      const champAlive = game.getLivingChampionsCount();
      const champCap = game.getMaxChampions();
      const champNote = champCap > 0 ? `, ${champAlive}/${champCap} Champ` : '';
      descEl.textContent = `${baseDesc} (${alive}/8 stationed${champNote}${fallen > 0 ? `, ${fallen} fallen` : ''})`;
    } else {
      descEl.textContent = baseDesc;
    }

    const actions = document.createElement('div');
    actions.className = 'upgrade-actions';

    const buyBtn = document.createElement('button');
    buyBtn.type = 'button';
    buyBtn.className = 'upgrade-buy-btn';
    buyBtn.dataset.upgradeId = def.id;
    buyBtn.dataset.action = 'buy';
    buyBtn.disabled = !canBuy;

    const actionSpan = document.createElement('span');
    actionSpan.textContent = !unlocked
      ? `Unlocks Tier ${def.unlockWave}`
      : maxed
        ? 'Maxed'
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
    buyBtn.append(actionSpan);

    if (!unlocked || (!maxed && !fullHp)) {
      const priceSpan = document.createElement('span');
      priceSpan.className = 'price';
      priceSpan.textContent = `${formatCompact(cost)}g`;
      buyBtn.append(priceSpan);
    }

    buyBtn.addEventListener('click', () => {
      if (game.buyUpgrade(def.id)) {
        renderArmory();
      }
    });

    actions.append(buyBtn);

    if (def.id === 'towerArchers' && game.canHireArcher()) {
      const hireCost = game.getHireArcherCost();
      const hireBtn = document.createElement('button');
      hireBtn.type = 'button';
      hireBtn.className = 'upgrade-buy-btn';
      hireBtn.dataset.upgradeId = def.id;
      hireBtn.dataset.action = 'hire';
      hireBtn.disabled = !game.unlimitedGold && game.gold < hireCost;
      const hLabel = document.createElement('span');
      hLabel.textContent = `Hire Archer (${game.getLivingArchersCount()}/12)`;
      const hPrice = document.createElement('span');
      hPrice.className = 'price';
      hPrice.textContent = `${formatCompact(hireCost)}g`;
      hireBtn.append(hLabel, hPrice);
      hireBtn.addEventListener('click', () => {
        if (game.hireDefender('towerArchers')) {
          renderArmory();
        }
      });
      actions.append(hireBtn);
    }

    if (def.id === 'barracks') {
      if (game.canHirePikeman()) {
        const hireCost = game.getHirePikemanCost();
        const hireBtn = document.createElement('button');
        hireBtn.type = 'button';
        hireBtn.className = 'upgrade-buy-btn';
        hireBtn.dataset.upgradeId = def.id;
        hireBtn.dataset.action = 'hire';
        hireBtn.disabled = !game.unlimitedGold && game.gold < hireCost;
        const hLabel = document.createElement('span');
        hLabel.textContent = `Hire Pikeman (${game.getLivingPikemenCount()}/8)`;
        const hPrice = document.createElement('span');
        hPrice.className = 'price';
        hPrice.textContent = `${formatCompact(hireCost)}g`;
        hireBtn.append(hLabel, hPrice);
        hireBtn.addEventListener('click', () => {
          if (game.hireDefender('barracks')) {
            renderArmory();
          }
        });
        actions.append(hireBtn);
      }
      if (game.canHireChampion()) {
        const champCost = game.getHireChampionCost();
        const champBtn = document.createElement('button');
        champBtn.type = 'button';
        champBtn.className = 'upgrade-buy-btn';
        champBtn.dataset.upgradeId = def.id;
        champBtn.dataset.action = 'hireChamp';
        champBtn.disabled = !game.unlimitedGold && game.gold < champCost;
        const cLabel = document.createElement('span');
        cLabel.textContent = `Hire Champion (${game.getLivingChampionsCount()}/${game.getMaxChampions()})`;
        const cPrice = document.createElement('span');
        cPrice.className = 'price';
        cPrice.textContent = `${formatCompact(champCost)}g`;
        champBtn.append(cLabel, cPrice);
        champBtn.addEventListener('click', () => {
          if (game.hireDefender('champion')) {
            renderArmory();
          }
        });
        actions.append(champBtn);
      }
    }

    const sellValue = game.getUpgradeSellValue(def.id);
    if (sellValue > 0) {
      const sellBtn = document.createElement('button');
      sellBtn.type = 'button';
      sellBtn.className = 'upgrade-sell-btn';
      sellBtn.dataset.upgradeId = def.id;
      sellBtn.dataset.action = 'sell';
      sellBtn.title = `Sell 1 rank for ${formatCompact(sellValue)} gold (75% refund)`;
      sellBtn.textContent = `Sell +${formatCompact(sellValue)}g`;
      sellBtn.addEventListener('click', () => {
        if (game.sellUpgrade(def.id)) {
          renderArmory();
        }
      });
      actions.append(sellBtn);
    }

    content.append(nameEl, descEl, actions);
    card.append(artWrap, content);
    return card;
  });

  upgradeGrid.replaceChildren(...cards);

  // Restore keyboard focus to the interacted upgrade button if still present
  if (focusUpgradeId && focusAction && armoryDialog.open) {
    const nextBtn =
      upgradeGrid.querySelector(`button[data-upgrade-id="${focusUpgradeId}"][data-action="${focusAction}"]:not(:disabled)`) ||
      upgradeGrid.querySelector(`button[data-upgrade-id="${focusUpgradeId}"]:not(:disabled)`);
    if (nextBtn) nextBtn.focus({ preventScroll: true });
  }
}

function selectArmoryTab(tabBtn, moveFocus = false) {
  activeArmoryTab = tabBtn.dataset.tab || 'all';
  for (const b of armoryTabBtns) {
    const isSelected = b === tabBtn;
    b.setAttribute('aria-selected', String(isSelected));
    // TODO(baseline/focusgroup): Remove manual roving tabIndex assignment (focusgroupstart is already toggled below).
    b.tabIndex = isSelected ? 0 : -1;
    b.toggleAttribute('focusgroupstart', isSelected);
  }
  upgradeGrid.setAttribute('aria-labelledby', tabBtn.id);
  tabBtn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (moveFocus) tabBtn.focus();
  renderArmory();
}

for (let i = 0; i < armoryTabBtns.length; i++) {
  const tabBtn = armoryTabBtns[i];
  tabBtn.addEventListener('click', () => selectArmoryTab(tabBtn, false));
  // TODO(baseline/focusgroup): Remove manual arrow-key roving focus handler in favor of focusgroup="tablist nomemory".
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

function openArmory() {
  if (game.phase !== 'playing') return;
  if (!game.paused) {
    game.paused = true;
    pausedByModal = true;
  }
  renderArmory();
  if (!armoryDialog.open) armoryDialog.showModal();
  syncHud(game);
}

function openHelp() {
  if (game.phase === 'playing' && !game.paused) {
    game.paused = true;
    pausedByModal = true;
  }
  if (!helpDialog.open) helpDialog.showModal();
  syncHud(game);
}

function handleModalClose(dialog) {
  dialog.returnValue = '';
  if (pausedByModal) {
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

function showEndDialog(_victory, g) {
  const accuracy = g.arrowsFired > 0 ? Math.round((g.arrowsHit / g.arrowsFired) * 100) : 0;
  endBadge.textContent = 'KEEP FALLEN';
  endBadge.classList.remove('victory');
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
  if (game.phase !== 'playing') return;
  game.paused = !game.paused;
  syncHud(game);
});

// Pause gameplay automatically when Help dialog opens via declarative Invoker Command
helpDialog.addEventListener('command', (e) => {
  if (e.command === 'show-modal' && game.phase === 'playing' && !game.paused) {
    game.paused = true;
    pausedByModal = true;
    syncHud(game);
  }
});

cheatWarpForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const target = parseInt(cheatWaveInput.value, 10);
  if (!Number.isFinite(target) || target < 1) return;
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
    game.activeTool = game.activeTool === 'grab' ? 'bow' : 'grab';
    btnGrabMode.blur();
    syncHud(game);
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
      }
    }
  } else {
    konamiIdx = pressed === KONAMI_SEQ[0] ? 1 : 0;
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
    if (game.phase === 'playing' && !game.paused && !e.repeat && !game.grabbedEnemy) {
      game.targetingAbility = null;
      game.isDrawingBow = true;
      game.bowPower = 0.36;
      game.overdrawTimer = 0;
      game.updateBowAim(game.pointerWorld);
      spaceDrawing = true;
      syncHud(game);
    }
    return;
  }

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
  } else if (k === 'u') {
    openArmory();
  } else if (k === 'f') {
    game.cycleGameSpeed();
  } else if (k === 'p') {
    if (game.phase === 'playing') game.paused = !game.paused;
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
    if (game.phase === 'playing' && !game.paused && game.isDrawingBow) {
      game.firePlayerBow();
    }
    game.isDrawingBow = false;
    game.bowPower = 0.35;
    syncHud(game);
  }
});

window.addEventListener('blur', () => {
  spaceDrawing = false;
  game.isDrawingBow = false;
  game.bowPower = 0.35;
  if (game.grabbedEnemy) {
    if (game.grabbedEnemy.state !== 'dead') {
      game.grabbedEnemy.state = 'flung';
      game.grabbedEnemy.vx = 0;
      game.grabbedEnemy.vy = 0;
    }
    game.grabbedEnemy = null;
    game.grabSamples = [];
  }
});

// Responsive resize (tracks both window resize AND HUD/dock line-wrap reflows)
window.addEventListener('resize', () => renderer.resize());
if (typeof ResizeObserver !== 'undefined' && stageWrap) {
  new ResizeObserver(() => renderer.resize()).observe(stageWrap);
}
renderer.resize();

let rafId = null;
let lastTime = performance.now();
let stageSkipped = false;

function loop(now) {
  rafId = null;
  const dt = (now - lastTime) / 1000;
  lastTime = now;
  game.update(dt);
  renderer.render(game);
  if (!stageSkipped && !document.hidden) {
    rafId = requestAnimationFrame(loop);
  }
}

function startLoop() {
  if (rafId !== null || stageSkipped || document.hidden) return;
  lastTime = performance.now();
  rafId = requestAnimationFrame(loop);
}

function stopLoop() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

stageWrap.addEventListener('contentvisibilityautostatechange', (e) => {
  stageSkipped = e.skipped;
  if (stageSkipped) stopLoop();
  else startLoop();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopLoop();
  else startLoop();
});

startLoop();
