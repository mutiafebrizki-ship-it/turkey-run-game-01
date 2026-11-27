// Gobble Dash — Turkey Escape: every tunable number lives here so the
// rest of the game never hard-codes a speed, a size or a score value.

export const VIEW = { width: 1280, height: 720 };
export const GROUND_Y = 596; // y of the dirt the turkey runs on
export const TURKEY_X = 250; // the turkey's fixed screen x while running

export const PHYSICS = {
  gravity: 2600, // px per second squared, pulls the turkey back down
  jumpVelocity: -880, // px/s at take-off
  doubleJumpVelocity: -760, // a second flap while airborne
  slideTime: 0.55, // seconds a slide lasts
  runBobHz: 11, // leg-pump frequency while running
};

export const RUN = {
  startSpeed: 330, // px/s of world scrolling at the farm gate
  maxSpeed: 640, // px/s once the kitchen is in full swing
  speedRampMeters: 1500, // distance over which speed ramps up
  escapeMeters: 1500, // reach the woods and Tom is free
  startHearts: 3,
  invincibleSeconds: 1.6, // grace after a hit, with flashing
};

export const SCORE = {
  meter: 1, // one point per metre run
  corn: 10,
  goldenFeather: 50,
  nearMiss: 25, // clearing an obstacle by a whisker
};

// The three stretches of the escape, each with its own scenery,
// its own dangers and its own slice of the sky.
export const STAGES = [
  {
    name: 'FARMYARD',
    from: 0,
    to: 450,
    skyTop: '#7ec8f2',
    skyMid: '#bfe6f7',
    skyBot: '#ffe9b0',
    sun: '#fff3b0',
    ground: '#c98f4e',
    grass: '#7fb069',
    obstacles: ['fence', 'hay', 'pumpkin', 'scarecrow'],
  },
  {
    name: 'OLD BARN ROAD',
    from: 450,
    to: 950,
    skyTop: '#f2a65e',
    skyMid: '#f7c873',
    skyBot: '#ffd9a0',
    sun: '#ffdf80',
    ground: '#b57a3e',
    grass: '#a8a04a',
    obstacles: ['fence', 'hay', 'pumpkin', 'puddle', 'netfarmer'],
  },
  {
    name: 'THE KITCHEN',
    from: 950,
    to: 1500,
    skyTop: '#5b4a8a',
    skyMid: '#c96f4a',
    skyBot: '#f2a65e',
    sun: '#ff9d5c',
    ground: '#8a5a34',
    grass: '#7a5a3a',
    obstacles: ['oven', 'knife', 'pumpkin', 'puddle', 'netfarmer', 'fence'],
  },
];

// Spawn pacing: seconds between obstacle waves, shrinking as the run goes on.
export const SPAWN = { firstGap: 1.15, minGap: 0.62, gapShrinkPerMeter: 0.00042 };

// How far ahead of the turkey the farmer runs when things go wrong:
// every hit drags him this much closer, a clean stretch pushes him back.
export const FARMER = {
  restGap: 210, // px behind the turkey on a good day
  catchGap: 46, // px behind when his hand is on Tom's tail
  hitApproach: 58, // px closer per hit taken
  recoverPerSecond: 26, // px he falls back while Tom runs clean
};

export const KEYS = {
  jump: ['Space', 'ArrowUp', 'KeyW'],
  slide: ['ArrowDown', 'KeyS'],
  pause: ['KeyP', 'Escape'],
  mute: ['KeyM'],
  restart: ['KeyR', 'Enter'],
};
