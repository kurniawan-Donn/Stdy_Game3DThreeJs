// Konteks game lengkap untuk uji headless: dibangun seperti init() di
// js/main.js (tanpa renderer WebGL & lobi), dengan satu langkah frame yang
// meniru gameFrame() di main.js (urutan update sama). UI yang butuh layar
// (efek layar, teks melayang, indikator, menu) diganti tiruan yang mencatat.
//
//   const g = await createGame();     // Level 1 dimuat, flow = 'playing'
//   g.play('deadline')                // muat level menurut key / indeks
//   g.step() / g.run(detik, berhentiJika?)
//   g.park(x, y, z), g.hide(), g.press('jump'), g.hold({ forward: true })
//   g.sounds / g.heard('caught') / g.floats / g.fx / g.results
import * as THREE from 'three';
import { STAMINA, COMBO, CONTROLS } from '../../js/config.js';
import { createState } from '../../js/core/state.js';
import { updateCamera, createCameraShake, createCameraRig } from '../../js/core/camera.js';
import { updateCameraOcclusion } from '../../js/systems/cameraOcclusion.js';
import { setupLights } from '../../js/world/lighting.js';
import { createLivingRoom } from '../../js/world/room.js';
import { createFurniture } from '../../js/world/furniture.js';
import { createDust, updateDust } from '../../js/world/dust.js';
import { createCat, updateCat } from '../../js/entities/cat.js';
import { createFishPickup, updateFish } from '../../js/entities/fish.js';
import { updateObstacles } from '../../js/entities/vacuum.js';
import { createParticleSystem, updateParticles } from '../../js/entities/particles.js';
import { createMischiefSystem, updateMischief } from '../../js/entities/mischief/index.js';
import { updateHideBoxes } from '../../js/entities/hideBox.js';
import { updateYarnBalls } from '../../js/entities/yarn.js';
import { createCatnip, updateCatnip } from '../../js/entities/catnip.js';
import { registerCatInteractions } from '../../js/entities/catBehavior.js';
import { hideStatus } from '../../js/systems/hiding.js';
import { onFishEaten } from '../../js/systems/progression.js';
import { createNoiseSystem, updateNoise, onNoise } from '../../js/systems/noise.js';
import { createStamina, isExhausted } from '../../js/systems/stamina.js';
import { createMeow, updateMeow } from '../../js/systems/meow.js';
import { createInteractionSystem, updateInteraction } from '../../js/systems/interaction.js';
import { createPhysicsWorld, updatePhysics } from '../../js/systems/physics.js';
import { comboTimeLeft } from '../../js/systems/chaos.js';
import { updateLevelTimer } from '../../js/systems/level.js';
import { createNavGrid } from '../../js/systems/navGrid.js';
import { createCapture, updateCapture } from '../../js/systems/capture.js';
import { createOwner, updateOwner, ownerHearNoise } from '../../js/entities/owner/index.js';
import { createGuest, updateGuest, guestHearNoise } from '../../js/entities/guest/index.js';
import { updateVisit } from '../../js/systems/visit.js';
import { createDoor, updateDoor, createBasket, createDarkZones, isInDarkZone, createDarkTint, updateDarkTint, createFrontDoor } from '../../js/world/house.js';
import { createHud } from '../../js/ui/hud.js';
import { defaultSave } from '../../js/core/save.js';
import { applySettings, updateAutoQuality } from '../../js/core/settings.js';
import { createFlow, finishTutorial } from '../../js/core/gameFlow.js';
import { updateTutorial } from '../../js/systems/tutorial.js';
import { updateWeather } from '../../js/systems/weather.js';
import { updateFootprints } from '../../js/entities/footprints.js';
import { updateNight } from '../../js/systems/night.js';
import { updateFlashlight } from '../../js/entities/flashlight.js';
import { loadLevel } from '../../js/systems/levelManager.js';
import { updateCleaning } from '../../js/systems/cleaning.js';
import { updateSunday } from '../../js/world/sunday.js';
import { updateSoundscape } from '../../js/systems/soundscape.js';
import { LEVELS, TUTORIAL_INDEX } from '../../js/levels/index.js';
import { seed } from './random.mjs';

// Audio tiruan: mencatat semua bunyi (nama + posisi) dan loop
function fakeAudio(log) {
  return {
    play: (n, pos) => log.push({ n, pos: pos || null }),
    playJump: () => log.push({ n: 'jump', pos: null }),
    playPant: () => log.push({ n: 'pant', pos: null }),
    playMeow: () => log.push({ n: 'meow', pos: null }),
    loop(n, level, pos) {
      this.loops[n] = { level, pos: pos || null };
    },
    loops: {},
    setListener(x, z, yaw) {
      this.listener = { x, z, yaw };
    },
    listener: null,
    ensure() {},
    rain() {},
    murmur() {},
    thunder: () => log.push({ n: 'thunder', pos: null }),
    music() {},
    setMusic() {},
    setVolume(v) {
      this.volume = v;
    },
    setMix(m) {
      this.mix = m;
    },
    info: () => ({ state: 'test', tracks: {}, loops: [], listener: null })
  };
}

function hideIcon(ctx) {
  if (hideStatus(ctx).hidden) return 'closed';
  const o = ctx.owner;
  if (!o || o.away || !o.seen) return '';
  return o.sense.visibility < 1 ? 'half' : 'open';
}

function updateDarkness(ctx, dt) {
  const cp = ctx.cat.mesh.position;
  const flashing = ctx.weather && ctx.weather.flashT > 0;
  const catDark = !flashing && isInDarkZone(cp.x, cp.z);
  updateDarkTint(ctx.darkTint.cat, catDark, dt);
  const op = ctx.owner.mesh.position;
  updateDarkTint(ctx.darkTint.owner, !flashing && isInDarkZone(op.x, op.z), dt);
  ctx.hud.setDarkZone(catDark);
}

// Satu frame permainan, sama dengan gameFrame() di js/main.js
export function frame(ctx, dt) {
  const capturing = ctx.capture.active;
  const wdt = dt * ctx.capture.timeScale;
  if (!ctx.state.isGameOver) {
    if (capturing) {
      updateCapture(ctx, dt);
      updateOwner(ctx, wdt);
      updateGuest(ctx, wdt);
      updateMischief(ctx, wdt);
      updateCleaning(ctx);
      updateObstacles(ctx, wdt);
      updateHideBoxes(ctx);
    } else {
      ctx.time += dt;
      if ((ctx.night && ctx.night.dawn) || (ctx.visit && ctx.visit.outro)) {
        ctx.input.keys = {};
        ctx.input.pressed = {};
      }
      updateCat(ctx, dt);
      updateMeow(ctx, dt);
      updateInteraction(ctx, dt);
      updateMischief(ctx, dt);
      if (updateFish(ctx, dt)) onFishEaten(ctx);
      updateHideBoxes(ctx);
      updateYarnBalls(ctx, dt);
      updateCatnip(ctx, dt);
      updateObstacles(ctx, dt);
      updateOwner(ctx, dt);
      updateGuest(ctx, dt);
      updateCleaning(ctx);
      updateNoise(ctx.noise, dt);
      ctx.hud.setStamina(ctx.stamina.value, STAMINA.MAX, isExhausted(ctx.stamina));
      ctx.hud.setMeowCooldown(ctx.meow.cooldown);
      ctx.hud.setCombo(comboTimeLeft(ctx), COMBO.MULTIPLIER);
      ctx.hud.setHideStatus(hideIcon(ctx));
      updateLevelTimer(ctx, dt);
      updateAutoQuality(ctx, dt);
    }
    updateDoor(ctx.door, wdt);
    updateWeather(ctx, wdt);
    updateFootprints(ctx, wdt);
    updateNight(ctx, wdt);
    updateFlashlight(ctx);
    updateVisit(ctx, wdt);
    updateSunday(ctx, wdt);
    if (updateTutorial(ctx, dt) === 'done') finishTutorial(ctx);
  }
  updateDarkness(ctx, dt);
  updateSoundscape(ctx, wdt);
  updatePhysics(ctx, wdt);
  updateParticles(ctx.particles, ctx.scene, wdt);
  updateDust(ctx.dust, wdt);
  updateCamera(ctx, dt);
  ctx.cameraFading = updateCameraOcclusion(ctx, dt);
}

// Bangun dunia sekali per proses (mahal); tiap file uji = satu proses.
export async function createGame({ level = 'senin-pagi', seedValue } = {}) {
  if (seedValue !== undefined) seed(seedValue);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 80);
  const lights = setupLights(scene);
  const house = createLivingRoom(scene);
  const furniture = createFurniture(scene);
  const door = createDoor(scene);
  const colliders = [...house.colliders, ...furniture.colliders, door.collider];
  createBasket(scene);
  const darkFx = createDarkZones(scene, house.cameraBlockers);
  const dust = createDust(scene);
  const save = defaultSave();
  const cat = createCat(scene);
  const owner = createOwner(scene);

  const sounds = [];
  const floats = [];
  const fx = [];
  const g = { sounds, floats, fx, results: null, tutorialDone: false };

  const ctx = {
    scene,
    camera,
    renderer: { shadowMap: { enabled: true }, setPixelRatio() {}, info: { render: {}, memory: {} } },
    colliders,
    furnitureRefs: furniture.refs,
    nav: createNavGrid(colliders),
    door,
    cameraBlockers: [...house.cameraBlockers, door.collider],
    mergeStats: { before: 0, after: 0 },
    fps: 60,
    owner,
    guest: createGuest(scene),
    frontDoor: createFrontDoor(scene),
    capture: createCapture(),
    screenFx: {
      setDesaturation: (v) => fx.push('desat'),
      setVignette() {},
      setFade: (v) => fx.push('fade' + v.toFixed(1)),
      showCaughtText: (v) => fx.push('caught:' + v),
      setZoomies: (v) => fx.push('zoomies:' + v),
      reset() {}
    },
    ownerIndicator: { update() {}, hide() {} },
    dust,
    cat,
    fish: createFishPickup(scene),
    catnip: createCatnip(scene),
    hideBoxes: [],
    yarnBalls: [],
    particles: createParticleSystem(),
    obstacles: [],
    state: createState(),
    time: 0,
    stamina: createStamina(),
    noise: createNoiseSystem(),
    meow: createMeow(),
    physics: createPhysicsWorld(),
    mischief: createMischiefSystem(scene),
    interaction: createInteractionSystem(scene),
    debug: { enabled: false },
    audio: fakeAudio(sounds),
    cameraShake: createCameraShake(),
    camRig: createCameraRig(),
    cameraFading: 0,
    darkTint: { cat: createDarkTint(cat.mesh), owner: createDarkTint(owner.mesh) },
    help: { open: false, update() {}, showAuto() {}, hide() {} },
    hud: createHud(),
    floatText: { spawn: (text, pos, kind) => floats.push({ text: String(text), kind, pos }), clear() {}, update() {} },
    lights,
    darkFx,
    windows: house.windows,
    backdropMat: house.backdropMat,
    levelOverrides: [],
    playtest: null,
    save,
    flow: createFlow(),
    menus: { showMain() {}, showLevels() {}, hideAll() {}, showPanel() {}, showHowto() {}, setBank() {} },
    pause: { show() {}, hide() {} },
    results: { show: (r) => (g.results = r), hide() {}, visible: false },
    tutorialUi: { show: (s) => (g.tutorialStep = s), hide() {}, showDone: () => (g.tutorialDone = true) },
    input: { keys: {}, pressed: {}, mouseDX: 0, mouseDY: 0, wheel: 0, pointerLocked: false, bindings: CONTROLS.DEFAULT, touch: null, requestLock() {} }
  };
  g.ctx = ctx;
  // Catat semua event suara gameplay (untuk uji radius noise)
  g.noises = [];
  onNoise(ctx.noise, (ev) => g.noises.push({ ...ev }));
  onNoise(ctx.noise, (ev, c) => ownerHearNoise(c, ev));
  onNoise(ctx.noise, (ev, c) => guestHearNoise(c, ev));
  registerCatInteractions(ctx);
  applySettings(ctx);

  g.levelIndex = (keyOrIndex) => {
    if (typeof keyOrIndex === 'number') return keyOrIndex;
    if (keyOrIndex === 'latihan') return TUTORIAL_INDEX;
    const i = LEVELS.findIndex((l) => l.key === keyOrIndex || (keyOrIndex === 'bonus' && l.bonus));
    if (i < 0) throw new Error('level tidak dikenal: ' + keyOrIndex);
    return i;
  };
  // Muat level (seperti playLevel tanpa layar): flow 'playing', log dikosongkan.
  // Robot diparkir (dikeluarkan sementara) kecuali parkRobots: false.
  g.play = (keyOrIndex, { parkRobots = true, seedValue: s } = {}) => {
    if (s !== undefined) seed(s);
    g.unparkRobots(); // kembalikan dulu agar dibersihkan game seperti biasa
    loadLevel(ctx, g.levelIndex(keyOrIndex));
    ctx.flow.state = 'playing';
    if (parkRobots) g.parkRobots();
    g.clearLogs();
    g.results = null;
    return ctx;
  };
  // Robot diparkir = dikeluarkan sementara dari dunia (tidak bergerak, tidak
  // menyedot, tidak menghalangi). Dikembalikan otomatis sebelum level dimuat.
  g.parked = [];
  g.parkRobots = () => {
    for (const r of ctx.obstacles) {
      r.mesh.visible = false;
      g.parked.push(r);
    }
    ctx.obstacles.length = 0;
  };
  g.unparkRobots = () => {
    for (const r of g.parked) {
      r.mesh.visible = true;
      ctx.obstacles.push(r);
    }
    g.parked.length = 0;
  };
  g.clearLogs = () => {
    sounds.length = 0;
    floats.length = 0;
    fx.length = 0;
    g.noises.length = 0;
  };
  g.step = (dt = 1 / 60) => {
    frame(ctx, dt);
    ctx.input.pressed = {};
    if (ctx.input.touch) ctx.input.touch.pressed = {};
    ctx.input.mouseDX = 0;
    ctx.input.mouseDY = 0;
    ctx.input.wheel = 0;
  };
  // Jalankan sec detik; berhenti lebih awal jika until() benar. Hasil: true jika berhenti karena until.
  g.run = (sec, until) => {
    const n = Math.round(sec * 60);
    for (let i = 0; i < n; i++) {
      g.step();
      if (until && until()) return true;
    }
    return false;
  };
  g.park = (x, y, z) => {
    cat.mesh.position.set(x, y, z);
    cat.vel.set(0, 0, 0);
    cat.isGrounded = true;
    return cat;
  };
  // Pojok barat daya ruang tamu (−6,85; 4,85): jauh dari rutinitas pemilik. Bukan
  // tempat sembunyi sungguhan: pemilik yang menghadap ke sana tetap bisa melihat.
  g.hide = () => g.park(-8.3, 0, 7.6);
  // Tahan aksi (nama aksi CONTROLS) lewat kode tombol pertamanya
  g.hold = (actions = {}) => {
    ctx.input.keys = {};
    for (const [a, on] of Object.entries(actions)) if (on) ctx.input.keys[CONTROLS.DEFAULT[a][0]] = true;
  };
  g.press = (action, frames = 1) => {
    const code = CONTROLS.DEFAULT[action][0];
    ctx.input.pressed[code] = true;
    ctx.input.keys[code] = true;
    for (let i = 0; i < frames; i++) {
      frame(ctx, 1 / 60);
      ctx.input.pressed = {};
    }
    ctx.input.keys[code] = false;
  };
  g.heard = (name) => sounds.filter((s) => s.n === name);
  g.floated = (kind) => floats.filter((f) => f.kind === kind);
  g.inst = (type) => ctx.mischief.instances.find((i) => i.type === type);
  g.insts = (type) => ctx.mischief.instances.filter((i) => i.type === type);

  g.play(level);
  return g;
}
