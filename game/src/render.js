// Gobble Dash — Turkey Escape: every pixel is drawn in code. No images,
// no fonts from the network — just canvas paths in an autumn palette.

import { VIEW, GROUND_Y, TURKEY_X } from './config.js';
import { STAGES } from './config.js';

function stageFor(meters) {
  for (const stage of STAGES) {
    if (meters < stage.to) return stage;
  }
  return STAGES[STAGES.length - 1];
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexLerp(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1);
  const b = p(c2);
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}

// Blend the sky between the current stage and the next as the run goes on,
// so noon melts into sunset and then into kitchen dusk.
function skyColors(meters) {
  let stage = STAGES[0];
  let next = STAGES[0];
  let t = 0;
  for (let i = 0; i < STAGES.length; i++) {
    if (meters < STAGES[i].to) {
      stage = STAGES[i];
      next = STAGES[Math.min(i + 1, STAGES.length - 1)];
      t = (meters - stage.from) / (stage.to - stage.from);
      break;
    }
    stage = STAGES[i];
    next = STAGES[i];
  }
  return {
    top: hexLerp(stage.skyTop, next.skyTop, t),
    mid: hexLerp(stage.skyMid, next.skyMid, t),
    bot: hexLerp(stage.skyBot, next.skyBot, t),
    sun: hexLerp(stage.sun, next.sun, t),
    ground: hexLerp(stage.ground, next.ground, t),
    grass: hexLerp(stage.grass, next.grass, t),
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawSky(state) {
    const sky = skyColors(state.distance);
    const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    g.addColorStop(0, sky.top);
    g.addColorStop(0.55, sky.mid);
    g.addColorStop(1, sky.bot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, GROUND_Y + 2);

    // The sun sinks as Tom runs further from the farm.
    const sunY = 110 + Math.min(140, state.distance * 0.09);
    ctx.fillStyle = sky.sun;
    ctx.beginPath();
    ctx.arc(1060, sunY, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 243, 176, 0.35)';
    ctx.beginPath();
    ctx.arc(1060, sunY, 74, 0, Math.PI * 2);
    ctx.fill();

    for (const cloud of state.clouds) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(cloud.x, cloud.y, 56 * cloud.scale, 20 * cloud.scale, 0, 0, Math.PI * 2);
      ctx.ellipse(cloud.x + 34 * cloud.scale, cloud.y + 6, 38 * cloud.scale, 16 * cloud.scale, 0, 0, Math.PI * 2);
      ctx.ellipse(cloud.x - 38 * cloud.scale, cloud.y + 8, 34 * cloud.scale, 14 * cloud.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant hills, then barns and trees scrolling past.
    ctx.fillStyle = 'rgba(90, 120, 70, 0.45)';
    for (const hill of state.hills) {
      ctx.beginPath();
      ctx.ellipse(hill.x, GROUND_Y + 6, 260, hill.h, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
    for (const barn of state.barns) {
      if (barn.kind === 'barn') drawBarn(barn.x, GROUND_Y - 96, 1);
      else drawTree(barn.x, GROUND_Y);
    }

    // Ground: dirt with a grass lip.
    ctx.fillStyle = sky.ground;
    ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
    ctx.fillStyle = sky.grass;
    ctx.fillRect(0, GROUND_Y, VIEW.width, 14);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = 0; x < VIEW.width; x += 64) {
      ctx.fillRect(((x - state.distance * 48) % 128 + 128) % 128 - 64, GROUND_Y + 34, 26, 5);
    }
    return sky;
  }

  function drawBarn(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#a63d2f';
    ctx.fillRect(-60, 0, 120, 96);
    ctx.fillStyle = '#7e2c21';
    ctx.beginPath();
    ctx.moveTo(-70, 4);
    ctx.lineTo(0, -52);
    ctx.lineTo(70, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f5e6c8';
    ctx.fillRect(-22, 44, 44, 52);
    ctx.strokeStyle = '#7e2c21';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-22, 44);
    ctx.lineTo(22, 96);
    ctx.moveTo(22, 44);
    ctx.lineTo(-22, 96);
    ctx.stroke();
    ctx.restore();
  }

  function drawTree(x, groundY) {
    ctx.save();
    ctx.translate(x, groundY);
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(-8, -70, 16, 70);
    ctx.fillStyle = '#c96a1e';
    ctx.beginPath();
    ctx.arc(0, -92, 42, 0, Math.PI * 2);
    ctx.arc(-34, -70, 28, 0, Math.PI * 2);
    ctx.arc(34, -70, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e08a2e';
    ctx.beginPath();
    ctx.arc(-14, -100, 16, 0, Math.PI * 2);
    ctx.arc(20, -88, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Tom the turkey, drawn mid-stride. Squash-and-stretch on landing,
  // wings flapping on the jump, legs pumping on the ground.
  function drawTurkey(state) {
    const t = state.turkey;
    const squash = t.squash;
    const sx = 1 + squash * 0.25;
    const sy = 1 - squash * 0.3;
    const bob = t.airborne ? 0 : Math.sin(t.runPhase) * 3;
    const flash = state.time < state.invincibleUntil && Math.floor(state.time * 12) % 2 === 0;
    ctx.save();
    ctx.translate(TURKEY_X, t.y + bob);
    ctx.scale(sx, sy);
    if (flash) ctx.globalAlpha = 0.35;

    if (t.sliding) {
      // Low and long: beak forward, tail up behind.
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath();
      ctx.ellipse(0, -22, 40, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f7e8c8';
      ctx.beginPath();
      ctx.ellipse(34, -26, 16, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8a13c';
      ctx.beginPath();
      ctx.moveTo(48, -28);
      ctx.lineTo(62, -22);
      ctx.lineTo(48, -18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c96a1e';
      ctx.beginPath();
      ctx.moveTo(-34, -30);
      ctx.lineTo(-52, -52);
      ctx.lineTo(-44, -26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d94f30';
      ctx.beginPath();
      ctx.ellipse(42, -16, 5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Tail fan first (behind), then body, wing, head.
      const wingFlap = t.airborne ? Math.sin(state.time * 22) * 0.5 : Math.sin(t.runPhase) * 0.12;
      ctx.fillStyle = '#a63d2f';
      for (let i = -2; i <= 2; i++) {
        ctx.save();
        ctx.rotate(i * 0.32);
        ctx.beginPath();
        ctx.ellipse(-30, -34, 10, 30, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#e8a13c';
      for (let i = -2; i <= 2; i++) {
        ctx.save();
        ctx.rotate(i * 0.32);
        ctx.beginPath();
        ctx.ellipse(-30, -34, 5, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Body
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath();
      ctx.ellipse(0, -34, 30, 36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a06a35';
      ctx.beginPath();
      ctx.ellipse(-4, -28, 20, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      // Wing
      ctx.save();
      ctx.translate(-6, -36);
      ctx.rotate(-0.5 + wingFlap);
      ctx.fillStyle = '#6b4423';
      ctx.beginPath();
      ctx.ellipse(-14, 0, 22, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Legs
      ctx.strokeStyle = '#e8a13c';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      const legSwing = t.airborne ? 0.5 : Math.sin(t.runPhase) * 0.7;
      ctx.beginPath();
      ctx.moveTo(-8, -6);
      ctx.lineTo(-8 + Math.sin(t.runPhase) * 14, 0);
      ctx.moveTo(8, -6);
      ctx.lineTo(8 + Math.sin(t.runPhase + Math.PI) * 14, 0);
      ctx.stroke();
      void legSwing;
      // Head, beak, wattle, eye
      ctx.fillStyle = '#f7e8c8';
      ctx.beginPath();
      ctx.arc(26, -62, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8a13c';
      ctx.beginPath();
      ctx.moveTo(38, -64);
      ctx.lineTo(54, -58);
      ctx.lineTo(38, -54);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d94f30';
      ctx.beginPath();
      ctx.ellipse(38, -50, 4, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#222';
      ctx.beginPath();
      ctx.arc(30, -66, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d94f30';
      ctx.beginPath();
      ctx.arc(24, -76, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFarmer(state) {
    const x = TURKEY_X - state.farmerGap;
    const bob = Math.abs(Math.sin(state.time * 10)) * -6;
    const near = state.farmerGap < 90;
    ctx.save();
    ctx.translate(x, GROUND_Y + bob);
    // Straw hat
    ctx.fillStyle = '#e8c95c';
    ctx.beginPath();
    ctx.ellipse(0, -108, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-18, -128, 36, 22);
    ctx.fillStyle = '#a63d2f';
    ctx.fillRect(-18, -112, 36, 6);
    // Head and angry moustache
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(0, -92, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3a22';
    ctx.beginPath();
    ctx.ellipse(0, -84, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(-6, -96, 2.5, 0, Math.PI * 2);
    ctx.arc(6, -96, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Overalls and shirt
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(-16, -76, 32, 26);
    ctx.fillStyle = '#3a6ea5';
    ctx.fillRect(-16, -52, 32, 52);
    ctx.fillStyle = '#2c5687';
    ctx.fillRect(-16, -76, 7, 30);
    ctx.fillRect(9, -76, 7, 30);
    // Legs mid-chase
    ctx.strokeStyle = '#2c3e50';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    const swing = Math.sin(state.time * 10) * 16;
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(-7 + swing, -28);
    ctx.moveTo(7, 0);
    ctx.lineTo(7 - swing, -28);
    ctx.stroke();
    // The net, held high when he is close
    ctx.save();
    ctx.translate(20, -70);
    ctx.rotate(near ? -0.9 : -0.4);
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(34, -26);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,220,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(44, -34, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(30, -34);
    ctx.lineTo(58, -34);
    ctx.moveTo(44, -48);
    ctx.lineTo(44, -20);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  function drawObstacle(o, state) {
    const top = o.kind === 'knife' && o.fallT >= 0 ? o.y : GROUND_Y - o.h;
    const x = o.x;
    ctx.save();
    if (o.kind === 'fence') {
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(x - 13, GROUND_Y - 74, 8, 74);
      ctx.fillRect(x + 5, GROUND_Y - 74, 8, 74);
      ctx.fillStyle = '#9c6b3f';
      ctx.fillRect(x - 18, GROUND_Y - 66, 36, 9);
      ctx.fillRect(x - 18, GROUND_Y - 38, 36, 9);
      ctx.fillStyle = '#f2d8a0';
      ctx.beginPath();
      ctx.moveTo(x - 13, GROUND_Y - 74);
      ctx.lineTo(x - 9, GROUND_Y - 82);
      ctx.lineTo(x - 5, GROUND_Y - 74);
      ctx.closePath();
      ctx.moveTo(x + 5, GROUND_Y - 74);
      ctx.lineTo(x + 9, GROUND_Y - 82);
      ctx.lineTo(x + 13, GROUND_Y - 74);
      ctx.closePath();
      ctx.fill();
    } else if (o.kind === 'hay') {
      ctx.fillStyle = '#d9a441';
      ctx.beginPath();
      ctx.ellipse(x, GROUND_Y - 26, 32, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b57f2a';
      ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.ellipse(x, GROUND_Y - 26, 24, 20, 0, i * 0.6, i * 0.6 + 0.5);
        ctx.stroke();
      }
      ctx.fillStyle = '#e8c95c';
      ctx.beginPath();
      ctx.ellipse(x - 8, GROUND_Y - 40, 12, 6, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (o.kind === 'pumpkin') {
      ctx.fillStyle = '#e8701a';
      ctx.beginPath();
      ctx.ellipse(x, GROUND_Y - 20, 27, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c85a10';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, GROUND_Y - 20, 16, 20, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#5a7d2a';
      ctx.fillRect(x - 3, GROUND_Y - 46, 6, 12);
      ctx.fillStyle = '#222';
      ctx.beginPath();
      ctx.moveTo(x - 14, GROUND_Y - 26);
      ctx.lineTo(x - 8, GROUND_Y - 20);
      ctx.lineTo(x - 14, GROUND_Y - 14);
      ctx.closePath();
      ctx.moveTo(x + 14, GROUND_Y - 26);
      ctx.lineTo(x + 8, GROUND_Y - 20);
      ctx.lineTo(x + 14, GROUND_Y - 14);
      ctx.closePath();
      ctx.fill();
    } else if (o.kind === 'scarecrow') {
      ctx.strokeStyle = '#6b4a2f';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x, GROUND_Y - 118);
      ctx.moveTo(x - 30, GROUND_Y - 92);
      ctx.lineTo(x + 30, GROUND_Y - 92);
      ctx.stroke();
      ctx.fillStyle = '#e8c95c';
      ctx.beginPath();
      ctx.ellipse(x, GROUND_Y - 118, 30, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 16, GROUND_Y - 136, 32, 20);
      ctx.fillStyle = '#f2c9a0';
      ctx.beginPath();
      ctx.arc(x, GROUND_Y - 104, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a6ea5';
      ctx.fillRect(x - 26, GROUND_Y - 92, 52, 44);
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(x - 26, GROUND_Y - 92, 52, 12);
    } else if (o.kind === 'puddle') {
      ctx.fillStyle = '#5a8fc7';
      ctx.beginPath();
      ctx.ellipse(x, GROUND_Y - 4, 50, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(x - 14, GROUND_Y - 7, 16, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a6a3f';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MUD!', x, GROUND_Y - 18);
    } else if (o.kind === 'oven') {
      ctx.fillStyle = '#3a3f4a';
      ctx.fillRect(x - 42, GROUND_Y - 128, 84, 128);
      ctx.fillStyle = '#565d6b';
      ctx.fillRect(x - 42, GROUND_Y - 128, 84, 14);
      ctx.fillStyle = '#1c1f26';
      ctx.fillRect(x - 30, GROUND_Y - 96, 60, 44);
      ctx.fillStyle = '#ff8c1a';
      ctx.beginPath();
      ctx.ellipse(x, GROUND_Y - 74, 22, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.ellipse(x, GROUND_Y - 74, 12, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c8ccd4';
      ctx.fillRect(x - 30, GROUND_Y - 40, 60, 8);
      ctx.beginPath();
      ctx.arc(x - 18, GROUND_Y - 24, 5, 0, Math.PI * 2);
      ctx.arc(x + 18, GROUND_Y - 24, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff5a3c';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HOT!', x, GROUND_Y - 140);
    } else if (o.kind === 'knife') {
      const falling = o.fallT >= 0;
      if (falling) {
        // The shadow on the ground warns where it will land.
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.ellipse(x, GROUND_Y - 2, 22, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(217,79,48,0.9)';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', x, top - 14);
      }
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath();
      ctx.moveTo(x - 9, top + 96);
      ctx.lineTo(x - 9, top + 34);
      ctx.lineTo(x, top);
      ctx.lineTo(x + 9, top + 34);
      ctx.lineTo(x + 9, top + 96);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5a3a22';
      ctx.fillRect(x - 9, top + 66, 18, 30);
      ctx.fillStyle = '#e8e8e8';
      ctx.beginPath();
      ctx.moveTo(x - 9, top + 40);
      ctx.lineTo(x, top + 8);
      ctx.lineTo(x + 9, top + 40);
      ctx.closePath();
      ctx.fill();
    } else if (o.kind === 'netfarmer') {
      // A second farmhand with a net, swaying as he blocks the path.
      const sway = Math.sin(o.wobble) * 6;
      ctx.save();
      ctx.translate(x + sway, GROUND_Y);
      ctx.fillStyle = '#e8c95c';
      ctx.beginPath();
      ctx.ellipse(0, -108, 30, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-15, -126, 30, 20);
      ctx.fillStyle = '#f2c9a0';
      ctx.beginPath();
      ctx.arc(0, -92, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2e7d32';
      ctx.fillRect(-14, -76, 28, 26);
      ctx.fillStyle = '#3a6ea5';
      ctx.fillRect(-14, -52, 28, 52);
      ctx.strokeStyle = '#6b4a2f';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(12, -66);
      ctx.lineTo(40, -96);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240,240,220,0.95)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(48, -104, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(35, -104);
      ctx.lineTo(61, -104);
      ctx.moveTo(48, -117);
      ctx.lineTo(48, -91);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    void state;
  }

  function drawPickup(p, state) {
    const bobY = Math.sin(p.bob) * 4;
    if (p.kind === 'corn') {
      ctx.save();
      ctx.translate(p.x, p.y + bobY);
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 15, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8a13c';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(i * 5, -6, 2.4, 0, Math.PI * 2);
        ctx.arc(i * 5, 0, 2.4, 0, Math.PI * 2);
        ctx.arc(i * 5, 6, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#7fb069';
      ctx.beginPath();
      ctx.moveTo(-4, 14);
      ctx.lineTo(-12, 24);
      ctx.lineTo(0, 18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(p.x, p.y + bobY);
      ctx.rotate(Math.sin(p.bob * 0.7) * 0.4);
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e8a13c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(0, 16);
      ctx.stroke();
      ctx.restore();
    }
    void state;
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const age = (state.time - p.born) / p.life;
      ctx.globalAlpha = Math.max(0, 1 - age);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - age * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPopups(state) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px sans-serif';
    for (const p of state.popups) {
      const age = (state.time - p.born) / p.life;
      ctx.globalAlpha = Math.max(0, 1 - age);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 4;
      const y = p.y - age * 46;
      ctx.strokeText(p.text, p.x, y);
      ctx.fillText(p.text, p.x, y);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state, muted) {
    // Top bar: score, distance, hearts, stage.
    ctx.fillStyle = 'rgba(20,16,12,0.55)';
    ctx.beginPath();
    ctx.roundRect(16, 14, 560, 64, 12);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`SCORE ${Math.floor(state.score)}`, 34, 42);
    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(`${Math.floor(state.distance)} m  •  🌽 ${state.corn}  •  🪶 ${state.feathers}`, 34, 68);
    ctx.textAlign = 'right';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#fff';
    const stage = stageFor(state.distance);
    ctx.fillText(stage.name, 1264, 42);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(`BEST ${state.best}`, 1264, 68);
    // Hearts, top right under the stage name.
    for (let i = 0; i < 3; i++) {
      const x = 1180 + i * 32;
      const y = 100;
      ctx.fillStyle = i < state.hearts ? '#e63946' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(x, y + 8);
      ctx.bezierCurveTo(x - 12, y - 4, x - 6, y - 14, x, y - 6);
      ctx.bezierCurveTo(x + 6, y - 14, x + 12, y - 4, x, y + 8);
      ctx.fill();
    }
    // Escape progress: a thin bar to the woods, clear of the HUD panel.
    const progress = Math.min(1, state.distance / 1500);
    ctx.fillStyle = 'rgba(20,16,12,0.55)';
    ctx.beginPath();
    ctx.roundRect(16, 110, 300, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#7fb069';
    ctx.beginPath();
    ctx.roundRect(16, 110, 300 * progress, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 4;
    ctx.strokeText('ESCAPE → THE WOODS', 20, 104);
    ctx.fillText('ESCAPE → THE WOODS', 20, 104);
    ctx.textAlign = 'right';
    ctx.font = '16px sans-serif';
    ctx.fillStyle = muted ? '#ff9d5c' : 'rgba(255,255,255,0.75)';
    ctx.fillText(muted ? '🔇 MUTED (M)' : '🔊 SOUND ON (M)', 1264, 132);
    // Touch hints at the bottom corners.
    ctx.fillStyle = 'rgba(20,16,12,0.45)';
    ctx.beginPath();
    ctx.roundRect(16, VIEW.height - 58, 150, 42, 10);
    ctx.roundRect(VIEW.width - 166, VIEW.height - 58, 150, 42, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('◀ SLIDE', 91, VIEW.height - 31);
    ctx.fillText('JUMP ▶', VIEW.width - 91, VIEW.height - 31);
  }

  function drawBanner(state) {
    // The end panel already names the ending; never print it twice.
    if (!state.message || state.time > state.messageUntil || state.phase === 'over') return;
    const age = state.time - (state.messageUntil - 1.2);
    const alpha = Math.min(1, (state.messageUntil - state.time) / 0.4, 1);
    void age;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px sans-serif';
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 8;
    ctx.strokeText(state.message, VIEW.width / 2, 210);
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(state.message, VIEW.width / 2, 210);
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(24,16,10,0.82)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = '#e8a13c';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function drawTitle(state) {
    panel(290, 96, 700, 470);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('GOBBLE DASH', 640, 178);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('— Turkey Escape —', 640, 222);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText('Thanksgiving is coming. Tom the turkey is NOT on the menu.', 640, 268);
    ctx.fillText('Outrun the farmer, dodge the oven and the carving knife,', 640, 298);
    ctx.fillText('and reach the woods 1500 m away to escape!', 640, 328);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('SPACE / ↑ / TAP RIGHT  —  JUMP (twice for a double flap)', 640, 384);
    ctx.fillText('↓ / TAP LEFT  —  SLIDE     •     P  —  PAUSE     •     M  —  MUTE', 640, 414);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('▶  PRESS SPACE OR CLICK TO START  ◀', 640, 472);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = '18px sans-serif';
    ctx.fillText(`BEST SCORE: ${state.best}`, 640, 512);
    ctx.fillText('🌽 Corn +10   •   🪶 Golden feather +50   •   Near miss +25', 640, 540);
  }

  function drawPaused() {
    panel(440, 220, 400, 200);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('PAUSED', 640, 300);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText('P or click to keep running', 640, 348);
    ctx.fillText('R to restart the escape', 640, 380);
  }

  function drawOver(state) {
    const escaped = state.ending === 'escaped';
    panel(330, 120, 620, 440);
    ctx.textAlign = 'center';
    ctx.fillStyle = escaped ? '#7fb069' : '#ff6b5e';
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText(escaped ? 'ESCAPED!' : 'CAUGHT!', 640, 200);
    ctx.fillStyle = '#fff';
    ctx.font = '22px sans-serif';
    if (escaped) {
      ctx.fillText('Tom burst into the woods as the farmer', 640, 250);
      ctx.fillText('tripped over his own pumpkin. Thanksgiving', 640, 282);
      ctx.fillText('is saved — for this turkey, at least.', 640, 314);
    } else {
      ctx.fillText('The farmer finally got his hands on Tom…', 640, 250);
      ctx.fillText('…but a turkey that runs this fast deserves', 640, 282);
      ctx.fillText('a second chance. Run again!', 640, 314);
    }
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`SCORE ${Math.floor(state.score)}   •   ${Math.floor(state.distance)} m`, 640, 380);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText(`🌽 ${state.corn} corn   •   🪶 ${state.feathers} golden feathers`, 640, 418);
    ctx.fillText(`BEST ${state.best}`, 640, 448);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('▶  PRESS R OR CLICK TO RUN AGAIN  ◀', 640, 512);
  }

  function render(state, muted) {
    ctx.save();
    // Round joins: stroked banner and popup text has sharp glyph corners,
    // and a miter join throws long spikes off the tops of M, N and A.
    ctx.lineJoin = 'round';
    if (state.time < state.shakeUntil) {
      const p = state.shakePower;
      ctx.translate((Math.random() - 0.5) * p * 2, (Math.random() - 0.5) * p * 2);
    }
    drawSky(state);
    for (const o of state.obstacles) drawObstacle(o, state);
    for (const p of state.pickups) drawPickup(p, state);
    drawFarmer(state);
    if (state.phase === 'over' && state.ending === 'caught') {
      // The farmer has Tom by the legs: draw Tom upside down in his grip.
      ctx.save();
      ctx.translate(TURKEY_X + 34, GROUND_Y - 96);
      ctx.rotate(Math.PI);
      ctx.translate(-TURKEY_X, -(GROUND_Y - 40));
      drawTurkey(state);
      ctx.restore();
    } else {
      drawTurkey(state);
    }
    drawParticles(state);
    drawPopups(state);
    if (state.phase === 'play' || state.phase === 'paused') drawHud(state, muted);
    drawBanner(state);
    if (state.phase === 'title') drawTitle(state);
    if (state.phase === 'paused') drawPaused();
    if (state.phase === 'over') drawOver(state);
    ctx.restore();
  }

  return { render };
}
