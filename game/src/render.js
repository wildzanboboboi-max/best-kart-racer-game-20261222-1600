// Emberline GP — drawing: the Ashfall circuit from above, eight
// distinct karts, item boxes, HUD with lap counter and minimap, and
// the title / countdown / finish screens. Canvas 2D, no images.

import { SAMPLES, ROAD_HALF, SHORTCUT, BOOST_PADS, DECOR, BOUNDS, TOTAL_LAPS } from './track.js';
import { ITEMS } from './items.js';

export const W = 1280, H = 720;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Item icons drawn as shapes, so they read in any font: a red chili,
// a coconut half, an oil drum, a flame and a sun.
export function drawItemIcon(ctx, item, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (item === 'chili') {
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(-6, -16);
    ctx.quadraticCurveTo(18, -6, 12, 14);
    ctx.quadraticCurveTo(8, 24, -8, 22);
    ctx.quadraticCurveTo(6, 8, -12, -8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2d6a4f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6, -15); ctx.quadraticCurveTo(-2, -24, 7, -25); ctx.stroke();
  } else if (item === 'shield') {
    ctx.fillStyle = '#7f4f24';
    ctx.beginPath(); ctx.arc(0, 2, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fefae0';
    ctx.beginPath(); ctx.arc(0, 0, 13.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#90e0ef'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.stroke();
  } else if (item === 'slick') {
    ctx.fillStyle = '#343a46';
    roundRect(ctx, -14, -19, 28, 38, 5); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-14, -7, 28, 6);
    ctx.fillRect(-14, 7, 28, 6);
    ctx.fillStyle = 'rgba(18,18,24,0.9)';
    ctx.beginPath(); ctx.ellipse(4, 23, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (item === 'ember') {
    const grad = ctx.createLinearGradient(0, -24, 0, 22);
    grad.addColorStop(0, '#ffd60a');
    grad.addColorStop(0.55, '#fb8500');
    grad.addColorStop(1, '#e63946');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.quadraticCurveTo(17, -4, 14, 10);
    ctx.quadraticCurveTo(11, 23, 0, 23);
    ctx.quadraticCurveTo(-13, 23, -15, 8);
    ctx.quadraticCurveTo(-16, -6, -5, -15);
    ctx.quadraticCurveTo(-4, -6, 1, -3);
    ctx.quadraticCurveTo(0, -14, 0, -26);
    ctx.fill();
  } else if (item === 'flare') {
    ctx.strokeStyle = '#fb8500'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 17, Math.sin(a) * 17);
      ctx.lineTo(Math.cos(a) * 25, Math.sin(a) * 25);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function fmtTime(t) {
  if (t === null || t === undefined) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

// One kart, drawn nose-up in local space then rotated to heading:
// shadow, four wheels, body shell, seat, helmet, rear wing, and
// boost flames / shield ring / flare halo when active.
export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.rotate(kart.angle + Math.PI / 2);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(3, 6, 21, 27, 0, 0, Math.PI * 2); ctx.fill();

  const boosting = kart.boost > 0 || kart.flare > 0;
  if (boosting) {
    const flick = 26 + Math.sin(time * 42 + kart.id * 3) * 9;
    for (const ox of [-9, 9]) {
      const grad = ctx.createLinearGradient(0, 24, 0, 24 + flick + 22);
      grad.addColorStop(0, '#fff3b0');
      grad.addColorStop(0.45, '#fb8500');
      grad.addColorStop(1, 'rgba(230,57,70,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ox - 6, 23); ctx.lineTo(ox + 6, 23);
      ctx.lineTo(ox, 26 + flick + 20); ctx.closePath(); ctx.fill();
    }
  }
  if (kart.drift && kart.driftCharge > 0.25) {
    ctx.strokeStyle = kart.driftCharge > 1 ? '#ffd60a' : '#90e0ef';
    ctx.lineWidth = 3;
    for (const ox of [-16, 16]) {
      ctx.beginPath(); ctx.arc(ox, 18, 7, 0, Math.PI * 2); ctx.stroke();
    }
  }

  ctx.fillStyle = '#15181d';
  for (const [wx, wy] of [[-19, -15], [19, -15], [-20, 15], [20, 15]]) {
    roundRect(ctx, wx - 6, wy - 9, 12, 18, 4); ctx.fill();
    ctx.fillStyle = '#3a4150';
    roundRect(ctx, wx - 3, wy - 5, 6, 10, 2); ctx.fill();
    ctx.fillStyle = '#15181d';
  }
  // Body shell with a nose stripe.
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.quadraticCurveTo(19, -22, 18, -2);
  ctx.quadraticCurveTo(18, 18, 13, 25);
  ctx.lineTo(-13, 25);
  ctx.quadraticCurveTo(-18, 18, -18, -2);
  ctx.quadraticCurveTo(-19, -22, 0, -30);
  ctx.fill();
  ctx.strokeStyle = kart.trim; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = kart.trim;
  ctx.beginPath();
  ctx.moveTo(-4.5, -29); ctx.lineTo(4.5, -29); ctx.lineTo(3, -6); ctx.lineTo(-3, -6);
  ctx.closePath(); ctx.fill();
  // Side pods, seat and driver.
  ctx.fillStyle = kart.trim;
  roundRect(ctx, -19, 2, 8, 17, 3); ctx.fill();
  roundRect(ctx, 11, 2, 8, 17, 3); ctx.fill();
  ctx.fillStyle = '#20242c';
  roundRect(ctx, -10, -4, 20, 20, 6); ctx.fill();
  ctx.fillStyle = kart.body;
  ctx.beginPath(); ctx.arc(0, 4, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(0, 1, 8.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d3557';
  roundRect(ctx, -7.5, -5.5, 15, 5.5, 2.5); ctx.fill(); // visor
  ctx.fillStyle = kart.trim;
  roundRect(ctx, -17, 24, 34, 6, 3); ctx.fill();          // rear wing
  ctx.restore();

  if (kart.shield > 0 || kart.flare > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.strokeStyle = kart.flare > 0 ? 'rgba(255,214,10,0.95)' : 'rgba(144,224,239,0.9)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -time * 60;
    ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  if (kart.spin > 0) {
    // Orbiting stars, drawn: the classic spun-out read.
    ctx.fillStyle = '#ffd60a';
    for (let i = 0; i < 3; i++) {
      const a = time * 7 + i / 3 * Math.PI * 2;
      const sx = kart.x + Math.cos(a) * 24, sy = kart.y - 34 + Math.sin(a) * 7;
      ctx.beginPath();
      for (let p = 0; p < 10; p++) {
        const pa = p / 10 * Math.PI * 2 - Math.PI / 2;
        const pr = p % 2 ? 3.4 : 8;
        const px = sx + Math.cos(pa) * pr, py = sy + Math.sin(pa) * pr;
        if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawTrack(ctx, cam, time) {
  // Grass with mowing bands.
  ctx.fillStyle = '#2d6a4f';
  ctx.fillRect(cam.x - W / 2 - 60, cam.y - H / 2 - 60, W + 120, H + 120);
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let i = -8; i < 8; i++) {
    if (i % 2) continue;
    ctx.fillRect(cam.x - W / 2 - 60, Math.floor((cam.y - H / 2) / 150) * 150 + i * 150,
      W + 120, 150);
  }

  const path = (offset) => {
    ctx.beginPath();
    SAMPLES.forEach((p, i) => {
      const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
      const x = p.x + nx * offset, y = p.y + ny * offset;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
  };

  // Dirt shortcut under the asphalt edges.
  ctx.strokeStyle = '#9c6644';
  ctx.lineWidth = SHORTCUT.half * 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay);
  ctx.lineTo(SHORTCUT.bx, SHORTCUT.by);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(70,45,25,0.5)';
  ctx.lineWidth = 5;
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay);
  ctx.lineTo(SHORTCUT.bx, SHORTCUT.by);
  ctx.stroke();
  ctx.setLineDash([]);

  // Kerbs: red/white dashes just outside the asphalt.
  for (const side of [-1, 1]) {
    ctx.lineWidth = 15;
    ctx.strokeStyle = '#e63946';
    ctx.setLineDash([34, 34]);
    path(side * (ROAD_HALF + 7)); ctx.stroke();
    ctx.strokeStyle = '#f8f9fa';
    ctx.lineDashOffset = 34;
    path(side * (ROAD_HALF + 7)); ctx.stroke();
    ctx.setLineDash([]); ctx.lineDashOffset = 0;
  }
  // Asphalt.
  ctx.strokeStyle = '#343a46';
  ctx.lineWidth = ROAD_HALF * 2;
  ctx.lineJoin = 'round';
  path(0); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = ROAD_HALF * 2 - 26;
  path(0); ctx.stroke();
  // Edge lines + centre dashes.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = 'rgba(248,249,250,0.85)';
    ctx.lineWidth = 4;
    path(side * (ROAD_HALF - 6)); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.lineWidth = 5;
  ctx.setLineDash([30, 42]);
  path(0); ctx.stroke();
  ctx.setLineDash([]);

  // Start/finish chequers across the road at sample 0.
  const s0 = SAMPLES[0];
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(s0.angle);
  const sq = (ROAD_HALF * 2) / 8;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#111318' : '#f8f9fa';
      ctx.fillRect(-sq / 2 + r * sq, -ROAD_HALF + c * sq, sq, sq);
    }
  }
  ctx.restore();

  // Boost pads: glowing chevrons.
  for (const pad of BOOST_PADS) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    const pulse = 0.65 + Math.sin(time * 6) * 0.3;
    ctx.fillStyle = `rgba(0,180,216,${pulse})`;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-26 + i * 24, -34);
      ctx.lineTo(-6 + i * 24, 0);
      ctx.lineTo(-26 + i * 24, 34);
      ctx.lineTo(-14 + i * 24, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // Decor: pines, ember rocks, lanterns.
  for (const d of DECOR) {
    if (Math.abs(d.x - cam.x) > W / 2 + 80 || Math.abs(d.y - cam.y) > H / 2 + 80) continue;
    if (d.kind === 'pine') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(d.x + 4, d.y + 6, d.r, d.r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = d.shade > 0.5 ? '#1b4332' : '#245c40';
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2d6a4f';
      ctx.beginPath(); ctx.arc(d.x - d.r * 0.25, d.y - d.r * 0.25, d.r * 0.62, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#40916c';
      ctx.beginPath(); ctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.35, d.r * 0.3, 0, Math.PI * 2); ctx.fill();
    } else if (d.kind === 'rock') {
      ctx.fillStyle = d.shade > 0.5 ? '#6c757d' : '#868e96';
      ctx.beginPath();
      ctx.moveTo(d.x - d.r, d.y + d.r * 0.6);
      ctx.lineTo(d.x - d.r * 0.4, d.y - d.r * 0.8);
      ctx.lineTo(d.x + d.r * 0.7, d.y - d.r * 0.5);
      ctx.lineTo(d.x + d.r, d.y + d.r * 0.6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(251,133,0,0.75)';
      ctx.beginPath(); ctx.arc(d.x + d.r * 0.2, d.y - d.r * 0.2, 3.2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = '#3d2b1f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(d.x, d.y + 12); ctx.lineTo(d.x, d.y - 14); ctx.stroke();
      const glow = ctx.createRadialGradient(d.x, d.y - 18, 2, d.x, d.y - 18, 30);
      glow.addColorStop(0, 'rgba(255,209,102,0.95)');
      glow.addColorStop(1, 'rgba(255,209,102,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(d.x, d.y - 18, 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd166';
      roundRect(ctx, d.x - 6, d.y - 26, 12, 15, 3); ctx.fill();
    }
  }
}

function drawBoxesAndHazards(ctx, race, time) {
  for (const box of race.boxes) {
    if (box.taken > 0) continue;
    const bob = Math.sin(time * 3.4 + box.s / 90) * 4;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.rotate(Math.sin(time * 2 + box.lane) * 0.18);
    ctx.shadowColor = 'rgba(255,183,3,0.9)';
    ctx.shadowBlur = 18;
    const grad = ctx.createLinearGradient(-20, -20, 20, 20);
    grad.addColorStop(0, '#ffe66d'); grad.addColorStop(1, '#fb8500');
    ctx.fillStyle = grad;
    roundRect(ctx, -20, -20, 40, 40, 9); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 3;
    roundRect(ctx, -20, -20, 40, 40, 9); ctx.stroke();
    ctx.fillStyle = '#7c2d12';
    ctx.font = 'bold 27px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
  for (const slick of race.slicks) {
    ctx.save();
    ctx.translate(slick.x, slick.y);
    ctx.fillStyle = 'rgba(18,18,24,0.88)';
    ctx.beginPath(); ctx.ellipse(0, 0, 27, 19, slick.age, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(120,170,255,0.5)';
    ctx.beginPath(); ctx.ellipse(-7, -5, 10, 5, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const shell of race.shells) {
    ctx.save();
    ctx.shadowColor = '#fb8500'; ctx.shadowBlur = 16;
    drawItemIcon(ctx, 'ember', shell.x, shell.y, 0.95);
    ctx.restore();
  }
}

function drawParticles(ctx, race) {
  for (const p of race.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(13,20,18,${alpha})`;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
}

function drawMinimap(ctx, race) {
  const x = W - 252, y = H - 218, w = 228, h = 194;
  panel(ctx, x, y, w, h, 0.6);
  const sx = (wx) => x + 14 + (wx - BOUNDS.minX) / (BOUNDS.maxX - BOUNDS.minX) * (w - 28);
  const sy = (wy) => y + 14 + (wy - BOUNDS.minY) / (BOUNDS.maxY - BOUNDS.minY) * (h - 28);
  ctx.strokeStyle = 'rgba(248,249,250,0.75)';
  ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  SAMPLES.forEach((p, i) => {
    if (i === 0) ctx.moveTo(sx(p.x), sy(p.y)); else ctx.lineTo(sx(p.x), sy(p.y));
  });
  ctx.closePath(); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(sx(SAMPLES[0].x) - 4, sy(SAMPLES[0].y) - 4, 8, 8);
  for (const kart of race.karts) {
    ctx.fillStyle = kart.body;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.55)';
    ctx.lineWidth = kart.isPlayer ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(sx(kart.x), sy(kart.y), kart.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
}

function drawHud(ctx, race, time) {
  const player = race.karts[0];
  // Position + lap, top-left: the two numbers a racer reads first.
  panel(ctx, 22, 20, 252, 118);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 58px sans-serif';
  const suffix = ['st', 'nd', 'rd'][player.position - 1] || 'th';
  ctx.fillText(`${player.position}${suffix}`, 40, 82);
  ctx.fillStyle = '#f8f9fa';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 150, 62);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = 'rgba(248,249,250,0.85)';
  ctx.fillText(fmtTime(race.time), 150, 94);
  ctx.font = '17px sans-serif';
  ctx.fillText(`best ${fmtTime(player.bestLap)}`, 40, 122);

  // Item slot, top-right.
  panel(ctx, W - 176, 20, 154, 118);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(248,249,250,0.8)';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('ITEM  [E]', W - 99, 48);
  if (player.item) {
    drawItemIcon(ctx, player.item, W - 99, 86, 1.05);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(ITEMS[player.item].name, W - 99, 130);
  } else {
    ctx.strokeStyle = 'rgba(248,249,250,0.35)';
    ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
    roundRect(ctx, W - 132, 60, 66, 58, 10); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (player.shield > 0 || player.flare > 0) {
    ctx.fillStyle = player.flare > 0 ? '#ffd60a' : '#90e0ef';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(player.flare > 0 ? 'FLARE!' : 'GUARDED', W - 99, 156);
  }

  // Speed + drift meter, bottom-left.
  const speed = Math.round(Math.hypot(player.vx, player.vy) * 0.36);
  panel(ctx, 22, H - 122, 238, 100);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8f9fa';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(`${speed}`, 40, H - 68);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = 'rgba(248,249,250,0.8)';
  ctx.fillText('km/h', 118, H - 68);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, 40, H - 56, 200, 12, 6); ctx.fill();
  const charge = Math.min(1, player.driftCharge / 1);
  ctx.fillStyle = charge >= 1 ? '#ffd60a' : '#90e0ef';
  if (charge > 0) { roundRect(ctx, 40, H - 56, 200 * charge, 12, 6); ctx.fill(); }
  ctx.fillStyle = 'rgba(248,249,250,0.75)';
  ctx.font = '14px sans-serif';
  ctx.fillText('DRIFT [Shift], release = boost', 40, H - 30);

  // Live order strip, top-centre.
  const order = race.order || race.karts;
  panel(ctx, W / 2 - 308, 16, 616, 46, 0.55);
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  order.forEach((kart, i) => {
    const x = W / 2 - 270 + i * 77;
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(x - 24, 39, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffd166' : '#f8f9fa';
    ctx.fillText(kart.name, x + 12, 45);
  });

  drawMinimap(ctx, race);

  if (player.wrongWay && race.phase === 'race') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e63946';
    ctx.font = 'bold 44px sans-serif';
    if (Math.sin(time * 7) > -0.2) ctx.fillText('WRONG WAY!', W / 2, 150);
  }
  if (race.banner && race.banner.until > time) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 7;
    ctx.font = 'bold 54px sans-serif';
    ctx.strokeText(race.banner.text, W / 2, 190);
    ctx.fillText(race.banner.text, W / 2, 190);
  }
}

function drawTitle(ctx, race, time) {
  ctx.fillStyle = 'rgba(10,18,14,0.52)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 10;
  ctx.font = 'bold 92px sans-serif';
  ctx.strokeText('EMBERLINE GP', W / 2, 168);
  ctx.fillText('EMBERLINE GP', W / 2, 168);
  ctx.fillStyle = '#f8f9fa';
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText('Ashfall Kart Cup — 8 karts, 3 laps, one winner', W / 2, 222);
  panel(ctx, W / 2 - 430, 262, 860, 252, 0.82);
  ctx.font = '23px sans-serif';
  ctx.fillStyle = '#f8f9fa';
  const lines = [
    'Drive  W A S D / arrows        Drift  hold Shift in corners, release = boost',
    'Item  E or click  —  chili boost, coconut guard, oil slick, ember shell, solar flare',
    'Grab the glowing ? boxes. Trailing karts draw stronger items: comebacks are real.',
    'Blue chevrons boost you. The dirt chord in the north-east cuts the loop —',
    'loose and slow without a boost, a winning line with one. Grass is a swamp.',
    'Pause P · Restart R · Mute M',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 312 + i * 36));
  if (Math.sin(time * 3.2) > -0.35) {
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 36px sans-serif';
    ctx.fillText('Press ENTER or click to race', W / 2, 596);
  }
}

function drawCountdown(ctx, race) {
  const n = Math.ceil(race.countdown);
  ctx.textAlign = 'center';
  ctx.font = 'bold 132px sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 14;
  const label = race.countdown > 0 ? String(Math.max(1, n)) : 'GO!';
  // Above the grid, so the eight karts stay visible under the count.
  ctx.strokeText(label, W / 2, 268);
  ctx.fillStyle = label === 'GO!' ? '#57cc4f' : '#ffd166';
  ctx.fillText(label, W / 2, 268);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = '#f8f9fa';
  ctx.fillText('Ashfall Kart Cup — Lap 1 of 3', W / 2, 120);
}

function drawFinish(ctx, race) {
  ctx.fillStyle = 'rgba(10,18,14,0.58)';
  ctx.fillRect(0, 0, W, H);
  const player = race.karts[0];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 9;
  ctx.font = 'bold 76px sans-serif';
  const headline = player.position === 1 ? 'YOU WIN THE CUP!' : `FINISHED ${player.position}${['st', 'nd', 'rd'][player.position - 1] || 'th'}`;
  ctx.strokeText(headline, W / 2, 128);
  ctx.fillText(headline, W / 2, 128);
  panel(ctx, W / 2 - 330, 162, 660, 392, 0.86);
  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = 'rgba(248,249,250,0.85)';
  ctx.fillText('FINAL STANDINGS', W / 2, 204);
  (race.order || race.karts).forEach((kart, i) => {
    const y = 248 + i * 38;
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(W / 2 - 250, y - 8, 13, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = kart.isPlayer ? '#ffd166' : '#f8f9fa';
    ctx.font = kart.isPlayer ? 'bold 26px sans-serif' : '24px sans-serif';
    ctx.fillText(`${i + 1}.  ${kart.name}${i === 0 ? '  — champion' : ''}`, W / 2 - 222, y);
    ctx.textAlign = 'right';
    ctx.font = '22px sans-serif';
    ctx.fillText(kart.finished ? fmtTime(kart.finishTime)
      : `+${Math.max(0, Math.round((race.karts[0].progress - kart.progress) / 10))} m`,
      W / 2 + 268, y);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#f8f9fa';
  ctx.font = '21px sans-serif';
  ctx.fillText(`Your time ${fmtTime(player.finishTime)} · best lap ${fmtTime(player.bestLap)}`, W / 2, 592);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('Press ENTER or click to race again', W / 2, 648);
}

export function render(ctx, race, time) {
  const player = race.karts[0];
  // Camera: follows the player with look-ahead; title/finish pull
  // back a little so the grid and pack read in one frame.
  const zoom = race.phase === 'title' ? 0.82 : 1;
  const cam = {
    x: player.x + player.vx * 0.32,
    y: player.y + player.vy * 0.32,
  };
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-cam.x, -cam.y);
  drawTrack(ctx, cam, time);
  drawBoxesAndHazards(ctx, race, time);
  // Karts sorted by y so overlaps layer naturally; name tags after.
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, time);
  drawParticles(ctx, race);
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  for (const kart of race.karts) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const w = ctx.measureText(kart.name).width + 14;
    roundRect(ctx, kart.x - w / 2, kart.y - 62, w, 22, 8); ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffd166' : '#f8f9fa';
    ctx.fillText(kart.name, kart.x, kart.y - 46);
  }
  ctx.restore();

  if (race.phase === 'title') { drawHud(ctx, race, time); drawTitle(ctx, race, time); }
  else if (race.phase === 'countdown') { drawHud(ctx, race, time); drawCountdown(ctx, race); }
  else if (race.phase === 'finished') { drawHud(ctx, race, time); drawFinish(ctx, race); }
  else {
    drawHud(ctx, race, time);
    if (race.phase === 'paused') {
      ctx.fillStyle = 'rgba(10,18,14,0.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 64px sans-serif';
      ctx.fillText('PAUSED', W / 2, H / 2);
      ctx.fillStyle = '#f8f9fa';
      ctx.font = '24px sans-serif';
      ctx.fillText('P to resume · R to restart', W / 2, H / 2 + 48);
    }
  }
}
