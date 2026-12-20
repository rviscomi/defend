import { CASTLE_TOP_Y, CASTLE_X, GRAVITY, GROUND_Y, WORLD_H, WORLD_W } from './constants.js';

// Sky mood palettes progressing across waves
const SKY_MOODS = [
  { top: '#efe5ce', bottom: '#f9f3e3', sun: '#e9b23b', hill: '#ddd0b4' }, // Dawn
  { top: '#e6e8dc', bottom: '#f7f2e4', sun: '#f2c14e', hill: '#d7cdb6' }, // Midday
  { top: '#ebd5bc', bottom: '#f7e9d3', sun: '#d96b1f', hill: '#d1be9f' }, // Sunset
  { top: '#d6c6ba', bottom: '#ece0d1', sun: '#c2352b', hill: '#bfae9c' }, // Dusk
  { top: '#ccb5b2', bottom: '#e8d8d0', sun: '#9e1919', hill: '#b69f99' }, // Blood Moon Siege
];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.dpr = window.devicePixelRatio || 1;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reducedMotion = motionQuery.matches;
    this.shakeEnabled = !this.reducedMotion;
    motionQuery.addEventListener('change', (e) => {
      this.reducedMotion = e.matches;
      if (e.matches) this.shakeEnabled = false;
      this.onMotionChange?.(this.shakeEnabled);
    });
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(rect.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * this.dpr));

    // Fit WORLD_W x WORLD_H inside canvas preserving aspect ratio while filling background cleanly
    const scaleX = rect.width / WORLD_W;
    const scaleY = rect.height / WORLD_H;
    this.scale = Math.min(scaleX, scaleY);
    this.offsetX = (rect.width - WORLD_W * this.scale) * 0.5;
    this.offsetY = (rect.height - WORLD_H * this.scale) * 0.5;
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.offsetX) / this.scale,
      y: (sy - this.offsetY) / this.scale,
    };
  }

  render(game) {
    const ctx = this.ctx;
    const w = this.canvas.width / this.dpr;
    const h = this.canvas.height / this.dpr;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Fill outer letterbox with warm parchment edge
    ctx.fillStyle = '#e7ddc7';
    ctx.fillRect(0, 0, w, h);

    // Apply camera shake (respects both user Shake toggle and prefers-reduced-motion)
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeEnabled && !this.reducedMotion && game.shakeTime > 0) {
      const mag = game.shakeIntensity * (game.shakeTime / 0.35);
      shakeX = (Math.random() - 0.5) * mag;
      shakeY = (Math.random() - 0.5) * mag;
    }

    ctx.translate(this.offsetX + shakeX, this.offsetY + shakeY);
    ctx.scale(this.scale, this.scale);

    // Clip to logical world
    ctx.beginPath();
    ctx.rect(0, 0, WORLD_W, WORLD_H);
    ctx.clip();

    this.drawSkyAndTerrain(ctx, game);
    this.drawTarPools(ctx, game);
    this.drawCastle(ctx, game);
    this.drawBelltower(ctx, game);
    this.drawSunfire(ctx, game);
    this.drawBallista(ctx, game);
    this.drawMortar(ctx, game);
    this.drawTowerArchers(ctx, game);
    this.drawPlayerArcher(ctx, game);
    this.drawPikemen(ctx, game);
    this.drawEnemies(ctx, game);
    this.drawProjectiles(ctx, game);
    this.drawShockwaves(ctx, game);
    this.drawParticles(ctx, game);
    this.drawAimAndTargeting(ctx, game);
    this.drawFloatingTexts(ctx, game);

    if (game.paused && game.phase === 'playing') {
      this.drawPauseOverlay(ctx);
    }

    ctx.restore();
  }

  drawSkyAndTerrain(ctx, game) {
    const isBloodMoon = game.condition?.id === 'bloodMoon';
    const moodIdx = isBloodMoon
      ? SKY_MOODS.length - 1
      : Math.min(SKY_MOODS.length - 1, Math.floor((game.tier - 1) / 2));
    const mood = SKY_MOODS[moodIdx];

    const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    grad.addColorStop(0, mood.top);
    grad.addColorStop(1, mood.bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_W, GROUND_Y);

    // Subtle sketchbook notebook grid lines
    ctx.save();
    ctx.strokeStyle = 'rgba(120, 105, 85, 0.09)';
    ctx.lineWidth = 1;
    for (let y = 40; y < GROUND_Y; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_W, y);
      ctx.stroke();
    }
    ctx.restore();

    // Sun / Blood Moon sketch
    ctx.save();
    const sunX = 960;
    const sunY = 110;
    ctx.fillStyle = mood.sun;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(sunX, sunY, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Sketchy clouds drifting slowly
    ctx.save();
    ctx.strokeStyle = 'rgba(30, 27, 24, 0.25)';
    ctx.lineWidth = 1.8;
    const drift = this.reducedMotion ? 0 : (game.elapsed * 8) % (WORLD_W + 240);
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 330 + drift) % (WORLD_W + 240)) - 120;
      const cy = 75 + (i % 2) * 44;
      this._drawSketchCloud(ctx, cx, cy, 0.85 + (i % 3) * 0.15);
    }
    ctx.restore();

    // Distant far ridge (atmospheric depth layer)
    ctx.save();
    ctx.fillStyle = mood.hill;
    ctx.globalAlpha = 0.52;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(220, 395, 490, 465);
    ctx.quadraticCurveTo(810, 375, WORLD_W, 455);
    ctx.lineTo(WORLD_W, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Near rolling hills
    ctx.save();
    ctx.fillStyle = mood.hill;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(320, 445, 620, 508);
    ctx.quadraticCurveTo(920, 436, WORLD_W, 498);
    ctx.lineTo(WORLD_W, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(34, 29, 24, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 512);
    ctx.quadraticCurveTo(320, 445, 620, 508);
    ctx.quadraticCurveTo(920, 436, WORLD_W, 498);
    ctx.stroke();
    ctx.restore();

    // Ground earth fill
    ctx.fillStyle = '#d9ccb2';
    ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);

    // Ink ground line & cross-hatching
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(WORLD_W, GROUND_Y);
    ctx.stroke();

    // Ground pebbles & grass tufts
    ctx.strokeStyle = 'rgba(30, 27, 24, 0.45)';
    ctx.lineWidth = 1.6;
    for (let x = 230; x < WORLD_W - 20; x += 68) {
      const h = 5 + ((x * 17) % 6);
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x - 4, GROUND_Y - h);
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x + 3, GROUND_Y - h * 0.85);
      ctx.stroke();
    }
    for (let x = 20; x < WORLD_W; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y + 12);
      ctx.lineTo(x + 14, GROUND_Y + 24);
      ctx.stroke();
    }

    // Wind streaks when Gale Headwind or Tailwind Gusts are active
    const wind = game.condition?.wind || 0;
    if (wind !== 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(30, 27, 24, 0.22)';
      ctx.lineWidth = 1.6;
      const dir = Math.sign(wind);
      const speed = this.reducedMotion ? 0 : Math.abs(wind) * 1.1;
      for (let i = 0; i < 12; i++) {
        const rawX = (i * 117 + game.elapsed * speed * dir) % (WORLD_W + 160);
        const wx = rawX < -80 ? rawX + WORLD_W + 160 : rawX;
        const wy = 75 + ((i * 67) % 360);
        const len = 36 + (i % 3) * 18;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + len * dir, wy - 4);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawSketchCloud(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x - 36 * s, y);
    ctx.quadraticCurveTo(x - 42 * s, y - 16 * s, x - 20 * s, y - 16 * s);
    ctx.quadraticCurveTo(x - 8 * s, y - 30 * s, x + 12 * s, y - 18 * s);
    ctx.quadraticCurveTo(x + 36 * s, y - 20 * s, x + 38 * s, y);
    ctx.closePath();
    ctx.stroke();
  }

  drawCastle(ctx, game) {
    const fortLvl = game.upgrades.wallFortify;
    const hpRatio = Math.max(0, game.castleHp / game.castleMaxHp);

    ctx.save();
    // Main Keep body
    const wallLeft = 14;
    const wallW = CASTLE_X - wallLeft;
    const wallTop = CASTLE_TOP_Y;
    const wallH = GROUND_Y - wallTop;

    // Grand Imperial rear spire (unlocks at fortLvl >= 10)
    if (fortLvl >= 10) {
      ctx.fillStyle = '#c4beb3';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2.4;
      ctx.fillRect(88, wallTop - 132, 34, 132);
      ctx.strokeRect(88, wallTop - 132, 34, 132);
      // Tall cobalt conical spire
      ctx.fillStyle = '#28568a';
      ctx.beginPath();
      ctx.moveTo(82, wallTop - 132);
      ctx.lineTo(105, wallTop - 196);
      ctx.lineTo(128, wallTop - 132);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Golden finial orb
      ctx.fillStyle = '#e9b23b';
      ctx.beginPath();
      ctx.arc(105, wallTop - 199, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Arrow slit in rear spire
      ctx.fillStyle = '#1e1b18';
      ctx.fillRect(103, wallTop - 114, 4, 16);
    }

    // Back watchtower (unlocks visually at fortLvl >= 1)
    if (fortLvl >= 1) {
      ctx.fillStyle = fortLvl >= 7 ? '#c9c4ba' : fortLvl >= 4 ? '#d8cfbe' : '#e4dac5';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2.6;
      ctx.fillRect(24, wallTop - 95, 76, 95);
      ctx.strokeRect(24, wallTop - 95, 76, 95);

      // Watchtower stonework & arrow slits at higher ranks
      if (fortLvl >= 2) {
        ctx.fillStyle = '#1e1b18';
        ctx.fillRect(46, wallTop - 74, 4, 18);
        ctx.fillRect(74, wallTop - 74, 4, 18);
      }
      if (fortLvl >= 5) {
        // Cobalt slate gable roof ridge tucked behind tower parapet
        ctx.fillStyle = '#28568a';
        ctx.strokeStyle = '#1e1b18';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(20, wallTop - 110);
        ctx.lineTo(62, wallTop - 152);
        ctx.lineTo(104, wallTop - 110);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Gilded trim along tower cornice
        ctx.fillStyle = '#e9b23b';
        ctx.fillRect(22, wallTop - 97, 80, 4);
        ctx.strokeRect(22, wallTop - 97, 80, 4);
      }

      // Tower battlements (iron-capped at fortLvl >= 7)
      ctx.fillStyle = fortLvl >= 7 ? '#c9c4ba' : fortLvl >= 4 ? '#d8cfbe' : '#e4dac5';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(24 + i * 28, wallTop - 110, 18, 15);
        ctx.strokeRect(24 + i * 28, wallTop - 110, 18, 15);
        if (fortLvl >= 7) {
          ctx.fillStyle = '#4a433a';
          ctx.fillRect(24 + i * 28, wallTop - 112, 18, 4);
          ctx.strokeRect(24 + i * 28, wallTop - 112, 18, 4);
          ctx.fillStyle = '#c9c4ba';
        }
      }

      // Flagpole + cobalt banner waving (upgrades to gilded royal standard at fortLvl >= 5)
      const wave = Math.sin(game.elapsed * 5) * 4;
      const poleTop = fortLvl >= 5 ? wallTop - 196 : wallTop - 160;
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(62, fortLvl >= 5 ? wallTop - 152 : wallTop - 110);
      ctx.lineTo(62, poleTop);
      ctx.stroke();
      if (fortLvl >= 10) {
        ctx.fillStyle = '#e9b23b';
        ctx.beginPath();
        ctx.arc(62, poleTop - 3, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = '#28568a';
      ctx.beginPath();
      ctx.moveTo(62, poleTop + 2);
      ctx.quadraticCurveTo(86, poleTop + 4 + wave, fortLvl >= 5 ? 114 : 104, poleTop + 12 + wave);
      if (fortLvl >= 5) {
        ctx.lineTo(96, poleTop + 18 + wave * 0.6);
        ctx.lineTo(114, poleTop + 25 + wave);
      }
      ctx.lineTo(62, poleTop + (fortLvl >= 5 ? 28 : 22));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (fortLvl >= 5) {
        ctx.fillStyle = '#e9b23b';
        ctx.beginPath();
        ctx.arc(76, poleTop + 15 + wave * 0.35, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Royal Treasury gold-domed vault behind the keep
    if (game.upgrades.treasury > 0) {
      ctx.fillStyle = '#e8d7ae';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2.2;
      ctx.fillRect(102, wallTop - 46, 46, 46);
      ctx.strokeRect(102, wallTop - 46, 46, 46);
      // Gilded dome
      ctx.fillStyle = '#e9b23b';
      ctx.beginPath();
      ctx.arc(125, wallTop - 46, 23, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Coin emblem
      ctx.fillStyle = '#c98a1c';
      ctx.beginPath();
      ctx.arc(125, wallTop - 22, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Secondary gilded cupola at Treasury Rank 3+
      if (game.upgrades.treasury >= 3) {
        ctx.fillStyle = '#e9b23b';
        ctx.beginPath();
        ctx.arc(154, wallTop - 32, 13, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e8d7ae';
        ctx.fillRect(141, wallTop - 32, 26, 32);
        ctx.strokeRect(141, wallTop - 32, 26, 32);
        ctx.fillStyle = '#e9b23b';
        ctx.fillRect(148, wallTop - 22, 12, 8);
        ctx.strokeRect(148, wallTop - 22, 12, 8);
      }
    }

    // Main wall body (evolves from warm sandstone -> dressed ashlar -> fortified slate-granite)
    const wallFill = fortLvl >= 7 ? '#c9c4ba' : fortLvl >= 4 ? '#d8cfbe' : fortLvl >= 2 ? '#ddd3be' : '#e6d8be';
    ctx.fillStyle = wallFill;
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 3;
    ctx.fillRect(wallLeft, wallTop, wallW, wallH);
    ctx.strokeRect(wallLeft, wallTop, wallW, wallH);

    // Stone masonry lines
    ctx.strokeStyle = 'rgba(30, 27, 24, 0.3)';
    ctx.lineWidth = 1.4;
    for (let row = 0; row < 7; row++) {
      const y = wallTop + 26 + row * 28;
      if (y > GROUND_Y - 10) break;
      ctx.beginPath();
      ctx.moveTo(wallLeft, y);
      ctx.lineTo(CASTLE_X, y);
      ctx.stroke();
      const offset = (row % 2) * 24;
      for (let x = wallLeft + 24 + offset; x < CASTLE_X - 10; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, y - 28);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }

    // Reinforced stone foundation plinth at fortLvl >= 2
    if (fortLvl >= 2) {
      ctx.fillStyle = fortLvl >= 7 ? '#9d988e' : '#bcae97';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2.2;
      ctx.fillRect(wallLeft - 3, GROUND_Y - 18, wallW + 5, 18);
      ctx.strokeRect(wallLeft - 3, GROUND_Y - 18, wallW + 5, 18);

      // Arrow-slit embrasures on wall face
      ctx.fillStyle = '#1e1b18';
      for (const sx of [46, 88, 134]) {
        ctx.fillRect(sx - 2, wallTop + 34, 4, 22);
        ctx.fillRect(sx - 5, wallTop + 42, 10, 3);
      }
    }

    // Diagonal stone buttresses & twin cobalt wall pennants at fortLvl >= 4
    if (fortLvl >= 4) {
      ctx.fillStyle = fortLvl >= 7 ? '#b3aea4' : '#cbc0ac';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2;
      for (const bx of [26, 70]) {
        ctx.beginPath();
        ctx.moveTo(bx, GROUND_Y - 18);
        ctx.lineTo(bx + 18, GROUND_Y - 18);
        ctx.lineTo(bx + 10, wallTop + 96);
        ctx.lineTo(bx, wallTop + 96);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Hanging vertical cobalt banners
      for (const px of [52, 152]) {
        ctx.fillStyle = '#28568a';
        ctx.strokeStyle = '#1e1b18';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(px - 8, wallTop + 14);
        ctx.lineTo(px + 8, wallTop + 14);
        ctx.lineTo(px + 8, wallTop + 56);
        ctx.lineTo(px, wallTop + 48);
        ctx.lineTo(px - 8, wallTop + 56);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (fortLvl >= 7) {
          ctx.fillStyle = '#e9b23b';
          ctx.beginPath();
          ctx.arc(px, wallTop + 32, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Horizontal iron tie-bands across the keep at fortLvl >= 5
    if (fortLvl >= 5) {
      ctx.fillStyle = '#4a433a';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 1.8;
      for (const by of [wallTop + 68, wallTop + 132]) {
        ctx.fillRect(wallLeft, by, wallW, 6);
        ctx.strokeRect(wallLeft, by, wallW, 6);
      }
    }

    // Gilded imperial cornice trim at fortLvl >= 10
    if (fortLvl >= 10) {
      ctx.fillStyle = '#e9b23b';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 1.8;
      ctx.fillRect(wallLeft, wallTop + 2, wallW, 6);
      ctx.strokeRect(wallLeft, wallTop + 2, wallW, 6);
    }

    // Iron reinforcement bands & rivets at high fortification
    if (fortLvl >= 3) {
      ctx.fillStyle = '#4a433a';
      ctx.fillRect(CASTLE_X - 14, wallTop + 20, 14, wallH - 20);
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2;
      ctx.strokeRect(CASTLE_X - 14, wallTop + 20, 14, wallH - 20);
      // Rivet bolts
      ctx.fillStyle = '#9aa3ad';
      for (let ry = wallTop + 34; ry < GROUND_Y - 12; ry += 26) {
        ctx.beginPath();
        ctx.arc(CASTLE_X - 7, ry, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Corbel / machicolation ledges beneath merlons
      ctx.fillStyle = fortLvl >= 7 ? '#8e8980' : '#b7aa94';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 1.8;
      for (let x = wallLeft + 2; x < CASTLE_X - 12; x += 34) {
        ctx.fillRect(x, wallTop, 16, 8);
        ctx.strokeRect(x, wallTop, 16, 8);
      }
    }

    // Front corner mini-turret cap at fortLvl >= 4
    if (fortLvl >= 4) {
      ctx.fillStyle = fortLvl >= 7 ? '#b7b2a8' : '#d2c7b3';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2.2;
      ctx.fillRect(CASTLE_X - 24, wallTop - 28, 24, 28);
      ctx.strokeRect(CASTLE_X - 24, wallTop - 28, 24, 28);
      ctx.fillStyle = fortLvl >= 7 ? '#4a433a' : '#28568a';
      ctx.beginPath();
      ctx.moveTo(CASTLE_X - 27, wallTop - 28);
      ctx.lineTo(CASTLE_X - 12, wallTop - 48);
      ctx.lineTo(CASTLE_X + 3, wallTop - 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Crenellations (merlons) along top of wall (iron-capped at fortLvl >= 7)
    ctx.fillStyle = fortLvl >= 7 ? '#c9c4ba' : '#ddd3be';
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 2.6;
    for (let x = wallLeft; x < CASTLE_X - 10; x += 34) {
      ctx.fillRect(x, wallTop - 16, 20, 16);
      ctx.strokeRect(x, wallTop - 16, 20, 16);
      if (fortLvl >= 7) {
        ctx.fillStyle = '#4a433a';
        ctx.fillRect(x, wallTop - 18, 20, 4);
        ctx.strokeRect(x, wallTop - 18, 20, 4);
        ctx.fillStyle = '#c9c4ba';
      }
    }

    // Arched Gatehouse (gains stone arch frame, keystone, iron portcullis & royal crest)
    const gateW = 54;
    const gateH = 74;
    const gateX = CASTLE_X - gateW - 14;
    if (fortLvl >= 3) {
      ctx.fillStyle = fortLvl >= 7 ? '#8e8980' : '#bcae97';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(gateX - 6, GROUND_Y);
      ctx.lineTo(gateX - 6, GROUND_Y - gateH + 22);
      ctx.arc(gateX + gateW * 0.5, GROUND_Y - gateH + 22, gateW * 0.5 + 6, Math.PI, 0);
      ctx.lineTo(gateX + gateW + 6, GROUND_Y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = fortLvl >= 7 ? '#4a3524' : '#6f4e32';
    ctx.beginPath();
    ctx.moveTo(gateX, GROUND_Y);
    ctx.lineTo(gateX, GROUND_Y - gateH + 24);
    ctx.arc(gateX + gateW * 0.5, GROUND_Y - gateH + 24, gateW * 0.5, Math.PI, 0);
    ctx.lineTo(gateX + gateW, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gate iron bars (heavier spiked portcullis at fortLvl >= 7)
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = fortLvl >= 7 ? 2.4 : 1.6;
    for (let gx = gateX + 12; gx < gateX + gateW; gx += 12) {
      ctx.beginPath();
      ctx.moveTo(gx, GROUND_Y);
      ctx.lineTo(gx, GROUND_Y - gateH + 14);
      ctx.stroke();
    }
    if (fortLvl >= 3) {
      for (const gy of [GROUND_Y - 22, GROUND_Y - 44]) {
        ctx.beginPath();
        ctx.moveTo(gateX + 2, gy);
        ctx.lineTo(gateX + gateW - 2, gy);
        ctx.stroke();
      }
    }
    if (fortLvl >= 7) {
      // Golden royal crest shield above gatehouse arch
      const cx = gateX + gateW * 0.5;
      const cy = GROUND_Y - gateH - 18;
      ctx.fillStyle = '#28568a';
      ctx.strokeStyle = '#e9b23b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 10);
      ctx.lineTo(cx + 10, cy - 10);
      ctx.lineTo(cx + 10, cy + 2);
      ctx.lineTo(cx, cy + 12);
      ctx.lineTo(cx - 10, cy + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Royal Heraldic shield badge beside gate once Champion hiring unlocks (barracks >= 6)
    if (game.upgrades.barracks >= 6) {
      ctx.fillStyle = '#e9b23b';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(gateX - 24, GROUND_Y - 56);
      ctx.lineTo(gateX - 10, GROUND_Y - 56);
      ctx.lineTo(gateX - 10, GROUND_Y - 42);
      ctx.lineTo(gateX - 17, GROUND_Y - 34);
      ctx.lineTo(gateX - 24, GROUND_Y - 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Damage cracks on wall when HP < 75%
    if (hpRatio < 0.75) {
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2.2;
      this._drawCrack(ctx, CASTLE_X - 4, GROUND_Y - 85, -36, -24);
    }
    if (hpRatio < 0.45) {
      this._drawCrack(ctx, CASTLE_X - 4, GROUND_Y - 145, -48, 22);
      this._drawCrack(ctx, CASTLE_X - 4, GROUND_Y - 40, -32, -16);
    }

    // Iron Gate Spikes protruding from front wall face
    if (game.upgrades.gateSpikes > 0) {
      ctx.fillStyle = '#4a433a';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 1.8;
      const spikeLvl = Math.min(5, game.upgrades.gateSpikes);
      const spikeCount = 3 + spikeLvl * 2;
      for (let i = 0; i < spikeCount; i++) {
        const sy = GROUND_Y - 14 - i * (160 / spikeCount);
        ctx.beginPath();
        ctx.moveTo(CASTLE_X, sy - 5);
        ctx.lineTo(CASTLE_X + 14 + spikeLvl * 3, sy);
        ctx.lineTo(CASTLE_X, sy + 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Spiked Moat in front of the gate
    if (game.upgrades.moat > 0) {
      const moatW = game.getMoatWidth();
      const stakeH = Math.min(18, 9 + game.upgrades.moat * 2);
      ctx.fillStyle = '#6c8ea4';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2;
      ctx.fillRect(CASTLE_X + 2, GROUND_Y, moatW, 14);
      ctx.strokeRect(CASTLE_X + 2, GROUND_Y, moatW, 14);
      // Iron stakes jutting out of moat
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2.2;
      for (let sx = CASTLE_X + 16; sx < CASTLE_X + moatW - 8; sx += 18) {
        ctx.beginPath();
        ctx.moveTo(sx, GROUND_Y + 6);
        ctx.lineTo(sx + 5, GROUND_Y - stakeH);
        ctx.stroke();
      }
    }

    // Flaming Braziers along the battlements (up to 3 visual braziers)
    if (game.upgrades.brazier > 0) {
      const positions =
        game.upgrades.brazier >= 3
          ? [CASTLE_X - 48, CASTLE_X - 84, CASTLE_X - 122]
          : game.upgrades.brazier === 2
            ? [CASTLE_X - 48, CASTLE_X - 118]
            : [CASTLE_X - 48];
      for (const bx of positions) {
        const by = wallTop - 16;
        ctx.fillStyle = '#3a342e';
        ctx.strokeStyle = '#1e1b18';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(bx - 8, by - 6);
        ctx.lineTo(bx + 8, by - 6);
        ctx.lineTo(bx + 5, by);
        ctx.lineTo(bx - 5, by);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        const fh = 11 + Math.sin(game.elapsed * 16 + bx) * 4;
        ctx.fillStyle = '#d96b1f';
        ctx.beginPath();
        ctx.moveTo(bx - 6, by - 6);
        ctx.quadraticCurveTo(bx, by - 6 - fh * 1.4, bx + 6, by - 6);
        ctx.fill();
        ctx.fillStyle = '#e9b23b';
        ctx.beginPath();
        ctx.moveTo(bx - 3, by - 6);
        ctx.quadraticCurveTo(bx, by - 6 - fh * 0.85, bx + 3, by - 6);
        ctx.fill();
      }
    }

    // Aegis Citadel Ward glowing ink shield barrier along front wall
    if (game.upgrades.aegis > 0) {
      ctx.strokeStyle = 'rgba(40, 86, 138, 0.7)';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 5]);
      ctx.beginPath();
      ctx.moveTo(CASTLE_X + 6, wallTop - 18);
      ctx.lineTo(CASTLE_X + 6, GROUND_Y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Hit flash tint
    if (game.wallHitFlash > 0) {
      ctx.fillStyle = `rgba(194, 53, 43, ${game.wallHitFlash * 0.45})`;
      ctx.fillRect(wallLeft, wallTop, wallW, wallH);
    }

    ctx.restore();
  }

  _drawCrack(ctx, x, y, dx, dy) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx * 0.45, y + dy * 0.35);
    ctx.lineTo(x + dx * 0.65, y + dy * 0.75);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();
  }

  drawBelltower(ctx, game) {
    if (!game.upgrades.belltower) return;
    // Dedicated tall stone belfry spire rising prominently above the keep
    const bx = 132;
    const baseY = CASTLE_TOP_Y;
    const belfryFloor = CASTLE_TOP_Y - 102;
    const belfryTop = CASTLE_TOP_Y - 144;

    ctx.save();
    // Stone tower shaft
    ctx.fillStyle = '#d4c9b4';
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 2.4;
    ctx.fillRect(bx - 18, belfryFloor, 36, baseY - belfryFloor);
    ctx.strokeRect(bx - 18, belfryFloor, 36, baseY - belfryFloor);

    // Tall timber belfry pillars
    ctx.fillStyle = '#5c3c1e';
    ctx.fillRect(bx - 18, belfryTop, 5, belfryFloor - belfryTop);
    ctx.strokeRect(bx - 18, belfryTop, 5, belfryFloor - belfryTop);
    ctx.fillRect(bx + 13, belfryTop, 5, belfryFloor - belfryTop);
    ctx.strokeRect(bx + 13, belfryTop, 5, belfryFloor - belfryTop);

    // Pointed dark-slate Gothic spire roof
    ctx.fillStyle = '#3e444c';
    ctx.beginPath();
    ctx.moveTo(bx - 25, belfryTop + 2);
    ctx.lineTo(bx, belfryTop - 32);
    ctx.lineTo(bx + 25, belfryTop + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Iron crossbeam & large swinging bronze Great Bell
    ctx.save();
    ctx.translate(bx, belfryTop + 6);
    const swingAngle = game.bellSwing > 0 ? Math.sin(game.bellSwing * Math.PI * 3) * 0.5 * game.bellSwing : 0;
    ctx.rotate(swingAngle);
    ctx.fillStyle = '#d99b26';
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.quadraticCurveTo(-11, 16, -14, 24);
    ctx.lineTo(14, 24);
    ctx.quadraticCurveTo(11, 16, 7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Clapper
    ctx.fillStyle = '#221d18';
    ctx.beginPath();
    ctx.arc(0, 27, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Expanding dark-cobalt Dread Toll sonic rings across the sky
    for (const bw of game.bellWaves || []) {
      const alpha = Math.max(0, bw.life / bw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.65;
      ctx.strokeStyle = '#274f7d';
      ctx.lineWidth = 4.5 * alpha + 1.2;
      ctx.setLineDash([14, 6]);
      ctx.beginPath();
      ctx.arc(bw.x, bw.y, bw.radius, -Math.PI * 0.16, Math.PI * 0.36);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  drawSunfire(ctx, game) {
    if (!game.upgrades.sunfire) return;
    const ox = 114;
    const oy = CASTLE_TOP_Y - 12;

    ctx.save();
    // Stone obelisk pedestal
    ctx.fillStyle = '#4a433a';
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ox - 12, oy + 12);
    ctx.lineTo(ox - 6, oy - 34);
    ctx.lineTo(ox + 6, oy - 34);
    ctx.lineTo(ox + 12, oy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing golden sun crystal floating above obelisk
    const hover = Math.sin(game.elapsed * 6) * 3;
    const cy = oy - 48 + hover;
    ctx.fillStyle = '#e9b23b';
    ctx.beginPath();
    ctx.moveTo(ox, cy - 12);
    ctx.lineTo(ox + 9, cy);
    ctx.lineTo(ox, cy + 12);
    ctx.lineTo(ox - 9, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Active searing sunfire beams
    for (const beam of game.sunfireBeams || []) {
      const alpha = Math.min(1, beam.life / 0.25);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#d96b1f';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(ox, cy);
      ctx.lineTo(beam.x, beam.y);
      ctx.stroke();

      ctx.strokeStyle = '#fff3b0';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(ox, cy);
      ctx.lineTo(beam.x, beam.y);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  drawBallista(ctx, game) {
    if (!game.upgrades.ballista) return;
    const bx = CASTLE_X - 38;
    const by = CASTLE_TOP_Y - 6;

    ctx.save();
    ctx.translate(bx, by);
    // Wooden tripod mount
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-10, 6);
    ctx.lineTo(0, -6);
    ctx.lineTo(10, 6);
    ctx.stroke();

    // Rotating cross-arm & stock
    ctx.rotate(game.ballistaAngle || 0);
    ctx.fillStyle = '#6f4e32';
    ctx.fillRect(-14, -4, 34, 8);
    ctx.strokeRect(-14, -4, 34, 8);

    // Steel bow prod
    ctx.strokeStyle = '#3a342e';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(14, -18);
    ctx.quadraticCurveTo(22, 0, 14, 18);
    ctx.stroke();

    // Loaded bolt
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(26, 0);
    ctx.stroke();
    ctx.restore();
  }

  drawMortar(ctx, game) {
    if (!game.upgrades.mortar) return;
    const mx = CASTLE_X - 88;
    const my = CASTLE_TOP_Y;

    ctx.save();
    ctx.translate(mx, my);
    // Heavy iron mortar base
    ctx.fillStyle = '#4a433a';
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 2.4;
    ctx.fillRect(-14, -6, 28, 6);
    ctx.strokeRect(-14, -6, 28, 6);

    // Angled iron mortar barrel
    ctx.rotate(-0.68);
    ctx.fillStyle = '#3a342e';
    ctx.fillRect(-6, -10, 26, 13);
    ctx.strokeRect(-6, -10, 26, 13);
    // Amber Greek Fire glow at muzzle
    ctx.fillStyle = '#d96b1f';
    ctx.beginPath();
    ctx.arc(20, -3.5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawPlayerArcher(ctx, game) {
    const px = CASTLE_X - 16;
    const py = CASTLE_TOP_Y;
    const aimAngle = game.bowAimAngle;

    ctx.save();
    ctx.translate(px, py);

    // Cobalt royal cloak
    ctx.fillStyle = '#28568a';
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, -36);
    ctx.lineTo(-22, -8);
    ctx.lineTo(-6, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Stick legs
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(-8, 0);
    ctx.moveTo(0, -18);
    ctx.lineTo(8, 0);
    // Torso
    ctx.moveTo(0, -18);
    ctx.lineTo(0, -39);
    ctx.stroke();

    // Head + crown/plume
    ctx.fillStyle = '#fbf7ee';
    ctx.beginPath();
    ctx.arc(0, -47, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Gold headband / crown
    ctx.strokeStyle = '#c98a1c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-7, -51);
    ctx.lineTo(7, -51);
    ctx.stroke();

    // Aimed arms & bow
    ctx.save();
    ctx.translate(0, -36);
    ctx.rotate(aimAngle);

    const drawPull = game.isDrawingBow ? 6 + game.bowPower * 10 : 4;
    // Bow arm
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(18, 0);
    // Pull arm
    ctx.moveTo(0, 0);
    ctx.lineTo(12 - drawPull, 4);
    ctx.stroke();

    // Curved bow
    ctx.strokeStyle = '#6f4e32';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(12, 0, 14, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();

    // Bowstring
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(14, -13);
    ctx.lineTo(13 - drawPull, 0);
    ctx.lineTo(14, 13);
    ctx.stroke();

    // Nocked arrow when drawing
    if (game.isDrawingBow) {
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(13 - drawPull, 0);
      ctx.lineTo(32 - drawPull * 0.5, 0);
      ctx.stroke();
    }

    ctx.restore();
    ctx.restore();
  }

  drawTowerArchers(ctx, game) {
    const count = Math.min(12, (game.towerArchers || []).length);
    if (count <= 0) return;

    const hasTower = game.upgrades.wallFortify >= 1;
    const slots = [
      { x: CASTLE_X - 62, y: CASTLE_TOP_Y },
      { x: CASTLE_X - 96, y: CASTLE_TOP_Y },
      { x: 40, y: hasTower ? CASTLE_TOP_Y - 95 : CASTLE_TOP_Y },
      { x: 76, y: hasTower ? CASTLE_TOP_Y - 95 : CASTLE_TOP_Y },
      { x: CASTLE_X - 128, y: CASTLE_TOP_Y },
      { x: 58, y: hasTower ? CASTLE_TOP_Y - 95 : CASTLE_TOP_Y },
      { x: CASTLE_X - 154, y: CASTLE_TOP_Y },
      { x: CASTLE_X - 42, y: CASTLE_TOP_Y },
      // Mid-wall timber hoarding gallery slots (9-12)
      { x: CASTLE_X - 32, y: CASTLE_TOP_Y + 80 },
      { x: CASTLE_X - 66, y: CASTLE_TOP_Y + 80 },
      { x: CASTLE_X - 100, y: CASTLE_TOP_Y + 80 },
      { x: CASTLE_X - 134, y: CASTLE_TOP_Y + 80 },
    ];

    // Draw medieval timber archer gallery ledge when 9+ archers are stationed
    if (count >= 9) {
      ctx.save();
      ctx.fillStyle = '#8b633c';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2;
      ctx.fillRect(32, CASTLE_TOP_Y + 78, CASTLE_X - 42, 10);
      ctx.strokeRect(32, CASTLE_TOP_Y + 78, CASTLE_X - 42, 10);
      // Timber struts
      for (const sx of [54, 104, 152]) {
        ctx.beginPath();
        ctx.moveTo(sx, CASTLE_TOP_Y + 88);
        ctx.lineTo(sx - 8, CASTLE_TOP_Y + 100);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (let i = 0; i < count; i++) {
      const archerState = game.towerArchers?.[i];
      if (archerState && !archerState.alive) continue;
      const slot = slots[i];
      if (!slot) continue;

      ctx.save();
      ctx.translate(slot.x, slot.y);
      ctx.strokeStyle = archerState && archerState.hitFlash > 0 ? '#c2352b' : '#1e1b18';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      // Legs & torso
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(-6, 0);
      ctx.moveTo(0, -14);
      ctx.lineTo(6, 0);
      ctx.moveTo(0, -14);
      ctx.lineTo(0, -32);
      ctx.stroke();
      // Head
      ctx.fillStyle = archerState && archerState.hitFlash > 0 ? '#f6d2cc' : '#fbf7ee';
      ctx.beginPath();
      ctx.arc(0, -39, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Blue cap
      ctx.fillStyle = '#28568a';
      ctx.beginPath();
      ctx.arc(0, -41, 6.5, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      // Small bow
      ctx.strokeStyle = '#6f4e32';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(10, -28, 9, -Math.PI * 0.4, Math.PI * 0.4);
      ctx.stroke();
      // Blue HP bar when injured (matches enemy bar behavior)
      if (archerState && archerState.maxHp > 0 && archerState.hp < archerState.maxHp) {
        this._drawMiniBar(ctx, 0, -52, 22, archerState.hp / archerState.maxHp, '#28568a');
      }
      ctx.restore();
    }
  }

  drawPikemen(ctx, game) {
    for (const p of game.pikemen) {
      if (!p.alive) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      const s = p.isChampion ? 1.78 : 1.0;

      // Ground contact shadow + golden champion aura ring
      ctx.fillStyle = 'rgba(34, 29, 24, 0.2)';
      ctx.beginPath();
      ctx.ellipse(0, 1, 13 * s, 3.6 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      if (p.isChampion) {
        ctx.strokeStyle = 'rgba(233, 178, 59, 0.75)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 1, 19 * s, 5.2 * s, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const stride = Math.sin(p.animPhase) * 7 * s;
      const swing = p.swingAnim > 0 ? Math.sin(p.swingAnim * Math.PI) : 0;

      // Flowing cobalt & gold cape for Giant Royal Champion
      if (p.isChampion) {
        ctx.fillStyle = '#28568a';
        ctx.strokeStyle = '#1e1b18';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-2, -36 * s);
        ctx.lineTo(-22 * s, -6 * s);
        ctx.lineTo(-6 * s, -8 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.strokeStyle = p.hitFlash > 0 ? '#c2352b' : '#1e1b18';
      ctx.lineWidth = p.isChampion ? 4.2 : 2.8;
      ctx.lineCap = 'round';

      // Legs & torso
      ctx.beginPath();
      ctx.moveTo(0, -17 * s);
      ctx.lineTo(-stride, 0);
      ctx.moveTo(0, -17 * s);
      ctx.lineTo(stride, 0);
      ctx.moveTo(0, -17 * s);
      ctx.lineTo(2 * s, -37 * s);
      ctx.stroke();

      // Heavy iron breastplate on Champion
      if (p.isChampion) {
        ctx.fillStyle = '#4a5460';
        ctx.strokeStyle = '#1e1b18';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-6 * s, -36 * s, 14 * s, 18 * s, 3);
        ctx.fill();
        ctx.stroke();
      }

      // Head + Cobalt Helmet (with golden crest on Champion!)
      ctx.fillStyle = '#fbf7ee';
      ctx.strokeStyle = p.hitFlash > 0 ? '#c2352b' : '#1e1b18';
      ctx.lineWidth = p.isChampion ? 3 : 2.6;
      ctx.beginPath();
      ctx.arc(2 * s, -44 * s, 7.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.isChampion ? '#e9b23b' : '#28568a';
      ctx.beginPath();
      ctx.arc(2 * s, -46 * s, 8 * s, Math.PI, 0);
      ctx.fill();
      ctx.stroke();

      if (p.isChampion) {
        // Golden royal helm plume
        ctx.strokeStyle = '#c98a1c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(2 * s, -54 * s);
        ctx.quadraticCurveTo(-8 * s, -62 * s, -14 * s, -52 * s);
        ctx.stroke();

        // Massive sweeping halberd / greatsword
        ctx.save();
        ctx.translate(10 * s, -30 * s);
        ctx.rotate(-0.85 + swing * 1.55);
        ctx.strokeStyle = '#5c3c1e';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(36 * s, -12 * s);
        ctx.stroke();
        // Broad steel halberd axe blade
        ctx.fillStyle = '#a8b2bc';
        ctx.strokeStyle = '#1e1b18';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(26 * s, -10 * s);
        ctx.lineTo(42 * s, -16 * s);
        ctx.lineTo(38 * s, 2 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Heavy gilded kite shield
        ctx.fillStyle = '#28568a';
        ctx.strokeStyle = '#e9b23b';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(7 * s, -34 * s, 11 * s, 24 * s, 4);
        ctx.fill();
        ctx.stroke();
      } else {
        const thrust = swing * 14;
        // Pike spear
        ctx.strokeStyle = '#5c3c1e';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-10 + thrust, -28);
        ctx.lineTo(34 + thrust, -34);
        ctx.stroke();
        // Spear tip
        ctx.fillStyle = '#8b959e';
        ctx.beginPath();
        ctx.moveTo(34 + thrust, -34);
        ctx.lineTo(44 + thrust, -35);
        ctx.lineTo(34 + thrust, -30);
        ctx.closePath();
        ctx.fill();

        // Cobalt phalanx shield once Barracks reaches Rank 4+
        if (game.upgrades.barracks >= 4) {
          ctx.fillStyle = '#28568a';
          ctx.strokeStyle = '#1e1b18';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(6, -34, 9, 20, 3);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Blue HP bar when injured (matches enemy bar behavior)
      if (p.hp < p.maxHp) {
        this._drawMiniBar(ctx, 0, -58 * s, p.isChampion ? 56 : 28, p.hp / p.maxHp, '#28568a');
      }
      ctx.restore();
    }
  }

  drawTarPools(ctx, game) {
    for (const pool of game.tarPools) {
      const alpha = Math.min(1, pool.duration / 1.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      // Dark bubbling pitch
      ctx.fillStyle = '#1b1715';
      ctx.beginPath();
      ctx.ellipse(pool.x + pool.width * 0.5, GROUND_Y + 2, pool.width * 0.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Flickering ink flames
      const flames = 9;
      for (let i = 0; i < flames; i++) {
        const fx = pool.x + (i + 0.5) * (pool.width / flames);
        const fh = 12 + Math.sin(game.elapsed * 14 + i * 2.1) * 7;
        ctx.fillStyle = i % 2 === 0 ? '#d96b1f' : '#e9b23b';
        ctx.beginPath();
        ctx.moveTo(fx - 7, GROUND_Y);
        ctx.quadraticCurveTo(fx, GROUND_Y - fh * 1.4, fx + 7, GROUND_Y);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawEnemies(ctx, game) {
    for (const e of game.enemies) {
      ctx.save();
      if (e.state === 'dead') {
        ctx.globalAlpha = Math.max(0, e.deadTimer / 1.6);
      }

      // Ground contact shadow for grounded & low-flying enemies
      if (e.state !== 'dead' && e.state !== 'climb') {
        const distFromGround = Math.max(0, GROUND_Y - e.y);
        const shadowScale = Math.max(0.25, 1 - distFromGround / 420);
        const rx = (e.spec.width ? e.spec.width * 0.45 : 13 * e.spec.scale) * shadowScale;
        ctx.fillStyle = `rgba(34, 29, 24, ${(0.17 * shadowScale).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(e.x, GROUND_Y + 1.5, rx, 3.8 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (e.type === 'ram') {
        this._drawRam(ctx, e);
      } else if (e.type === 'catapult') {
        this._drawSiegeCatapult(ctx, e);
      } else {
        this._drawStickEnemy(ctx, e, game);
      }

      // Grab highlight ring when hovered in grab mode
      if (game.hoveredEnemy === e && e.canBeGrabbed) {
        ctx.strokeStyle = '#28568a';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(e.x, e.y - e.spec.height * 0.5, 32, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();
    }
  }

  _drawStickEnemy(ctx, e, game) {
    const s = e.spec.scale;
    ctx.save();
    ctx.translate(e.x, e.y);

    if (e.state === 'dead' || e.state === 'flung' || e.state === 'grabbed') {
      ctx.translate(0, -26 * s);
      ctx.rotate(e.rotation);
      ctx.translate(0, 26 * s);
    }

    const isMoving = e.state === 'march' || e.state === 'climb';
    const stride = isMoving ? Math.sin(e.animPhase) * 9 * s : 4 * s;
    const flail = e.state === 'grabbed' || e.state === 'flung' ? Math.sin(game.elapsed * 24 + e.id) * 12 : 0;
    const swing = e.swingAnim > 0 ? Math.sin(e.swingAnim * Math.PI) : 0;

    // Warlord cape
    if (e.type === 'warlord') {
      ctx.fillStyle = '#9e1919';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(4 * s, -36 * s);
      ctx.lineTo(24 * s, -6 * s);
      ctx.lineTo(8 * s, -8 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Ink body stroke
    ctx.strokeStyle = e.hitFlash > 0 ? '#c2352b' : e.spec.color;
    ctx.lineWidth = (e.type === 'warlord' ? 4.4 : 2.9);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Legs
    ctx.beginPath();
    ctx.moveTo(0, -19 * s);
    ctx.lineTo(-stride - flail * 0.4, 0);
    ctx.moveTo(0, -19 * s);
    ctx.lineTo(stride + flail * 0.4, 0);
    // Torso (slight forward lean)
    ctx.moveTo(0, -19 * s);
    ctx.lineTo(-3 * s, -39 * s);
    ctx.stroke();

    // Head
    const hx = -3 * s;
    const hy = -46 * s;
    const hr = e.spec.headRadius;
    ctx.fillStyle = e.hitFlash > 0 ? '#f7c6c2' : '#fbf7ee';
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Enemy headband / horns / visor accent
    if (e.type === 'warlord') {
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx - hr * 0.7, hy - hr * 0.6);
      ctx.lineTo(hx - hr * 1.4, hy - hr * 1.4);
      ctx.moveTo(hx + hr * 0.7, hy - hr * 0.6);
      ctx.lineTo(hx + hr * 1.4, hy - hr * 1.4);
      ctx.stroke();
    } else {
      ctx.strokeStyle = e.spec.accent;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(hx - hr * 0.85, hy - hr * 0.25);
      ctx.lineTo(hx + hr * 0.85, hy - hr * 0.25);
      ctx.stroke();
    }

    // Arms & Class Gear
    ctx.strokeStyle = e.hitFlash > 0 ? '#c2352b' : '#1e1b18';
    ctx.lineWidth = e.type === 'warlord' ? 3.8 : 2.6;

    if (e.type === 'footman' || e.type === 'warlord') {
      const swordAngle = -0.6 - swing * 1.4;
      ctx.beginPath();
      ctx.moveTo(-2 * s, -35 * s);
      ctx.lineTo(-14 * s, -28 * s + flail * 0.5);
      ctx.stroke();
      // Sword
      ctx.save();
      ctx.translate(-14 * s, -28 * s);
      ctx.rotate(swordAngle);
      ctx.strokeStyle = e.type === 'warlord' ? '#3a342e' : '#555';
      ctx.lineWidth = e.type === 'warlord' ? 4.5 : 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-22 * s, -12 * s);
      ctx.stroke();
      ctx.restore();
    } else if (e.type === 'shieldbearer') {
      // Weapon arm
      ctx.beginPath();
      ctx.moveTo(-2 * s, -34 * s);
      ctx.lineTo(-12 * s, -24 * s);
      ctx.stroke();
      // Heavy kite shield in front if intact
      if (e.shieldHp > 0) {
        ctx.fillStyle = '#8b633c';
        ctx.strokeStyle = '#1e1b18';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-22 * s, -42 * s, 11 * s, 34 * s, 3);
        ctx.fill();
        ctx.stroke();
        // Shield boss
        ctx.fillStyle = '#c98a1c';
        ctx.beginPath();
        ctx.arc(-17 * s, -25 * s, 3 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.type === 'archer') {
      ctx.beginPath();
      ctx.moveTo(-2 * s, -35 * s);
      ctx.lineTo(-15 * s, -34 * s);
      ctx.stroke();
      // Bow facing left
      ctx.strokeStyle = '#6f4e32';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(-13 * s, -34 * s, 11 * s, Math.PI * 0.6, Math.PI * 1.4);
      ctx.stroke();
    } else if (e.type === 'sapper') {
      // Arms raised holding powder keg!
      ctx.beginPath();
      ctx.moveTo(-2 * s, -35 * s);
      ctx.lineTo(-10 * s, -48 * s);
      ctx.moveTo(-2 * s, -35 * s);
      ctx.lineTo(6 * s, -48 * s);
      ctx.stroke();

      // Keg
      ctx.fillStyle = '#4a3525';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-14 * s, -66 * s, 22 * s, 18 * s, 4);
      ctx.fill();
      ctx.stroke();

      // Sparkling fuse!
      ctx.strokeStyle = '#d96b1f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-3 * s, -66 * s);
      ctx.quadraticCurveTo(2 * s, -75 * s, 8 * s, -72 * s);
      ctx.stroke();
      ctx.fillStyle = this.reducedMotion ? '#ffaa22' : Math.sin(game.elapsed * 30) > 0 ? '#ffdd55' : '#ff4422';
      ctx.beginPath();
      ctx.arc(8 * s, -72 * s, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'lancer') {
      // Sprinting armored charger with breastplate & couched lance
      ctx.fillStyle = '#5f6b7a';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2;
      ctx.fillRect(-7 * s, -38 * s, 10 * s, 16 * s);
      ctx.strokeRect(-7 * s, -38 * s, 10 * s, 16 * s);

      // Plumed helm crest
      ctx.strokeStyle = '#28568a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(hx + 2, hy - hr);
      ctx.quadraticCurveTo(hx + 14 * s, hy - hr - 8, hx + 18 * s, hy - hr + 2);
      ctx.stroke();

      // Couched lance pointing forward
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(10 * s, -30 * s);
      ctx.lineTo(-42 * s - swing * 12, -32 * s);
      ctx.stroke();
      // Fluttering crimson lance pennant
      ctx.fillStyle = '#c2352b';
      ctx.beginPath();
      ctx.moveTo(-28 * s, -32 * s);
      ctx.lineTo(-18 * s, -26 * s);
      ctx.lineTo(-22 * s, -32 * s);
      ctx.closePath();
      ctx.fill();
    } else if (e.type === 'juggernaut') {
      // Heavy iron plate chestplate & shoulder pauldrons
      ctx.fillStyle = '#4a5058';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-10 * s, -41 * s, 18 * s, 22 * s, 4);
      ctx.fill();
      ctx.stroke();

      // Iron visor slit across head
      ctx.fillStyle = '#3e444c';
      ctx.beginPath();
      ctx.arc(hx, hy, hr + 1, Math.PI * 0.85, Math.PI * 2.15);
      ctx.fill();
      ctx.stroke();

      // Giant spiked warhammer
      ctx.save();
      ctx.translate(-12 * s, -30 * s);
      ctx.rotate(-0.5 - swing * 1.4);
      ctx.strokeStyle = '#5c3c1e';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-24 * s, -14 * s);
      ctx.stroke();
      ctx.fillStyle = '#3e444c';
      ctx.fillRect(-30 * s, -22 * s, 13 * s, 10 * s);
      ctx.strokeRect(-30 * s, -22 * s, 13 * s, 10 * s);
      ctx.restore();
    } else if (e.type === 'glider') {
      if (e.state === 'glide') {
        // Arms gripping hang-glider control bar overhead
        ctx.beginPath();
        ctx.moveTo(-2 * s, -35 * s);
        ctx.lineTo(-10 * s, -54 * s);
        ctx.moveTo(-2 * s, -35 * s);
        ctx.lineTo(8 * s, -54 * s);
        ctx.stroke();

        // Sketchbook parchment hang-glider wing
        ctx.fillStyle = '#f2dfc0';
        ctx.strokeStyle = '#1e1b18';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-36 * s, -52 * s);
        ctx.lineTo(6 * s, -68 * s);
        ctx.lineTo(34 * s, -50 * s);
        ctx.lineTo(-4 * s, -56 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Crimson wing stripe
        ctx.strokeStyle = '#b83b24';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-18 * s, -55 * s);
        ctx.lineTo(16 * s, -57 * s);
        ctx.stroke();
      } else {
        // Dagger once landed
        ctx.beginPath();
        ctx.moveTo(-2 * s, -34 * s);
        ctx.lineTo(-16 * s, -30 * s - swing * 10);
        ctx.stroke();
      }
    } else if (e.type === 'drummer') {
      // Arms holding drumsticks beating war drum
      const beat = Math.sin(game.elapsed * 14 + e.id) * 6;
      ctx.beginPath();
      ctx.moveTo(-2 * s, -35 * s);
      ctx.lineTo(-14 * s, -28 * s + beat);
      ctx.moveTo(-2 * s, -35 * s);
      ctx.lineTo(8 * s, -28 * s - beat);
      ctx.stroke();

      // Hanging war drum
      ctx.fillStyle = '#7a2570';
      ctx.strokeStyle = '#1e1b18';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-14 * s, -32 * s, 20 * s, 14 * s, 4);
      ctx.fill();
      ctx.stroke();

      // Pulsing aura ring when drumming
      if (e.swingAnim > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(122, 37, 112, 0.55)';
        ctx.lineWidth = 2.4;
        const r = (1 - e.swingAnim) * (e.spec.auraRadius || 190);
        ctx.beginPath();
        ctx.arc(0, -24 * s, Math.max(12, r), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    } else if (e.type === 'climber') {
      ctx.beginPath();
      ctx.moveTo(-2 * s, -35 * s);
      ctx.lineTo(-14 * s, -42 * s);
      ctx.stroke();
      // Grappling hook rope when climbing
      if (e.state === 'climb') {
        ctx.strokeStyle = '#6f4e32';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-12 * s, -42 * s);
        ctx.lineTo(CASTLE_X - e.x, CASTLE_TOP_Y - e.y);
        ctx.stroke();
      }
    }

    // Burning indicator
    if (e.burnTimer > 0 && e.state !== 'dead') {
      ctx.fillStyle = '#d96b1f';
      ctx.beginPath();
      ctx.arc(0, -14 * s, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rally aura from Warlord
    if (e.ralliedTimer > 0 && e.state !== 'dead') {
      ctx.strokeStyle = 'rgba(194, 53, 43, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 16 * s, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // HP bar if damaged (always show for Boss)
    if (e.state !== 'dead' && (e.hp < e.maxHp || e.spec.isBoss)) {
      const barW = e.spec.isBoss ? 68 : 30;
      this._drawMiniBar(ctx, 0, -e.spec.height - 14, barW, e.hp / e.maxHp, '#c2352b');
    }

    ctx.restore();
  }

  _drawRam(ctx, e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const hitOffset = e.swingAnim > 0 ? -Math.sin(e.swingAnim * Math.PI) * 14 : 0;

    // Two stick pushers under canopy
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 2.6;
    for (const ox of [-16, 18]) {
      const stride = Math.sin(e.animPhase + ox) * 5;
      ctx.beginPath();
      ctx.moveTo(ox, -16);
      ctx.lineTo(ox - stride, 0);
      ctx.moveTo(ox, -16);
      ctx.lineTo(ox + stride, 0);
      ctx.moveTo(ox, -16);
      ctx.lineTo(ox - 4, -34);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ox - 4, -40, 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Timber battering log
    ctx.fillStyle = '#734b28';
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 2.6;
    ctx.fillRect(-56 + hitOffset, -34, 96, 14);
    ctx.strokeRect(-56 + hitOffset, -34, 96, 14);
    // Iron ram head
    ctx.fillStyle = '#4a433a';
    ctx.fillRect(-62 + hitOffset, -36, 12, 18);
    ctx.strokeRect(-62 + hitOffset, -36, 12, 18);

    // Sloped wooden roof canopy
    ctx.fillStyle = e.hitFlash > 0 ? '#c2352b' : '#966d42';
    ctx.beginPath();
    ctx.moveTo(-48, -46);
    ctx.lineTo(0, -72);
    ctx.lineTo(48, -46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wheels
    ctx.fillStyle = '#5c3c1e';
    for (const wx of [-32, 30]) {
      ctx.beginPath();
      ctx.arc(wx, -10, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (e.state !== 'dead') {
      this._drawMiniBar(ctx, 0, -86, 76, e.hp / e.maxHp, '#c2352b');
    }
    ctx.restore();
  }

  _drawSiegeCatapult(ctx, e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const armAngle = e.swingAnim > 0 ? -1.4 + Math.sin(e.swingAnim * Math.PI) * 1.5 : -1.1;

    // Frame
    ctx.fillStyle = e.hitFlash > 0 ? '#c2352b' : '#855c34';
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 2.6;
    ctx.fillRect(-42, -24, 84, 12);
    ctx.strokeRect(-42, -24, 84, 12);

    // Upright struts
    ctx.beginPath();
    ctx.moveTo(-18, -24);
    ctx.lineTo(-10, -56);
    ctx.lineTo(6, -24);
    ctx.stroke();

    // Throwing arm
    ctx.save();
    ctx.translate(-8, -32);
    ctx.rotate(armAngle);
    ctx.strokeStyle = '#5c3c1e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(42, 0);
    ctx.stroke();
    ctx.fillStyle = '#4a433a';
    ctx.beginPath();
    ctx.arc(42, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Wheels
    ctx.fillStyle = '#5c3c1e';
    for (const wx of [-28, 28]) {
      ctx.beginPath();
      ctx.arc(wx, -10, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (e.state !== 'dead') {
      this._drawMiniBar(ctx, 0, -74, 68, e.hp / e.maxHp, '#c2352b');
    }
    ctx.restore();
  }

  _drawMiniBar(ctx, cx, y, w, ratio, fill) {
    const clamped = Math.max(0, Math.min(1, ratio));
    ctx.fillStyle = '#fbf7ee';
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 1.5;
    ctx.fillRect(cx - w * 0.5, y, w, 6);
    ctx.fillStyle = fill;
    ctx.fillRect(cx - w * 0.5, y, w * clamped, 6);
    ctx.strokeRect(cx - w * 0.5, y, w, 6);
  }

  drawProjectiles(ctx, game) {
    for (const p of game.projectiles) {
      ctx.save();

      // Motion trail
      if (p.trail.length > 1 && !p.stuck) {
        ctx.strokeStyle = p.kind === 'fireArrow' ? 'rgba(217, 107, 31, 0.45)' : 'rgba(30, 27, 24, 0.2)';
        ctx.lineWidth = p.kind === 'boulder' || p.kind === 'enemyBoulder' ? 4 : 1.8;
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let i = 1; i < p.trail.length; i++) {
          ctx.lineTo(p.trail[i].x, p.trail[i].y);
        }
        ctx.stroke();
      }

      if (p.kind === 'boulder' || p.kind === 'enemyBoulder') {
        ctx.fillStyle = p.kind === 'boulder' ? '#4f4840' : '#3a2b25';
        ctx.strokeStyle = '#1e1b18';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'fireBomb') {
        ctx.fillStyle = '#3a2b25';
        ctx.strokeStyle = '#1e1b18';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Blazing Greek Fire halo
        ctx.fillStyle = '#d96b1f';
        ctx.beginPath();
        ctx.arc(p.x - 2, p.y - 3, p.radius * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e9b23b';
        ctx.beginPath();
        ctx.arc(p.x - 2, p.y - 3, p.radius * 0.32, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ballistaBolt') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.strokeStyle = '#1e1b18';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.lineTo(14, 0);
        ctx.stroke();
        ctx.fillStyle = '#28568a';
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.lineTo(10, -5.5);
        ctx.lineTo(10, 5.5);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.strokeStyle = p.owner === 'enemy' ? '#8e2119' : '#1e1b18';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(10, 0);
        ctx.stroke();

        // Arrowhead
        ctx.fillStyle = p.kind === 'fireArrow' ? '#d96b1f' : '#1e1b18';
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(6, -3.5);
        ctx.lineTo(6, 3.5);
        ctx.closePath();
        ctx.fill();

        // Fletching
        ctx.strokeStyle = p.owner === 'enemy' ? '#c2352b' : '#28568a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(-20, -3.5);
        ctx.moveTo(-16, 0);
        ctx.lineTo(-20, 3.5);
        ctx.stroke();

        // Fire tip glow
        if (p.kind === 'fireArrow') {
          ctx.fillStyle = '#e9b23b';
          ctx.beginPath();
          ctx.arc(10, 0, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  drawShockwaves(ctx, game) {
    for (const sw of game.shockwaves || []) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      // Outer amber shock arc erupting from the gatehouse
      ctx.strokeStyle = '#c4621a';
      ctx.lineWidth = 7 * alpha + 1.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, -Math.PI * 0.45, Math.PI * 0.22);
      ctx.stroke();

      // Inner dark-ink blast ring
      ctx.strokeStyle = '#221d18';
      ctx.lineWidth = 2.6 * alpha + 0.8;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius * 0.82, -Math.PI * 0.42, Math.PI * 0.2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawParticles(ctx, game) {
    if (game.particles.length === 0) return;
    ctx.save();
    for (const pt of game.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawAimAndTargeting(ctx, game) {
    // Bow ballistic trajectory preview (accounts for active wind!)
    if (game.isDrawingBow && game.phase === 'playing') {
      const origin = game.getBowOrigin();
      const { vx, vy } = game.getBowLaunchVelocity();
      const wind = game.condition?.wind || 0;
      const isOverdraw = game.isOverdrawSweetSpot();

      ctx.save();
      ctx.fillStyle = isOverdraw ? '#d96b1f' : '#1e1b18';
      for (let i = 1; i <= 14; i++) {
        const t = i * 0.055;
        const x = origin.x + vx * t + 0.5 * wind * t * t;
        const y = origin.y + vy * t + 0.5 * GRAVITY * t * t;
        if (y > GROUND_Y) break;
        ctx.globalAlpha = Math.max(0.12, 0.85 - i * 0.055);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1.8, (isOverdraw ? 4.4 : 3.8) - i * 0.14), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Draw power gauge near archer (flashes gold/orange in Overdraw sweet spot!)
      ctx.save();
      const gx = origin.x - 28;
      const gy = origin.y - 34;
      ctx.fillStyle = '#fbf7ee';
      ctx.strokeStyle = isOverdraw ? '#d96b1f' : '#1e1b18';
      ctx.lineWidth = isOverdraw ? 2.4 : 1.8;
      ctx.fillRect(gx, gy, 54, 7);
      ctx.fillStyle = isOverdraw ? '#e9b23b' : game.bowPower > 0.85 ? '#c2352b' : '#28568a';
      ctx.fillRect(gx, gy, 54 * game.bowPower, 7);
      ctx.strokeRect(gx, gy, 54, 7);
      ctx.restore();
    }

    // Targeting circle for Volley or Catapult
    if (game.targetingAbility && game.phase === 'playing') {
      const tx = Math.max(CASTLE_X + 35, Math.min(WORLD_W - 20, game.pointerWorld.x));
      const r = game.targetingAbility === 'volley' ? 110 : 95;
      ctx.save();
      ctx.strokeStyle = game.targetingAbility === 'volley' ? '#d96b1f' : '#1e1b18';
      ctx.fillStyle = game.targetingAbility === 'volley' ? 'rgba(217, 107, 31, 0.14)' : 'rgba(30, 27, 24, 0.12)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.ellipse(tx, GROUND_Y - 4, r, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Vertical drop indicator
      ctx.beginPath();
      ctx.moveTo(tx, GROUND_Y - 120);
      ctx.lineTo(tx, GROUND_Y - 12);
      ctx.stroke();
      ctx.restore();
    }

    // High-contrast battle reticle at cursor so aim never gets lost in the fog of battle
    if (game.phase === 'playing' && !game.paused && game.pointerWorld) {
      const cx = game.pointerWorld.x;
      const cy = game.pointerWorld.y;
      const isOverdraw = game.isOverdrawSweetSpot();
      const isGrab = game.activeTool === 'grab' && !game.targetingAbility;

      ctx.save();
      ctx.translate(cx, cy);

      if (isGrab) {
        const r = game.grabbedEnemy ? 16 : 19;
        ctx.strokeStyle = '#faf6ed';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#274f7d';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const outerR = game.isDrawingBow ? 16 : 14;
        const innerColor = isOverdraw ? '#d99b26' : '#a93226';

        // Bright parchment halo behind reticle so it pops against dark ink & fire
        ctx.strokeStyle = 'rgba(250, 246, 237, 0.92)';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, outerR, 0, Math.PI * 2);
        ctx.moveTo(-outerR - 7, 0);
        ctx.lineTo(-5, 0);
        ctx.moveTo(5, 0);
        ctx.lineTo(outerR + 7, 0);
        ctx.moveTo(0, -outerR - 7);
        ctx.lineTo(0, -5);
        ctx.moveTo(0, 5);
        ctx.lineTo(0, outerR + 7);
        ctx.stroke();

        // Crisp dark-ink / crimson crosshair
        ctx.strokeStyle = '#221d18';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-outerR - 6, 0);
        ctx.lineTo(-5, 0);
        ctx.moveTo(5, 0);
        ctx.lineTo(outerR + 6, 0);
        ctx.moveTo(0, -outerR - 6);
        ctx.lineTo(0, -5);
        ctx.moveTo(0, 5);
        ctx.lineTo(0, outerR + 6);
        ctx.stroke();

        // Outer subtle ring
        ctx.strokeStyle = 'rgba(34, 29, 24, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, outerR, 0, Math.PI * 2);
        ctx.stroke();

        // Live bow draw charge arc right around the cursor!
        if (game.isDrawingBow) {
          ctx.strokeStyle = isOverdraw ? '#d99b26' : '#a93226';
          ctx.lineWidth = isOverdraw ? 4 : 3;
          ctx.beginPath();
          ctx.arc(0, 0, outerR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * game.bowPower);
          ctx.stroke();
        }

        // High-contrast center dot
        ctx.fillStyle = innerColor;
        ctx.beginPath();
        ctx.arc(0, 0, isOverdraw ? 3.4 : 2.6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  drawFloatingTexts(ctx, game) {
    for (const ft of game.floatingTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(16 * ft.scale)}px 'Alegreya', Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#fbf7ee';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  drawPauseOverlay(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(244, 238, 225, 0.72)';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.fillStyle = '#221d18';
    ctx.font = "800 42px 'Alegreya', Georgia, serif";
    ctx.textAlign = 'center';
    ctx.fillText('Paused', WORLD_W * 0.5, WORLD_H * 0.48);
    ctx.font = "600 17px 'Alegreya Sans', ui-sans-serif, system-ui, sans-serif";
    ctx.fillStyle = '#594f44';
    ctx.fillText('Press P or click Resume to continue', WORLD_W * 0.5, WORLD_H * 0.54);
    ctx.restore();
  }
}
