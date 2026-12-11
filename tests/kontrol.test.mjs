// Kelompok "kontrol": lapisan aksi input, kontrol sentuh (joystick analog,
// tombol), rebind tombol & label, aksesibilitas (getaran, kilat, kedip),
// kualitas grafis Otomatis, dan skrip penyeimbangan (Fase 9.2–9.5).
import { check, section, finish } from './support/check.mjs';
import { createGame } from './support/harness.mjs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as C from '../js/config.js';
import * as IN from '../js/core/input.js';
import * as RB from '../js/ui/rebindMenu.js';
import * as settingsMod from '../js/core/settings.js';
import * as saveMod from '../js/core/save.js';
import { triggerShake } from '../js/core/camera.js';
import { strikeLightning, updateWeather } from '../js/systems/weather.js';
import { updateNight } from '../js/systems/night.js';
import { LEVELS } from '../js/levels/index.js';

const g = await createGame({ seedValue: 1818 });
const { ctx } = g;
const cat = ctx.cat;

section('lapisan aksi input');
{
  const inp = { keys: { KeyE: true }, pressed: { Space: true }, bindings: C.CONTROLS.DEFAULT, touch: null };
  check('kode tombol → aksi', IN.actionDown(inp, 'interact') && IN.actionPressed(inp, 'jump') && !IN.actionDown(inp, 'jump') && !IN.actionPressed(inp, 'meow'));
  check('panah = gerak juga', IN.actionDown({ keys: { ArrowUp: true }, pressed: {}, bindings: C.CONTROLS.DEFAULT }, 'forward'));
  inp.touch = { down: { run: true }, pressed: { meow: true }, move: null };
  check('tombol sentuh dihitung sebagai aksi', IN.actionDown(inp, 'run') && IN.actionPressed(inp, 'meow'));
  IN.endFrame(inp);
  check('endFrame: "pressed" sentuh dikosongkan, tombol yang ditahan tetap', !IN.actionPressed(inp, 'meow') && IN.actionDown(inp, 'run'));
  check('nama tombol & penanda {aksi} di teks', IN.keyLabel('KeyW') === 'W' && IN.keyLabel('Space') === 'Spasi' && IN.keyLabel('ShiftLeft') === 'Shift' && IN.formatKeys('Tekan {jump}, gerak {move}', { bindings: C.CONTROLS.DEFAULT }) === 'Tekan Spasi, gerak W A S D');
  check('Esc & F3 tetap (tidak untuk aksi)', C.CONTROLS.FIXED.includes('Escape') && C.CONTROLS.FIXED.includes('F3') && !Object.values(C.CONTROLS.DEFAULT).flat().some((c) => C.CONTROLS.FIXED.includes(c)));
}

section('kontrol sentuh (joystick analog)');
function stick(x, y) {
  g.play('senin-pagi');
  ctx.owner.away = true;
  g.park(-2.5, 0, 4.2);
  ctx.camRig.yaw = 0;
  ctx.input.touch = { down: {}, pressed: {}, move: { x, y } };
  g.run(0.8);
  const r = { d: Math.hypot(cat.mesh.position.x + 2.5, cat.mesh.position.z - 4.2), mode: cat.moveMode };
  ctx.input.touch = null;
  return r;
}
const full = stick(0, -1);
const small = stick(0, -0.3);
const tiny = stick(0, -0.05);
check('dorong penuh: berjalan', full.mode === 'walk' && full.d > 1.2);
check(`dorong sedikit (< ${C.TOUCH.SNEAK_BELOW * 100}%): mengendap, lebih pelan`, small.mode === 'sneak' && small.d < full.d * 0.7 && small.d > 0.3);
check(`zona mati ${C.TOUCH.DEADZONE * 100}%: diam`, tiny.d < 0.02);
g.play('senin-pagi');
ctx.owner.away = true;
g.park(-2.5, 0, 4.2);
ctx.input.touch = { down: { jump: true }, pressed: {}, move: null };
g.step();
ctx.input.touch.down.jump = false;
check('tombol Lompat', g.heard('jump').length === 1 && !cat.isGrounded);
g.run(1);
ctx.stamina.value = C.STAMINA.MAX;
ctx.input.touch.down = { run: true, jump: true };
g.step();
ctx.input.touch.down = {};
check('tahan Lari + Lompat = lompat tinggi', g.heard('highJump').length === 1);
ctx.input.touch = null;
g.run(1);

section('rebind tombol (Pengaturan → Kontrol)');
let kb = RB.assignKey({}, 'jump', 0, 'KeyJ');
check('Lompat → J: hanya aksi itu yang disimpan', kb.jump.join() === 'KeyJ' && Object.keys(kb).length === 1);
kb = RB.assignKey(kb, 'interact', 0, 'KeyQ');
const b = IN.resolveBindings(kb);
check('tombol yang sudah dipakai aksi lain ditukar (Meong dapat E)', b.interact[0] === 'KeyQ' && b.meow[0] === 'KeyE');
kb = RB.assignKey(kb, 'interact', 0, 'KeyE');
check('ditukar kembali → sama dengan bawaan (tidak disimpan)', !kb.interact && !kb.meow && !!kb.jump);
kb = RB.assignKey(kb, 'forward', 1, 'KeyI');
check('slot kedua mengganti tombol cadangan', IN.resolveBindings(kb).forward.join() === 'KeyW,KeyI');
ctx.save = saveMod.defaultSave();
ctx.save.settings.keybinds = { jump: ['KeyJ'], interact: ['KeyF'] };
settingsMod.applySettings(ctx);
g.play('senin-pagi');
ctx.owner.away = true;
g.park(-2.5, 0, 4.2);
ctx.input.keys = { KeyJ: true };
g.step();
ctx.input.keys = {};
check('rebind berlaku di permainan (J melompat, Spasi tidak lagi)', g.heard('jump').length === 1);
g.run(1);
g.clearLogs();
ctx.input.keys = { Space: true };
g.step();
ctx.input.keys = {};
check('…Spasi tidak lagi melompat', g.heard('jump').length === 0);
check('prompt HUD memakai tombol baru', (() => {
  ctx.hud.setInteractPrompt('Dorong gelas');
  return __els['interact-prompt'].textContent.startsWith('F:');
})());
check('teks latihan memakai tombol baru', IN.formatKeys(LEVELS.length && 'Tekan {jump}', ctx.input) === 'Tekan J');
ctx.save = saveMod.defaultSave();
settingsMod.applySettings(ctx);
check('Kembalikan bawaan', ctx.input.bindings.jump[0] === 'Space' && ctx.input.bindings.interact[0] === 'KeyE');

section('aksesibilitas');
g.play('senin-pagi');
ctx.owner.away = true;
g.park(-2.5, 0, 1.0);
const shakeAt = (reduced) => {
  ctx.save.settings.reduceShake = reduced;
  triggerShake(ctx.cameraShake, 0.1, 0.5);
  ctx.cameraShake.clock = 0;
  let m = 0;
  for (let i = 0; i < 20; i++) {
    g.step();
    m = Math.max(m, ctx.cameraShake.offset.length());
  }
  return m;
};
const s1 = shakeAt(false);
const s2 = shakeAt(true);
check(`kurangi getaran kamera: ×${C.SETTINGS.REDUCED_SHAKE_MULT}`, s1 > 0.01 && Math.abs(s2 / s1 - C.SETTINGS.REDUCED_SHAKE_MULT) < 0.05, `${s1.toFixed(3)} → ${s2.toFixed(3)}`);
ctx.save.settings.reduceShake = false;
g.play('sore-hujan');
g.hide();
const base = ctx.weather.base.sun;
const flashSeries = (reduced) => {
  ctx.save.settings.reduceFlash = reduced;
  strikeLightning(ctx, 1);
  const v = [];
  for (let i = 0; i < 10; i++) {
    updateWeather(ctx, 1 / 60);
    v.push(ctx.lights.sun.intensity);
  }
  return v;
};
const flick = flashSeries(false);
const calm = flashSeries(true);
check('kurangi kilat: kilat Level 3 tanpa kedip & lebih redup', Math.max(...flick) - Math.min(...flick) > 0.1 && Math.max(...calm) - Math.min(...calm) < 1e-9 && Math.abs(calm[0] - (base + C.SETTINGS.REDUCED_FLASH_BOOST * C.RAIN_FX.FLASH.SUN_BOOST)) < 1e-6);
ctx.state.invulnerableTimer = 2;
const vis = [];
for (let i = 0; i < 30; i++) {
  g.step();
  vis.push(cat.mesh.visible);
}
check('kurangi kilat: kucing tidak berkedip saat kebal', vis.every(Boolean));
ctx.save.settings.reduceFlash = false;
ctx.state.invulnerableTimer = 2;
const vis2 = [];
for (let i = 0; i < 30; i++) {
  g.step();
  vis2.push(cat.mesh.visible);
}
check('bawaan: kedip kebal tetap', vis2.some((v) => !v));
ctx.save.settings.hudSize = 'large';
ctx.save.settings.colorblind = true;
ctx.save.settings.reduceFlash = true;
settingsMod.applySettings(ctx);
check('ukuran HUD, buta warna, kurangi kilat → kelas CSS di body', document.body.classList.contains('hud-large') && !document.body.classList.contains('hud-normal') && document.body.classList.contains('colorblind') && document.body.classList.contains('reduce-flash'));
ctx.save = saveMod.defaultSave();
settingsMod.applySettings(ctx);
check('kembali bawaan: kelas dilepas', document.body.classList.contains('hud-normal') && !document.body.classList.contains('colorblind'));

section('kualitas grafis Otomatis');
ctx.save = saveMod.defaultSave();
ctx.autoQuality = null;
check('save baru: Otomatis, mulai Tinggi di PC', ctx.save.settings.quality === 'auto' && settingsMod.effectiveQuality(ctx) === 'high');
const drops = [];
const tick = (sec, fps) => {
  let r = null;
  for (let i = 0; i < sec * 60; i++) {
    ctx.fps = fps;
    const d = settingsMod.updateAutoQuality(ctx, 1 / 60);
    if (d) {
      r = d;
      drops.push(d);
    }
  }
  return r;
};
tick(5, 58);
tick(2, 30);
const short = settingsMod.effectiveQuality(ctx);
const d1 = tick(4.5, 30);
check(`FPS < ${C.SETTINGS.AUTO.FPS_MIN} selama ${C.SETTINGS.AUTO.HOLD} dtk → Sedang (penurunan singkat diabaikan)`, short === 'high' && d1 === 'medium' && ctx.lights.sun.shadow.mapSize.width === 1024);
tick(2, 30);
check('masa tenggang setelah turun', settingsMod.effectiveQuality(ctx) === 'medium');
tick(6, 30);
tick(10, 20);
tick(10, 60);
check('lalu Rendah; tidak pernah lebih rendah & tidak naik sendiri', settingsMod.effectiveQuality(ctx) === 'low' && drops.join() === 'medium,low' && !ctx.renderer.shadowMap.enabled);
ctx.save.settings.quality = 'high';
settingsMod.applySettings(ctx);
tick(10, 20);
check('kualitas manual tidak pernah diubah otomatis', settingsMod.effectiveQuality(ctx) === 'high' && ctx.renderer.shadowMap.enabled);
g.play('malam-hari');
ctx.save.settings.quality = 'auto';
updateNight(ctx, 1 / 60);
check('aturan bayangan Level 4 mengikuti tingkat Otomatis (Rendah: tanpa bayangan)', !ctx.lights.sun.castShadow && !(ctx.flashlight && ctx.flashlight.spot.castShadow));
ctx.save = saveMod.defaultSave();
ctx.save.settings.quality = 'high';
ctx.autoQuality = null;
settingsMod.applySettings(ctx);

section('skrip penyeimbangan (npm run balance)');
const tool = fileURLToPath(new URL('../tools/balance.mjs', import.meta.url));
const out = JSON.parse(execFileSync(process.execPath, [tool, '--json'], { encoding: 'utf8' }));
const l1 = out.rows.find((r) => r.key === 'senin-pagi');
check('6 level; Level 1: 14 objek, Chaos dasar 500', out.rows.length === 6 && l1.objects === 14 && l1.base === 500);
check('maks ≥ dasar, santai < mahir ≤ maks', out.rows.every((r) => r.max >= r.base && r.santai < r.mahir && r.mahir <= r.max));
check('★★★ bisa dicapai tanpa lonceng di semua level', out.rows.every((r) => r.maxVsThreeStar >= 1));
check('toko: total 4500', out.shop.total === 4500);

finish();
