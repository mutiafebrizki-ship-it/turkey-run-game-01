// Gobble Dash — Turkey Escape: the entry point. It wires the world, the
// renderer, the input and the sound together and runs the frame loop.
// A ?shot= query freezes one composed frame for the screenshots instead.

import { VIEW } from './config.js';
import { createWorld } from './world.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { applyShot, isFrozenShot } from './shots.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 20261127);
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

const frozen = applyShot(world, params) && isFrozenShot(params);

function announce() {
  const s = world.state;
  const phaseText = s.phase === 'title'
    ? 'Title screen. Press Space to start.'
    : s.phase === 'over'
      ? s.ending === 'escaped'
        ? `Escaped! Score ${Math.floor(s.score)}. Press R to run again.`
        : `Caught! Score ${Math.floor(s.score)}. Press R to run again.`
      : `Running. Score ${Math.floor(s.score)}, ${Math.floor(s.distance)} metres, ${s.hearts} hearts.`;
  statusLine.textContent = `Gobble Dash, Turkey Escape. ${phaseText}`;
}

function playCue(cue) {
  if (cue === 'jump') audio.jump();
  else if (cue === 'doubleJump') audio.doubleJump();
  else if (cue === 'slide') audio.slide();
  else if (cue === 'corn') audio.corn();
  else if (cue === 'feather') audio.feather();
  else if (cue === 'hit') audio.hit();
  else if (cue === 'nearMiss') audio.nearMiss();
  else if (cue === 'escaped') audio.escaped();
}

// Turn raw actions into game commands. Actions that change the phase
// (starting, restarting, pausing) are consumed here; only jump and slide
// during play are handed to the simulation — otherwise the Space that
// starts a run would also make Tom hop on the very first frame.
function handleActions(actions) {
  const s = world.state;
  const sim = [];
  for (const action of actions) {
    if (action === 'mute') {
      audio.toggleMute();
    } else if (action === 'pause') {
      // One branch per phase: a press toggles exactly once.
      if (s.phase === 'play') {
        s.phase = 'paused';
        audio.click();
      } else if (s.phase === 'paused') {
        s.phase = 'play';
        audio.click();
      }
    } else if (action === 'restart') {
      if (s.phase !== 'title') {
        audio.unlock();
        audio.click();
        world.startRun();
      }
    } else if (action === 'jump') {
      if (s.phase === 'title' || s.phase === 'over') {
        audio.unlock();
        audio.click();
        world.startRun();
      } else if (s.phase === 'play') {
        sim.push('jump');
      }
    } else if (action === 'slide') {
      if (s.phase === 'play') sim.push('slide');
    }
  }
  return sim;
}

// Clicking the canvas starts the game on the title / end screens and
// resumes it when paused. Mid-run a click does nothing: on touch screens
// a tap is a jump, and pausing under the player's finger would be cruel.
canvas.addEventListener('click', () => {
  const s = world.state;
  audio.unlock();
  if (s.phase === 'title' || s.phase === 'over') {
    audio.click();
    world.startRun();
  } else if (s.phase === 'paused') {
    s.phase = 'play';
    audio.click();
  }
});

let last = performance.now();
let announcedPhase = '';

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const actions = input.drain();
  const simActions = handleActions(actions);
  const cues = world.update(dt, simActions);
  for (const cue of cues) playCue(cue);
  if (world.state.phase === 'over' && announcedPhase !== 'over') {
    if (world.state.ending === 'caught') audio.caught();
  }
  renderer.render(world.state, audio.isMuted());
  if (world.state.phase !== announcedPhase) {
    announcedPhase = world.state.phase;
    announce();
  }
  if (!frozen) requestAnimationFrame(frame);
}

// A frozen screenshot scene renders exactly one frame and stops.
renderer.render(world.state, audio.isMuted());
announce();
if (!frozen) requestAnimationFrame(frame);

// Exposed for the automated playtest: the live state, nothing more.
window.__gobble = {
  get state() {
    return world.state;
  },
  start: () => world.startRun(),
};
