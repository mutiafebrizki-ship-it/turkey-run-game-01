// Gobble Dash — Turkey Escape: the simulation. The world owns the turkey,
// the farmer on his heels, every obstacle and corn kernel, and the score.
// Rendering only reads this state; it never changes it.

import { GROUND_Y, TURKEY_X, PHYSICS, RUN, SCORE, STAGES, SPAWN, FARMER } from './config.js';
import { makeRng, pick, range, chance } from './random.js';

// Hitbox sizes per obstacle kind: width, height, and whether sliding
// under it is the way past (low ceilings) or jumping over it.
const OBSTACLES = {
  fence: { w: 26, h: 74, slideUnder: false, score: 15 },
  hay: { w: 62, h: 58, slideUnder: false, score: 15 },
  pumpkin: { w: 52, h: 40, slideUnder: false, score: 10 },
  scarecrow: { w: 44, h: 118, slideUnder: false, score: 20 },
  puddle: { w: 96, h: 16, slideUnder: false, score: 10 },
  oven: { w: 84, h: 128, slideUnder: false, score: 25 },
  knife: { w: 18, h: 96, slideUnder: false, score: 25 },
  netfarmer: { w: 56, h: 122, slideUnder: false, score: 30 },
};

function stageFor(meters) {
  for (const stage of STAGES) {
    if (meters < stage.to) return stage;
  }
  return STAGES[STAGES.length - 1];
}

function readBest() {
  try {
    return Number(window.localStorage.getItem('gobble-dash-best') || 0) || 0;
  } catch {
    return 0;
  }
}

function writeBest(score) {
  try {
    window.localStorage.setItem('gobble-dash-best', String(score));
  } catch {
    // A browser that refuses storage still plays fine.
  }
}

export function createWorld(seed = 20261127) {
  const rng = makeRng(seed);
  const state = {
    phase: 'title', // title | play | paused | over
    ending: null, // 'caught' | 'escaped' once the run ends
    time: 0,
    distance: 0, // metres run
    score: 0,
    corn: 0,
    feathers: 0,
    hearts: RUN.startHearts,
    best: readBest(),
    speed: RUN.startSpeed,
    spawnTimer: SPAWN.firstGap,
    invincibleUntil: 0,
    shakeUntil: 0,
    shakePower: 0,
    farmerGap: FARMER.restGap,
    turkey: {
      y: GROUND_Y,
      vy: 0,
      airborne: false,
      jumps: 0,
      sliding: false,
      slideUntil: 0,
      squash: 0, // 1 right after landing, decays to 0
      runPhase: 0,
    },
    obstacles: [],
    pickups: [],
    particles: [],
    popups: [],
    clouds: [],
    hills: [],
    barns: [],
    message: null, // banner text with a lifetime, e.g. "SPOTTED!"
    messageUntil: 0,
  };

  // A few drifting clouds and distant hills, placed once and recycled.
  for (let i = 0; i < 7; i++) {
    state.clouds.push({ x: range(rng, 0, 1280), y: range(rng, 40, 220), scale: range(rng, 0.6, 1.4), speed: range(rng, 6, 16) });
  }
  for (let i = 0; i < 5; i++) {
    state.hills.push({ x: i * 320 + range(rng, -40, 40), h: range(rng, 90, 170) });
  }
  for (let i = 0; i < 3; i++) {
    state.barns.push({ x: 500 + i * 900 + range(rng, -80, 80), kind: i % 2 === 0 ? 'barn' : 'tree' });
  }

  function showMessage(text, seconds) {
    state.message = text;
    state.messageUntil = state.time + seconds;
  }

  function addPopup(x, y, text, color = '#fff') {
    state.popups.push({ x, y, text, color, born: state.time, life: 0.9 });
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const angle = rng() * Math.PI * 2;
      const v = range(rng, speed * 0.3, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 60,
        born: state.time,
        life: range(rng, 0.4, 0.9),
        size: range(rng, 3, 8),
        color,
        gravity: 500,
      });
    }
  }

  function dust() {
    state.particles.push({
      x: TURKEY_X - 18 + range(rng, -6, 6),
      y: GROUND_Y + 2,
      vx: range(rng, -90, -30),
      vy: range(rng, -50, -10),
      born: state.time,
      life: range(rng, 0.3, 0.6),
      size: range(rng, 4, 9),
      color: '#d9c39a',
      gravity: -40,
    });
  }

  function spawnObstacle() {
    const stage = stageFor(state.distance);
    const kind = pick(rng, stage.obstacles);
    const def = OBSTACLES[kind];
    const obstacle = {
      kind,
      x: 1280 + 60,
      w: def.w,
      h: def.h,
      scored: false,
      passed: false,
      wobble: rng() * Math.PI * 2, // the net farmer sways as he runs
      fallT: kind === 'knife' ? 0 : -1, // knives drop from the sky
      fallFrom: 0,
    };
    if (kind === 'knife') {
      obstacle.fallT = 0;
      obstacle.fallFrom = -140;
      obstacle.y = -140;
    }
    state.obstacles.push(obstacle);
    // Corn trails invite a jump or a slide over the danger ahead.
    if (chance(rng, 0.55)) {
      const n = 3;
      const baseX = obstacle.x + def.w / 2 + (kind === 'puddle' ? 0 : 90);
      for (let i = 0; i < n; i++) {
        state.pickups.push({
          kind: chance(rng, 0.12) ? 'feather' : 'corn',
          x: baseX + i * 44,
          y: kind === 'puddle' ? GROUND_Y - 26 : GROUND_Y - 120,
          taken: false,
          bob: rng() * Math.PI * 2,
        });
      }
    }
  }

  function turkeyBox() {
    const t = state.turkey;
    const height = t.sliding ? 44 : 72;
    const width = t.sliding ? 78 : 56;
    return { x: TURKEY_X - width / 2, y: t.y - height, w: width, h: height };
  }

  function obstacleBox(o) {
    const top = o.kind === 'knife' && o.fallT >= 0 ? o.y : GROUND_Y - o.h;
    return { x: o.x - o.w / 2, y: top, w: o.w, h: o.kind === 'knife' && o.fallT >= 0 ? o.h : o.h };
  }

  function overlaps(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function takeHit(obstacle) {
    if (state.time < state.invincibleUntil) return;
    state.hearts -= 1;
    state.invincibleUntil = state.time + RUN.invincibleSeconds;
    state.shakeUntil = state.time + 0.35;
    state.shakePower = 9;
    state.farmerGap = Math.max(FARMER.catchGap, state.farmerGap - FARMER.hitApproach);
    burst(TURKEY_X, state.turkey.y - 40, '#fff', 14, 260);
    burst(TURKEY_X, state.turkey.y - 40, '#8a5a2b', 8, 180);
    showMessage(state.hearts > 0 ? 'OUCH! THE FARMER IS CLOSING IN!' : 'CAUGHT!', 1.2);
    if (obstacle) obstacle.passed = true;
    if (state.hearts <= 0) endRun('caught');
  }

  function endRun(ending) {
    state.phase = 'over';
    state.ending = ending;
    if (state.score > state.best) {
      state.best = state.score;
      writeBest(state.score);
    }
    showMessage(ending === 'escaped' ? 'ESCAPED!' : 'CAUGHT!', 3);
  }

  function startRun() {
    state.phase = 'play';
    state.ending = null;
    state.time = 0;
    state.distance = 0;
    state.score = 0;
    state.corn = 0;
    state.feathers = 0;
    state.hearts = RUN.startHearts;
    state.speed = RUN.startSpeed;
    state.spawnTimer = SPAWN.firstGap;
    state.invincibleUntil = 0;
    state.farmerGap = FARMER.restGap;
    state.obstacles = [];
    state.pickups = [];
    state.particles = [];
    state.popups = [];
    state.turkey.y = GROUND_Y;
    state.turkey.vy = 0;
    state.turkey.airborne = false;
    state.turkey.jumps = 0;
    state.turkey.sliding = false;
    showMessage('RUN, TOM, RUN!', 1.4);
  }

  // One simulation step. Returns sound cues for the audio module.
  function update(dt, actions) {
    const cues = [];
    state.time += dt;

    // The banner and the popups age even on the title screen.
    state.popups = state.popups.filter((p) => state.time - p.born < p.life);
    state.particles = state.particles.filter((p) => state.time - p.born < p.life);
    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
    }
    for (const c of state.clouds) {
      c.x -= c.speed * dt;
      if (c.x < -160) { c.x = 1280 + 40; c.y = range(rng, 40, 220); }
    }

    if (state.phase === 'title') {
      state.turkey.runPhase += dt * PHYSICS.runBobHz;
      return cues;
    }
    if (state.phase === 'paused') return cues;
    if (state.phase === 'over') {
      // The farmer drags Tom off-screen, or Tom celebrates in the woods.
      return cues;
    }

    // --- actions ---
    const t = state.turkey;
    for (const action of actions) {
      if (action === 'jump') {
        if (!t.airborne) {
          t.vy = PHYSICS.jumpVelocity;
          t.airborne = true;
          t.jumps = 1;
          cues.push('jump');
        } else if (t.jumps < 2) {
          t.vy = PHYSICS.doubleJumpVelocity;
          t.jumps = 2;
          cues.push('doubleJump');
          burst(TURKEY_X, t.y - 10, '#fff', 6, 120);
        }
      } else if (action === 'slide') {
        if (!t.airborne) {
          t.sliding = true;
          t.slideUntil = state.time + PHYSICS.slideTime;
          cues.push('slide');
          dust();
        }
      } else if (action === 'pause') {
        state.phase = 'paused';
        cues.push('click');
      }
    }

    // --- turkey physics ---
    if (t.airborne) {
      t.vy += PHYSICS.gravity * dt;
      t.y += t.vy * dt;
      if (t.y >= GROUND_Y) {
        t.y = GROUND_Y;
        t.vy = 0;
        t.airborne = false;
        t.jumps = 0;
        t.squash = 1;
        dust();
        dust();
      }
    } else {
      t.runPhase += dt * PHYSICS.runBobHz;
      if (state.time % 0.22 < dt) dust();
    }
    if (t.sliding && state.time >= t.slideUntil) t.sliding = false;
    t.squash = Math.max(0, t.squash - dt * 4);

    // --- speed and distance ---
    const ramp = Math.min(1, state.distance / RUN.speedRampMeters);
    state.speed = RUN.startSpeed + (RUN.maxSpeed - RUN.startSpeed) * ramp;
    const step = state.speed * dt;
    state.distance += step / 48; // 48 px on screen is about a metre
    state.score += step / 48; // fractional until displayed, so slow frames count

    // The farmer falls back while Tom runs clean, closes in after a hit.
    state.farmerGap = Math.min(FARMER.restGap, state.farmerGap + FARMER.recoverPerSecond * dt);

    // --- spawning ---
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnObstacle();
      const gap = Math.max(SPAWN.minGap, 1.15 - state.distance * SPAWN.gapShrinkPerMeter);
      state.spawnTimer = gap * range(rng, 0.85, 1.25);
    }

    // --- obstacles move, fall, and get passed or hit ---
    const box = turkeyBox();
    for (const o of state.obstacles) {
      o.x -= step;
      if (o.kind === 'knife' && o.fallT >= 0) {
        o.fallT += dt * 2.2;
        o.y = o.fallFrom + (GROUND_Y - o.h - o.fallFrom) * Math.min(1, o.fallT * o.fallT);
        if (o.fallT >= 1) o.fallT = -1;
      }
      if (o.kind === 'netfarmer') o.wobble += dt * 6;
      if (!o.passed && o.x + o.w / 2 < TURKEY_X - 30) {
        o.passed = true;
        const near = Math.abs(o.x - TURKEY_X) < 120;
        state.score += OBSTACLES[o.kind].score;
        if (near && state.time >= state.invincibleUntil) {
          state.score += SCORE.nearMiss;
          addPopup(TURKEY_X + 30, box.y - 20, `NEAR MISS +${SCORE.nearMiss}`, '#ffd94d');
          cues.push('nearMiss');
        }
      }
      if (!o.scored && state.time >= state.invincibleUntil && overlaps(box, obstacleBox(o))) {
        o.scored = true;
        takeHit(o);
        cues.push('hit');
      }
    }
    state.obstacles = state.obstacles.filter((o) => o.x > -160);

    // --- pickups ---
    for (const p of state.pickups) {
      p.x -= step;
      p.bob += dt * 5;
      if (!p.taken && overlaps(box, { x: p.x - 18, y: p.y - 18, w: 36, h: 36 })) {
        p.taken = true;
        if (p.kind === 'corn') {
          state.corn += 1;
          state.score += SCORE.corn;
          addPopup(p.x, p.y - 24, `+${SCORE.corn}`, '#ffd94d');
          cues.push('corn');
        } else {
          state.feathers += 1;
          state.score += SCORE.goldenFeather;
          addPopup(p.x, p.y - 24, `GOLDEN FEATHER +${SCORE.goldenFeather}`, '#ffe9a8');
          burst(p.x, p.y, '#ffd94d', 10, 160);
          cues.push('feather');
        }
      }
    }
    state.pickups = state.pickups.filter((p) => !p.taken && p.x > -60);

    // --- escape? ---
    if (state.distance >= RUN.escapeMeters) {
      endRun('escaped');
      cues.push('escaped');
    }
    return cues;
  }

  return {
    state,
    stageFor,
    startRun,
    update,
    endRun,
    showMessage,
    addPopup,
    takeHit,
    turkeyBox,
    // Hooks the screenshot scenes use to freeze a moment in time.
    freezeForShot(setup) {
      setup(state, { burst, addPopup, showMessage, rng });
    },
  };
}
