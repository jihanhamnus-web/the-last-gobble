// Entry module for The Last Gobble: wires fixed-step simulation, audio, input, and canvas renderer.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld,
  EVENT_HIT,
  EVENT_CAUGHT,
  EVENT_ESCAPED,
  EVENT_JUMP,
  EVENT_LAND,
  EVENT_ACORN,
  EVENT_POWER,
  EVENT_DASH,
  EVENT_LUNGE,
  EVENT_ZONE,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_DASH, ACTION_RESTART, createInput } from './input.js';
import {
  createRenderer,
  SCREEN_TITLE,
  SCREEN_PLAY,
  SCREEN_PAUSED,
  SCREEN_CAUGHT,
  SCREEN_ESCAPED,
} from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

const MAX_DT = 0.25;

const query = new URLSearchParams(window.location.search);
const shotName = query.get('shot');
const rawSeed = Number.parseInt(query.get('seed') ?? '', 10);
const seed = Number.isInteger(rawSeed) ? rawSeed : 7;

const canvasEl = document.getElementById('game');
const statusEl = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvasEl);
const audio = createAudio();
const isShotMode = shotName !== null;

function loadBestScore() {
  if (isShotMode) return 0;
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function storeBestScore(score) {
  if (isShotMode) return;
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Ignore storage denial in private browsing contexts.
  }
}

async function renderShotScene(name) {
  window.__world = world;
  try {
    await document.fonts.ready;
  } catch {
    // Continue with fallback font metrics if font readiness rejects.
  }
  const staged = stageShot(name, world);
  for (let i = 0; i < 45; i += 1) {
    world.state.particles.update(STEP, world.state.camX);
  }
  let frameCount = 0;
  function tickPaint() {
    renderer.draw(world.state, staged.screen, staged.best);
    frameCount += 1;
    if (frameCount < 3) {
      requestAnimationFrame(tickPaint);
    } else {
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(tickPaint);
}

function startLiveLoop() {
  const input = createInput(canvasEl);
  let activeScreen = SCREEN_TITLE;
  let bestScore = loadBestScore();
  let acc = 0;
  let prevTime = performance.now();
  let wasGliding = false;

  function setStatus(msg) {
    statusEl.textContent = msg;
  }

  function beginRun() {
    world.reset();
    acc = 0;
    wasGliding = false;
    activeScreen = SCREEN_PLAY;
    audio.gobble();
    setStatus('Running! Reach the Freedom Gate. Arrow keys steer, Space jumps, Down ducks, Shift dashes.');
  }

  function finishRun() {
    activeScreen = world.state.over === 'escaped' ? SCREEN_ESCAPED : SCREEN_CAUGHT;
    if (world.state.score > bestScore) {
      bestScore = world.state.score;
      storeBestScore(bestScore);
    }
    const summary = activeScreen === SCREEN_ESCAPED
      ? `Escaped! Score ${world.state.score}.`
      : `Caught. Score ${world.state.score}. Best ${bestScore}.`;
    setStatus(summary);
  }

  function triggerSfx(flags) {
    if (flags & EVENT_JUMP) audio.jump();
    if (flags & EVENT_LAND) audio.land();
    if (flags & EVENT_DASH) {
      audio.dash();
      audio.gobble();
    }
    if (flags & EVENT_ACORN) audio.chime(world.state.combo);
    if (flags & EVENT_POWER) audio.power();
    if (flags & EVENT_HIT) audio.hit();
    if (flags & EVENT_LUNGE) audio.lunge();
    if (flags & EVENT_ZONE) audio.zone();
    if (flags & EVENT_CAUGHT) audio.caught();
    if (flags & EVENT_ESCAPED) audio.fanfare();
  }

  function processStep() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      audio.resume();
      audio.ui();
      if (activeScreen === SCREEN_TITLE || activeScreen === SCREEN_CAUGHT || activeScreen === SCREEN_ESCAPED) {
        beginRun();
        return;
      }
    }
    if ((actions & ACTION_RESTART) && activeScreen !== SCREEN_TITLE && activeScreen !== SCREEN_PLAY) {
      audio.resume();
      beginRun();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (activeScreen === SCREEN_PLAY) {
        activeScreen = SCREEN_PAUSED;
        setStatus('Paused.');
      } else if (activeScreen === SCREEN_PAUSED) {
        activeScreen = SCREEN_PLAY;
        setStatus('Playing.');
      }
    }

    if (activeScreen !== SCREEN_PLAY) return;

    const ctl = {
      move: input.move(),
      jump: (actions & ACTION_CONFIRM) !== 0,
      jumpHeld: input.jumpHeld(),
      down: input.downHeld(),
      dash: (actions & ACTION_DASH) !== 0,
    };
    const flags = world.step(STEP, ctl, false);
    if (world.state.player.gliding && !wasGliding) audio.flap();
    wasGliding = world.state.player.gliding;
    triggerSfx(flags);
    if (flags & (EVENT_CAUGHT | EVENT_ESCAPED)) {
      finishRun();
    }
    audio.setDanger(world.state.farmer.gap < 150 && activeScreen === SCREEN_PLAY);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    acc += Math.min((now - prevTime) / 1000, MAX_DT);
    prevTime = now;

    if (activeScreen === SCREEN_TITLE) {
      const idle = { move: 0, jump: false, jumpHeld: false, down: false, dash: false };
      while (acc >= STEP) {
        world.step(STEP, idle, true);
        acc -= STEP;
      }
    } else if (activeScreen === SCREEN_PLAY) {
      while (acc >= STEP) {
        processStep();
        acc -= STEP;
      }
      audio.update(world.state.zoneIndex);
    } else {
      acc = 0;
    }

    renderer.draw(world.state, activeScreen, bestScore);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && activeScreen === SCREEN_PLAY) {
      activeScreen = SCREEN_PAUSED;
      setStatus('Paused.');
    }
  });

  requestAnimationFrame(loop);
}

if (isShotMode) renderShotScene(shotName);
else startLiveLoop();
