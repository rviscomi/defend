// Dramatized mini in-game scene illustrations for every Armory card
// Rendered onto crisp 2x HiDPI <canvas> banners matching the exact Stick Bastion art style.

const W = 320;
const H = 122;
const TOP_PAD = 18;
const INK = '#221d18';
const PAPER = '#f4eee1';
const STONE = '#dfd5c0';
const WOOD = '#7a5230';
const COBALT = '#274f7d';
const CRIMSON = '#a93226';
const AMBER = '#d96b1f';
const GOLD = '#e9b23b';

function drawBackdrop(ctx, { skyTop = '#efe5cf', skyBot = '#f7f1e2', groundY = 82, bloodMoon = false, legendary = false } = {}) {
  const g = ctx.createLinearGradient(0, -TOP_PAD, 0, groundY);
  if (bloodMoon) {
    g.addColorStop(0, '#c8adaa');
    g.addColorStop(1, '#e8d7ce');
  } else if (legendary) {
    g.addColorStop(0, '#e9d8b4');
    g.addColorStop(1, '#f8eed6');
  } else {
    g.addColorStop(0, skyTop);
    g.addColorStop(1, skyBot);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, -TOP_PAD, W, H + TOP_PAD);

  // Faint drafting horizontal lines
  ctx.strokeStyle = 'rgba(110, 95, 76, 0.08)';
  ctx.lineWidth = 1;
  for (let y = -TOP_PAD + 14; y < groundY; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Sun or blood moon
  ctx.save();
  ctx.fillStyle = bloodMoon ? 'rgba(169, 50, 38, 0.34)' : 'rgba(233, 178, 59, 0.28)';
  ctx.beginPath();
  ctx.arc(W - 46, 26, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 29, 24, 0.4)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 2]);
  ctx.beginPath();
  ctx.arc(W - 46, 26, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Rolling distant hill
  ctx.fillStyle = bloodMoon ? '#b89f9a' : '#d8ccb3';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.quadraticCurveTo(95, groundY - 26, 195, groundY - 8);
  ctx.quadraticCurveTo(265, groundY - 22, W, groundY - 6);
  ctx.lineTo(W, groundY);
  ctx.closePath();
  ctx.fill();

  // Ground earth & ink line
  ctx.fillStyle = '#d5c7ab';
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(W, groundY);
  ctx.stroke();

  // Subtle hatching
  ctx.strokeStyle = 'rgba(34, 29, 24, 0.35)';
  ctx.lineWidth = 1;
  for (let x = 14; x < W; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, groundY + 5);
    ctx.lineTo(x + 6, groundY + 12);
    ctx.stroke();
  }
}

function drawMiniCastle(ctx, x, topY, groundY = 82, w = 68) {
  ctx.save();
  ctx.fillStyle = STONE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillRect(x, topY, w, groundY - topY);
  ctx.strokeRect(x, topY, w, groundY - topY);

  // Masonry lines
  ctx.strokeStyle = 'rgba(34,29,24,0.22)';
  ctx.lineWidth = 1;
  for (let y = topY + 12; y < groundY - 4; y += 12) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.stroke();
  }

  // Merlons
  ctx.fillStyle = STONE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  for (let mx = x; mx < x + w - 4; mx += 17) {
    ctx.fillRect(mx, topY - 8, 10, 8);
    ctx.strokeRect(mx, topY - 8, 10, 8);
  }

  // Gate
  const gw = 22;
  const gh = 30;
  const gx = x + w - gw - 8;
  ctx.fillStyle = WOOD;
  ctx.beginPath();
  ctx.moveTo(gx, groundY);
  ctx.lineTo(gx, groundY - gh + 10);
  ctx.arc(gx + gw * 0.5, groundY - gh + 10, gw * 0.5, Math.PI, 0);
  ctx.lineTo(gx + gw, groundY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawStick(ctx, x, y, { scale = 1, facing = 1, color = INK, helmet = null, cloak = null, lean = 0, stride = 5 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale, scale);

  if (cloak) {
    ctx.fillStyle = cloak;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-2, -26);
    ctx.lineTo(-14, -5);
    ctx.lineTo(-4, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.strokeStyle = color;
  ctx.lineWidth = 2.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(-stride, 0);
  ctx.moveTo(0, -13);
  ctx.lineTo(stride, 0);
  ctx.moveTo(0, -13);
  ctx.lineTo(lean, -28);
  ctx.stroke();

  // Head
  ctx.fillStyle = '#faf6ed';
  ctx.beginPath();
  ctx.arc(lean, -34, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (helmet) {
    ctx.fillStyle = helmet;
    ctx.beginPath();
    ctx.arc(lean, -35.5, 5.8, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawArrow(ctx, x, y, angle, fire = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(8, 0);
  ctx.stroke();
  ctx.fillStyle = fire ? AMBER : INK;
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(5, -3);
  ctx.lineTo(5, 3);
  ctx.closePath();
  ctx.fill();
  if (fire) {
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(8, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSparks(ctx, x, y, color, count = 7) {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.3;
    const r = 6 + (i % 3) * 6;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 2.2 - (i % 2) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

const SCENES = {
  bowPower(ctx) {
    drawBackdrop(ctx);
    drawMiniCastle(ctx, -10, 44);
    drawStick(ctx, 44, 44, { cloak: COBALT, helmet: GOLD, stride: 4 });
    // Drawn bow
    ctx.strokeStyle = WOOD;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(54, 18, 10, -1.1, 1.1);
    ctx.stroke();
    // Dotted arc + triple flaming arrows
    ctx.strokeStyle = 'rgba(217, 107, 31, 0.45)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(64, 18);
    ctx.quadraticCurveTo(150, 2, 238, 48);
    ctx.stroke();
    ctx.setLineDash([]);
    drawArrow(ctx, 138, 15, -0.04, true);
    drawArrow(ctx, 182, 24, 0.18, true);
    drawArrow(ctx, 224, 44, 0.38, true);
    drawStick(ctx, 248, 82, { facing: -1, helmet: CRIMSON, lean: 4 });
    drawSparks(ctx, 245, 50, CRIMSON, 8);
  },

  sharpshooter(ctx) {
    drawBackdrop(ctx, { legendary: true });
    // Armored stick invader on right with golden crosshair locked squarely on head
    drawStick(ctx, 214, 82, { facing: -1, scale: 1.2, helmet: '#3e444c', lean: 4 });
    const hx = 209;
    const hy = 41;

    // Incoming flaming arrow streak dead-on to head
    ctx.strokeStyle = 'rgba(217, 107, 31, 0.5)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(42, 24);
    ctx.lineTo(hx - 16, hy - 2);
    ctx.stroke();
    drawArrow(ctx, hx - 22, hy - 2, 0.1, true);

    // High-contrast tactical reticle locked on head
    ctx.save();
    ctx.translate(hx, hy);
    ctx.strokeStyle = '#faf6ed';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = CRIMSON;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.moveTo(-22, 0);
    ctx.lineTo(-7, 0);
    ctx.moveTo(7, 0);
    ctx.lineTo(22, 0);
    ctx.moveTo(0, -22);
    ctx.lineTo(0, -7);
    ctx.moveTo(0, 7);
    ctx.lineTo(0, 22);
    ctx.stroke();
    ctx.restore();

    drawSparks(ctx, hx + 8, hy - 4, GOLD, 8);
  },

  wallFortify(ctx) {
    drawBackdrop(ctx);
    // Tall back tower + flag
    ctx.fillStyle = STONE;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillRect(58, 16, 44, 66);
    ctx.strokeRect(58, 16, 44, 66);
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(58 + i * 16, 9, 10, 7);
      ctx.strokeRect(58 + i * 16, 9, 10, 7);
    }
    ctx.beginPath();
    ctx.moveTo(80, 9);
    ctx.lineTo(80, -2);
    ctx.stroke();
    ctx.fillStyle = COBALT;
    ctx.beginPath();
    ctx.moveTo(80, 1);
    ctx.lineTo(106, 6);
    ctx.lineTo(80, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawMiniCastle(ctx, 84, 34, 82, 92);
    // Iron reinforcement band
    ctx.fillStyle = '#4a433a';
    ctx.fillRect(166, 40, 10, 42);
    ctx.strokeRect(166, 40, 10, 42);
    drawSparks(ctx, 178, 52, GOLD, 6);
  },

  moat(ctx) {
    drawBackdrop(ctx);
    drawMiniCastle(ctx, -6, 36);
    // Blue moat trough + jagged iron stakes
    ctx.fillStyle = '#6c8ea4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillRect(62, 82, 130, 16);
    ctx.strokeRect(62, 82, 130, 16);
    for (let sx = 76; sx < 185; sx += 18) {
      ctx.beginPath();
      ctx.moveTo(sx, 88);
      ctx.lineTo(sx + 5, 68);
      ctx.stroke();
    }
    // Charging lancer stumbling in moat
    drawStick(ctx, 148, 82, { facing: -1, helmet: COBALT, lean: 6, stride: 7 });
    drawStick(ctx, 214, 82, { facing: -1, helmet: CRIMSON, lean: 5 });
    drawSparks(ctx, 146, 76, '#6c8ea4', 6);
  },

  gateSpikes(ctx) {
    drawBackdrop(ctx);
    drawMiniCastle(ctx, 8, 28, 82, 88);
    // Protruding iron wall spikes
    ctx.fillStyle = '#4a433a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    for (let y = 38; y <= 76; y += 9.5) {
      ctx.beginPath();
      ctx.moveTo(96, y - 3.5);
      ctx.lineTo(116, y);
      ctx.lineTo(96, y + 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Recoiling enemy
    drawStick(ctx, 132, 82, { facing: -1, helmet: CRIMSON, lean: -6, stride: 6 });
    drawSparks(ctx, 118, 60, AMBER, 8);
  },

  brazier(ctx) {
    drawBackdrop(ctx, { skyTop: '#e8d4bc', skyBot: '#f5e7d2' });
    drawMiniCastle(ctx, -4, 44, 82, 108);
    // Two roaring braziers on battlement
    for (const bx of [32, 80]) {
      ctx.fillStyle = '#3a342e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.fillRect(bx - 7, 30, 14, 6);
      ctx.strokeRect(bx - 7, 30, 14, 6);
      ctx.fillStyle = AMBER;
      ctx.beginPath();
      ctx.moveTo(bx - 7, 30);
      ctx.quadraticCurveTo(bx, 8, bx + 7, 30);
      ctx.fill();
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.moveTo(bx - 3.5, 30);
      ctx.quadraticCurveTo(bx, 16, bx + 3.5, 30);
      ctx.fill();
    }
    drawStick(ctx, 56, 44, { helmet: COBALT, stride: 3 });
    drawArrow(ctx, 148, 26, 0.08, true);
    drawArrow(ctx, 198, 34, 0.16, true);
    drawArrow(ctx, 246, 48, 0.24, true);
  },

  belltower(ctx) {
    drawBackdrop(ctx, { skyTop: '#d7dce3', skyBot: '#f0ece4' });
    drawMiniCastle(ctx, 2, 46, 82, 84);
    // Belfry frame & swinging bronze bell atop keep
    ctx.fillStyle = '#5c3c1e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.fillRect(28, 16, 4, 30);
    ctx.strokeRect(28, 16, 4, 30);
    ctx.fillRect(54, 16, 4, 30);
    ctx.strokeRect(54, 16, 4, 30);
    ctx.fillStyle = '#3e444c';
    ctx.beginPath();
    ctx.moveTo(22, 18);
    ctx.lineTo(43, 3);
    ctx.lineTo(64, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(39, 18);
    ctx.quadraticCurveTo(35, 30, 33, 35);
    ctx.lineTo(53, 35);
    ctx.quadraticCurveTo(51, 30, 47, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wide cobalt sonic toll rings washing over a staggering purple War Drummer
    for (const r of [38, 72, 110, 152]) {
      ctx.strokeStyle = 'rgba(39, 79, 125, 0.5)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.arc(44, 28, r, -0.2, 0.55);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    drawStick(ctx, 232, 82, { facing: -1, helmet: '#7a2570', lean: -6 });
    drawSparks(ctx, 224, 52, COBALT, 8);
  },

  treasury(ctx) {
    drawBackdrop(ctx, { legendary: true });
    drawMiniCastle(ctx, 20, 42, 82, 72);
    // Gilded dome vault behind keep
    ctx.fillStyle = '#ead9ae';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillRect(102, 34, 64, 48);
    ctx.strokeRect(102, 34, 64, 48);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(134, 34, 32, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Coins pile on ground
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.arc(192 + i * 11, 78 - (i % 2) * 5, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    drawSparks(ctx, 134, 18, GOLD, 7);
  },

  towerArchers(ctx) {
    drawBackdrop(ctx);
    drawMiniCastle(ctx, -4, 46, 82, 132);
    for (const ax of [28, 62, 96]) {
      drawStick(ctx, ax, 46, { helmet: COBALT, stride: 3, scale: 0.9 });
      ctx.strokeStyle = WOOD;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(ax + 9, 24, 8, -1.0, 1.0);
      ctx.stroke();
    }
    drawArrow(ctx, 160, 22, 0.06, false);
    drawArrow(ctx, 196, 30, 0.12, false);
    drawArrow(ctx, 232, 42, 0.18, false);
    drawArrow(ctx, 180, 44, 0.14, false);
  },

  barracks(ctx) {
    drawBackdrop(ctx);
    drawMiniCastle(ctx, -18, 38, 82, 62);
    // Formation of 3 cobalt pikemen with leveled spears
    for (const px of [84, 122, 160]) {
      drawStick(ctx, px, 82, { helmet: COBALT, lean: 4, stride: 6 });
      ctx.strokeStyle = WOOD;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(px - 8, 62);
      ctx.lineTo(px + 34, 54);
      ctx.stroke();
    }
    drawStick(ctx, 232, 82, { facing: -1, helmet: CRIMSON, lean: 5 });
    drawStick(ctx, 266, 82, { facing: -1, helmet: CRIMSON, lean: 5 });
    drawSparks(ctx, 198, 56, INK, 6);
  },

  abilities(ctx) {
    drawBackdrop(ctx, { skyTop: '#e8d4bc', skyBot: '#f5e7d2' });
    // Boiling tar patch
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(90, 83, 46, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let x = 56; x <= 124; x += 14) {
      ctx.fillStyle = AMBER;
      ctx.beginPath();
      ctx.moveTo(x - 6, 82);
      ctx.quadraticCurveTo(x, 62, x + 6, 82);
      ctx.fill();
    }
    // Descending catapult boulder + fire volley
    ctx.fillStyle = '#4f4840';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(216, 44, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawSparks(ctx, 216, 44, AMBER, 8);
    drawArrow(ctx, 146, 22, 0.65, true);
    drawArrow(ctx, 170, 16, 0.65, true);
    drawArrow(ctx, 256, 26, 0.65, true);
  },

  ballista(ctx) {
    drawBackdrop(ctx);
    drawMiniCastle(ctx, -6, 44, 82, 92);
    // Tripod Ballista on parapet
    ctx.save();
    ctx.translate(58, 38);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-10, 6);
    ctx.lineTo(0, -6);
    ctx.lineTo(10, 6);
    ctx.stroke();
    ctx.fillStyle = WOOD;
    ctx.fillRect(-12, -4, 30, 7);
    ctx.strokeRect(-12, -4, 30, 7);
    ctx.strokeStyle = '#3a342e';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(12, -14);
    ctx.quadraticCurveTo(20, 0, 12, 14);
    ctx.stroke();
    ctx.restore();
    // Heavy piercing bolt streaking through 2 enemies
    ctx.strokeStyle = 'rgba(39, 79, 125, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(86, 38);
    ctx.lineTo(252, 56);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(212, 52);
    ctx.lineTo(256, 57);
    ctx.stroke();
    drawStick(ctx, 198, 82, { facing: -1, helmet: '#3e444c', scale: 1.15 });
    drawStick(ctx, 248, 82, { facing: -1, helmet: CRIMSON });
    drawSparks(ctx, 204, 52, COBALT, 7);
  },

  mortar(ctx) {
    drawBackdrop(ctx);
    drawMiniCastle(ctx, -8, 46, 82, 86);
    // Angled iron mortar
    ctx.save();
    ctx.translate(46, 42);
    ctx.rotate(-0.7);
    ctx.fillStyle = '#3a342e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillRect(-6, -8, 24, 12);
    ctx.strokeRect(-6, -8, 24, 12);
    ctx.restore();
    // Blazing bomb arc & impact explosion
    ctx.strokeStyle = 'rgba(217, 107, 31, 0.45)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(60, 28);
    ctx.quadraticCurveTo(156, -8, 232, 62);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = AMBER;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(178, 26, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawSparks(ctx, 236, 70, AMBER, 10);
    drawSparks(ctx, 236, 70, GOLD, 6);
    drawStick(ctx, 224, 82, { facing: -1, helmet: CRIMSON });
    drawStick(ctx, 254, 82, { facing: -1, helmet: CRIMSON });
  },

  masons(ctx) {
    drawBackdrop(ctx);
    drawMiniCastle(ctx, 24, 30, 82, 92);
    // Stick mason repairing wall with trowel
    drawStick(ctx, 134, 82, { facing: -1, helmet: '#8c7a62', stride: 4 });
    // Fresh bright masonry block glowing
    ctx.fillStyle = '#faf6ed';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.fillRect(92, 48, 22, 12);
    ctx.strokeRect(92, 48, 22, 12);
    drawSparks(ctx, 114, 54, '#2a6b43', 7);
  },

  veteran(ctx) {
    drawBackdrop(ctx, { legendary: true });
    // Radiant golden sun burst behind royal stick commander
    ctx.save();
    ctx.strokeStyle = 'rgba(217, 155, 38, 0.45)';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(160 + Math.cos(a) * 18, 44 + Math.sin(a) * 18);
      ctx.lineTo(160 + Math.cos(a) * 34, 44 + Math.sin(a) * 34);
      ctx.stroke();
    }
    ctx.restore();
    drawStick(ctx, 160, 82, { scale: 1.2, cloak: COBALT, helmet: GOLD, stride: 6 });
    // Raised sword
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(170, 44);
    ctx.lineTo(192, 18);
    ctx.stroke();
  },

  warhorn(ctx) {
    drawBackdrop(ctx, { legendary: true });
    drawMiniCastle(ctx, -6, 44, 82, 86);
    drawStick(ctx, 48, 44, { cloak: COBALT, helmet: GOLD, stride: 4 });
    // Gleaming warhorn + concentric sonic rings
    ctx.fillStyle = GOLD;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(56, 14);
    ctx.lineTo(80, 6);
    ctx.lineTo(80, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (const r of [16, 28, 42]) {
      ctx.strokeStyle = 'rgba(166, 111, 20, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(82, 14, r, -0.7, 0.7);
      ctx.stroke();
    }
  },

  repair(ctx) {
    drawBackdrop(ctx);
    drawMiniCastle(ctx, 48, 28, 82, 98);
    // Crack being healed + emerald cross glow
    ctx.strokeStyle = '#2a6b43';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(176, 42);
    ctx.lineTo(176, 66);
    ctx.moveTo(164, 54);
    ctx.lineTo(188, 54);
    ctx.stroke();
    drawSparks(ctx, 146, 54, '#2a6b43', 7);
  },

  healDefenders(ctx) {
    drawBackdrop(ctx);
    // Shimmering teal & gold healing aura around the defender
    ctx.save();
    ctx.fillStyle = 'rgba(46, 168, 155, 0.14)';
    ctx.beginPath();
    ctx.arc(104, 58, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(46, 168, 155, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(104, 58, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(233, 178, 59, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(104, 58, 35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Defender being healed (matches Patch Wall's castle + emerald cross composition)
    drawStick(ctx, 104, 82, { scale: 1.0, facing: 1, helmet: '#28568a', stride: 4 });

    // Magic teal healing cross beside the defender
    ctx.strokeStyle = '#2ea89b';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(160, 42);
    ctx.lineTo(160, 66);
    ctx.moveTo(148, 54);
    ctx.lineTo(172, 54);
    ctx.stroke();

    drawSparks(ctx, 134, 52, '#2ea89b', 6);
    drawSparks(ctx, 82, 42, '#e9b23b', 4);
    ctx.restore();
  },

  sunfire(ctx) {
    drawBackdrop(ctx, { bloodMoon: true });
    drawMiniCastle(ctx, -10, 46, 82, 86);
    // Obelisk + floating golden sun crystal
    ctx.fillStyle = '#4a433a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(36, 46);
    ctx.lineTo(42, 22);
    ctx.lineTo(50, 22);
    ctx.lineTo(56, 46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(46, 6);
    ctx.lineTo(53, 14);
    ctx.lineTo(46, 22);
    ctx.lineTo(39, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Twin searing sunbeams hitting horned Warlord & Juggernaut!
    for (const [tx, ty] of [[218, 54], [268, 56]]) {
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(46, 14);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.strokeStyle = '#fff5bd';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(46, 14);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      drawSparks(ctx, tx, ty, GOLD, 7);
    }
    drawStick(ctx, 220, 82, { facing: -1, scale: 1.35, cloak: CRIMSON, helmet: INK });
    drawStick(ctx, 270, 82, { facing: -1, scale: 1.1, helmet: '#3e444c' });
  },

  aegis(ctx) {
    drawBackdrop(ctx, { legendary: true });
    drawMiniCastle(ctx, 12, 28, 82, 88);
    // Shimmering cobalt barrier arc
    ctx.strokeStyle = COBALT;
    ctx.lineWidth = 4;
    ctx.setLineDash([7, 4]);
    ctx.beginPath();
    ctx.arc(92, 56, 44, -1.25, 0.72);
    ctx.stroke();
    ctx.setLineDash([]);
    // Golden lightning zapping charging enemy
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(132, 52);
    ctx.lineTo(154, 46);
    ctx.lineTo(164, 58);
    ctx.lineTo(192, 52);
    ctx.stroke();
    drawStick(ctx, 204, 82, { facing: -1, scale: 1.2, helmet: '#3e444c', lean: -5 });
    drawSparks(ctx, 194, 52, GOLD, 8);
  },

  cataclysm(ctx) {
    drawBackdrop(ctx, { bloodMoon: true });
    // Carpet-bombing meteors raining across the whole sky!
    const meteors = [
      [84, 34, 9],
      [148, 52, 11],
      [212, 28, 10],
      [268, 58, 11],
    ];
    for (const [mx, my, r] of meteors) {
      ctx.strokeStyle = 'rgba(217, 107, 31, 0.55)';
      ctx.lineWidth = r * 0.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mx - 36, my - 42);
      ctx.lineTo(mx, my);
      ctx.stroke();

      ctx.fillStyle = '#3a2b25';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.arc(mx - 2, my - 2, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const ex of [96, 152, 224, 272]) {
      drawStick(ctx, ex, 82, { facing: -1, helmet: CRIMSON, scale: 0.9 });
    }
    drawSparks(ctx, 150, 74, AMBER, 9);
    drawSparks(ctx, 268, 74, GOLD, 9);
  },
};

const artCache = new Map();

export function createUpgradeArt(id) {
  const canvas = document.createElement('canvas');
  canvas.className = 'upgrade-art-canvas';
  canvas.width = W * 2;
  canvas.height = H * 2;
  canvas.setAttribute('aria-hidden', 'true');

  // Cache rendered scene bitmap per upgrade id so tab switching is instant
  let source = artCache.get(id);
  if (!source) {
    source = document.createElement('canvas');
    source.width = W * 2;
    source.height = H * 2;
    const sctx = source.getContext('2d');
    sctx.scale(2, 2);
    sctx.translate(0, TOP_PAD);
    const drawFn = SCENES[id] || SCENES.abilities;
    drawFn(sctx);
    artCache.set(id, source);
  }

  const ctx = canvas.getContext('2d');
  ctx.drawImage(source, 0, 0);
  return canvas;
}
