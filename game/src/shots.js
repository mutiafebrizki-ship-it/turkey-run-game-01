// Deterministic screenshot scenes for Gobble Dash. With ?shot=<name>&seed=N
// the game freezes on one composed frame instead of playing, so the four
// screenshots are the same on every machine, every run.
//
//   start  — the title screen over the farmyard at dawn
//   play   — mid-run in the barn-road stretch: HUD, corn, a fence and the
//            farmer closing in behind Tom
//   moment — the near-miss: Tom mid-jump over a blazing oven while a
//            carving knife drops, the farmer a whisker behind
//   end    — the caught screen after the farmer finally grabs Tom
//
// Without a ?shot= parameter the game plays normally.

import { GROUND_Y, TURKEY_X, RUN } from './config.js';
import { makeRng, range } from './random.js';

function baseRun(world, { distance, score, corn, hearts, time }) {
  world.freezeForShot((state) => {
    state.phase = 'play';
    state.distance = distance;
    state.score = score;
    state.corn = corn;
    state.hearts = hearts;
    state.time = time;
    state.speed = 420;
    state.best = 1240;
    state.farmerGap = 150;
    state.turkey.runPhase = 1.2;
    state.turkey.y = GROUND_Y;
  });
}

function place(world, obstacles, pickups) {
  world.freezeForShot((state) => {
    state.obstacles = obstacles;
    state.pickups = pickups;
  });
}

export function applyShot(world, params) {
  const shot = params.get('shot');
  if (!shot) return false;
  const seed = Number(params.get('seed') || 7);
  const rng = makeRng(seed);

  if (shot === 'start') {
    world.freezeForShot((state) => {
      state.phase = 'title';
      state.distance = 0;
      state.time = 0.6;
      state.best = 1240;
      state.turkey.runPhase = 0.8;
    });
    return true;
  }

  if (shot === 'play') {
    baseRun(world, { distance: 612, score: 847, corn: 9, hearts: 3, time: 12.4 });
    place(world, [
      { kind: 'fence', x: 620, w: 26, h: 74, scored: false, passed: false, wobble: 0, fallT: -1, fallFrom: 0 },
      { kind: 'hay', x: 940, w: 62, h: 58, scored: false, passed: false, wobble: 0, fallT: -1, fallFrom: 0 },
      { kind: 'pumpkin', x: 1150, w: 52, h: 40, scored: false, passed: false, wobble: 0, fallT: -1, fallFrom: 0 },
    ], [
      { kind: 'corn', x: 480, y: GROUND_Y - 120, taken: false, bob: 0.4 },
      { kind: 'corn', x: 524, y: GROUND_Y - 120, taken: false, bob: 1.1 },
      { kind: 'corn', x: 568, y: GROUND_Y - 120, taken: false, bob: 1.9 },
      { kind: 'feather', x: 820, y: GROUND_Y - 150, taken: false, bob: 0.7 },
    ]);
    world.freezeForShot((state, fx) => {
      fx.showMessage('RUN, TOM, RUN!', 99);
      state.messageUntil = 99;
      state.particles.push({
        x: TURKEY_X - 20, y: GROUND_Y + 2, vx: -60, vy: -30,
        born: 12.2, life: 0.6, size: 7, color: '#d9c39a', gravity: -40,
      });
    });
    void rng;
    return true;
  }

  if (shot === 'moment') {
    baseRun(world, { distance: 1187, score: 1632, corn: 17, hearts: 2, time: 24.8 });
    world.freezeForShot((state) => {
      state.turkey.y = GROUND_Y - 185;
      state.turkey.vy = -320;
      state.turkey.airborne = true;
      state.turkey.jumps = 1;
      state.farmerGap = 78;
      state.invincibleUntil = 26.4;
      state.shakeUntil = 0;
      // Keep the barn and trees out of the middle so the oven reads clean.
      state.barns = [
        { x: 1150, kind: 'barn' },
        { x: 120, kind: 'tree' },
        { x: 2100, kind: 'barn' },
      ];
    });
    place(world, [
      { kind: 'oven', x: 440, w: 84, h: 128, scored: false, passed: false, wobble: 0, fallT: -1, fallFrom: 0 },
      { kind: 'knife', x: 650, w: 18, h: 96, scored: false, passed: false, wobble: 0, fallT: 0.45, fallFrom: -140, y: GROUND_Y - 96 - 220 },
      { kind: 'pumpkin', x: 1020, w: 52, h: 40, scored: false, passed: false, wobble: 0, fallT: -1, fallFrom: 0 },
    ], [
      { kind: 'corn', x: 800, y: GROUND_Y - 120, taken: false, bob: 0.2 },
      { kind: 'corn', x: 844, y: GROUND_Y - 120, taken: false, bob: 1.4 },
    ]);
    world.freezeForShot((state, fx) => {
      fx.addPopup(TURKEY_X + 40, GROUND_Y - 260, 'NEAR MISS +25', '#ffd94d');
      state.popups[0].born = 24.6;
      fx.showMessage('THE KITCHEN!', 99);
      state.messageUntil = 99;
      fx.burst(TURKEY_X, GROUND_Y - 190, '#fff', 8, 200);
      for (const p of state.particles) p.born = 24.6;
    });
    void rng;
    return true;
  }

  if (shot === 'end') {
    baseRun(world, { distance: 743, score: 912, corn: 11, hearts: 0, time: 15.9 });
    world.freezeForShot((state) => {
      state.phase = 'over';
      state.ending = 'caught';
      state.farmerGap = 46;
      state.best = 1240;
      state.turkey.y = GROUND_Y;
    });
    place(world, [
      { kind: 'hay', x: 980, w: 62, h: 58, scored: false, passed: false, wobble: 0, fallT: -1, fallFrom: 0 },
    ], []);
    return true;
  }

  return false;
}

// The screenshot scenes never advance: one frame, frozen, is the shot.
export function isFrozenShot(params) {
  return params.has('shot');
}

export { range };
