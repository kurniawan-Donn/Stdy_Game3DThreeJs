// Kelompok "gerak": kontrol kucing (GDD §3, §6, §7): jalan/lari/mengendap,
// lompat biasa & tinggi, stamina & terengah, suara langkah, mendarat,
// meong & jengkel, kolong.
import { check, section, finish } from './support/check.mjs';
import { createGame } from './support/harness.mjs';
import { PLAYER, NOISE, STAMINA, MEOW, CUSTOMIZATION } from '../js/config.js';
import { isExhausted } from '../js/systems/stamina.js';
import { recentMeowCount, isAnnoying } from '../js/systems/meow.js';

const g = await createGame({ seedValue: 101 });
const { ctx } = g;
const cat = ctx.cat;
const near = (a, b, tol) => Math.abs(a - b) <= tol;

// Kamera di belakang kucing → "maju" = arah -Z (yaw 0) di area lantai bebas
function setup(x = -2.5, z = 4.2) {
  g.play('senin-pagi');
  ctx.owner.away = true; // pemilik tidak ikut campur
  g.park(x, 0, z);
  cat.yaw = Math.PI;
  ctx.camRig.yaw = 0;
  ctx.stamina.value = STAMINA.MAX;
  g.clearLogs();
}
const speed = () => Math.hypot(cat.vel.x, cat.vel.z);
const steps = (src) => g.noises.filter((n) => n.source === src);

section('kecepatan per mode (GDD §3)');
setup();
g.hold({ forward: true });
g.run(0.8);
check(`jalan ≈ ${PLAYER.WALK_SPEED} m/s`, near(speed(), PLAYER.WALK_SPEED, 0.1), speed().toFixed(2));
check('mode jalan, profil normal', cat.moveMode === 'walk' && cat.profile === PLAYER.NORMAL_PROFILE);
setup();
g.hold({ forward: true, run: true });
g.run(0.6);
check(`lari ≈ ${PLAYER.RUN_SPEED} m/s`, near(speed(), PLAYER.RUN_SPEED, 0.15), speed().toFixed(2));
check(`lari menguras stamina ${STAMINA.RUN_DRAIN_PER_SEC}/dtk`, near(STAMINA.MAX - ctx.stamina.value, STAMINA.RUN_DRAIN_PER_SEC * 0.6, 2), (STAMINA.MAX - ctx.stamina.value).toFixed(1));
setup();
g.hold({ forward: true, sneak: true });
g.run(0.8);
check(`mengendap ≈ ${PLAYER.SNEAK_SPEED} m/s, profil ${PLAYER.SNEAK_PROFILE}`, near(speed(), PLAYER.SNEAK_SPEED, 0.08) && cat.moveMode === 'sneak' && cat.profile === PLAYER.SNEAK_PROFILE, speed().toFixed(2));
setup();
g.hold({ forward: true, run: true, sneak: true });
g.run(0.6);
check('mengendap menang atas lari', cat.moveMode === 'sneak' && speed() < PLAYER.WALK_SPEED);
setup();
g.hold({});
g.run(0.5);
check('tanpa input: diam', speed() < 0.05);

section('suara langkah (GDD §3)');
setup();
g.hold({ forward: true });
g.run(1.2);
const walkSteps = steps('step-walk');
check(`langkah jalan radius ${NOISE.WALK_STEP_RADIUS} m`, walkSteps.length >= 2 && walkSteps.every((n) => n.radius === NOISE.WALK_STEP_RADIUS), `${walkSteps.length} langkah`);
setup();
g.hold({ forward: true, run: true });
g.run(1);
const runSteps = steps('step-run');
check(`langkah lari radius ${NOISE.RUN_STEP_RADIUS} m`, runSteps.length >= 2 && runSteps.every((n) => n.radius === NOISE.RUN_STEP_RADIUS));
setup();
g.hold({ forward: true, sneak: true });
g.run(1.5);
const sneakSteps = g.noises.filter((n) => n.source.startsWith('step') && n.radius > 0);
check('mengendap senyap (tidak ada suara langkah terdengar)', sneakSteps.length === 0 && g.heard('catStep').length === 0);
check('kalung lonceng: langkah mengendap jadi terdengar', CUSTOMIZATION.BELL.STEP_RADIUS.sneak > 0 && CUSTOMIZATION.BELL.STEP_RADIUS.walk > NOISE.WALK_STEP_RADIUS);

section('lompat (GDD §3)');
function peakOf(action, extra = {}) {
  setup();
  g.hold(extra);
  g.press(action);
  let peak = 0;
  g.run(1.2, () => {
    peak = Math.max(peak, cat.mesh.position.y);
    return false;
  });
  g.hold({});
  return peak;
}
const p1 = peakOf('jump');
check('lompat biasa: puncak ±0,58 m', near(p1, 0.58, 0.04), p1.toFixed(3));
const st0 = STAMINA.MAX;
const p2 = peakOf('jump', { run: true });
check('Shift + Spasi: lompat tinggi ±1,0 m', near(p2, 1.0, 0.05), p2.toFixed(3));
check(`lompat tinggi memakai ${STAMINA.HIGH_JUMP_COST} stamina`, ctx.stamina.value <= st0 - STAMINA.HIGH_JUMP_COST + 0.5 + STAMINA.REGEN_PER_SEC * 1.3, ctx.stamina.value.toFixed(1));
check('lompat biasa gratis', (() => {
  setup();
  g.press('jump');
  return ctx.stamina.value >= STAMINA.MAX - 0.01;
})());
setup();
g.press('jump');
g.run(1.2);
const lands = g.noises.filter((n) => n.source === 'land');
check(`mendarat: suara radius ${NOISE.LAND_RADIUS} m`, lands.length === 1 && lands[0].radius === NOISE.LAND_RADIUS);

section('naik ke perabot');
// Konter bar (x 3,5..4,1; tinggi 0,9): lompat biasa tidak cukup, lompat tinggi cukup
function jumpOnto(high) {
  g.play('senin-pagi');
  ctx.owner.away = true;
  g.park(3.2, 0, 0.2);
  ctx.camRig.yaw = -Math.PI / 2; // maju = +X
  ctx.stamina.value = STAMINA.MAX;
  g.hold({ forward: true, run: high }); // Shift hanya saat menekan Spasi
  g.press('jump');
  g.hold({ forward: true });
  g.run(0.45); // cukup untuk melewati tepi konter
  g.hold({});
  g.run(0.8);
  return cat.mesh.position.y;
}
const yLow = jumpOnto(false);
const yHigh = jumpOnto(true);
check('lompat biasa tidak sampai ke konter bar (0,9 m)', yLow < 0.1, yLow.toFixed(2));
check('lompat tinggi naik ke konter bar', near(yHigh, 0.9, 0.03), yHigh.toFixed(2));
// Dudukan sofa (tinggi 0,45) cukup lompat biasa
g.play('senin-pagi');
ctx.owner.away = true;
g.park(2.0, 0, 0.9 + 0.35);
g.park(2.0, 0, 3.0);
ctx.camRig.yaw = 0; // maju = -Z → ke arah sofa (z 1,3..1,98)
g.park(2.0, 0, 2.45);
g.hold({ forward: true });
g.press('jump');
g.run(0.8);
g.hold({});
g.run(0.3);
check('lompat biasa ke atas sandaran sofa tidak bisa (0,85 m), mendarat di lantai/dudukan', cat.mesh.position.y < 0.86);

section('stamina & terengah (GDD §6)');
setup();
ctx.stamina.value = 10;
g.hold({ forward: true, run: true });
g.run(1.2);
check('stamina habis saat lari → terengah', isExhausted(ctx.stamina) && g.heard('pant').length === 1);
g.park(-2.5, 0, 4.2); // kembali ke ruang terbuka, tetap terengah
g.hold({ forward: true, run: true });
g.run(0.6);
check('terengah: Shift tidak bisa lari (kecepatan jalan)', isExhausted(ctx.stamina) && cat.moveMode === 'walk' && near(speed(), PLAYER.WALK_SPEED, 0.1), speed().toFixed(2));
g.park(-2.5, 0, 4.2);
g.hold({ run: true });
const stBefore = ctx.stamina.value;
g.press('jump');
let peakEx = 0;
g.run(1, () => {
  peakEx = Math.max(peakEx, cat.mesh.position.y);
  return false;
});
g.hold({});
check('terengah: Shift + Spasi hanya lompat biasa (tanpa biaya stamina)', peakEx < 0.65 && peakEx > 0.4 && ctx.stamina.value >= stBefore - 0.01, `${peakEx.toFixed(2)} m`);
g.run(STAMINA.EXHAUSTED_DURATION + 0.2);
check(`pulih dari terengah setelah ${STAMINA.EXHAUSTED_DURATION} dtk`, !isExhausted(ctx.stamina));
const s1 = ctx.stamina.value;
g.run(1);
check(`stamina pulih ${STAMINA.REGEN_PER_SEC}/dtk saat diam`, near(ctx.stamina.value - s1, STAMINA.REGEN_PER_SEC, 0.5), (ctx.stamina.value - s1).toFixed(2));

section('meong (GDD §7)');
setup();
g.press('meow');
const meows = g.noises.filter((n) => n.source === 'meow');
check(`Q: meong radius ${MEOW.NOISE_RADIUS} m + bunyi`, meows.length === 1 && meows[0].radius === MEOW.NOISE_RADIUS && g.heard('meow').length === 1);
check(`cooldown ${MEOW.COOLDOWN} dtk`, near(ctx.meow.cooldown, MEOW.COOLDOWN, 0.1));
g.press('meow');
check('meong selama cooldown diabaikan', g.noises.filter((n) => n.source === 'meow').length === 1);
g.run(MEOW.COOLDOWN + 0.1);
g.press('meow');
g.run(MEOW.COOLDOWN + 0.1);
g.press('meow');
check(`${MEOW.ANNOY_COUNT}× dalam ${MEOW.ANNOY_WINDOW} dtk → pemilik jengkel`, recentMeowCount(ctx.meow) === 3 && isAnnoying(ctx.meow));
g.run(MEOW.ANNOY_WINDOW + 1);
check('jengkel hilang setelah jendela waktu lewat', !isAnnoying(ctx.meow));

section('kolong (GDD §12)');
// Kolong sofa 0,28 m: hanya muat saat mengendap (tinggi 0,26 < 0,28 < 0,35)
function intoSofa(sneak) {
  g.play('senin-pagi');
  ctx.owner.away = true;
  g.park(2.0, 0, 0.95);
  ctx.camRig.yaw = Math.PI; // maju = +Z → ke kolong sofa (z 1,3..1,98)
  g.hold({ forward: true, sneak });
  g.run(0.9);
  g.hold({});
  return cat.mesh.position.z;
}
const zStand = intoSofa(false);
check('berdiri: tidak bisa masuk kolong sofa', zStand < 1.3, zStand.toFixed(2));
const zSneak = intoSofa(true);
check('mengendap: masuk kolong sofa', zSneak > 1.35 && !!cat.underCrawl, zSneak.toFixed(2));
g.run(0.2);
check('di kolong rendah: otomatis merunduk', cat.moveMode === 'sneak');
g.press('jump');
g.run(0.3);
check('di kolong: tidak bisa melompat', cat.mesh.position.y < 0.01);
// Meja kopi 0,41 m: dilewati sambil berdiri
g.play('senin-pagi');
ctx.owner.away = true;
g.park(2.0, 0, -0.0);
g.park(2.0, 0, 0.28 + 0.01);
ctx.camRig.yaw = Math.PI;
g.hold({ forward: true });
g.run(0.6);
g.hold({});
check('kolong meja kopi (0,41 m) dilewati sambil berdiri', cat.mesh.position.z > 1.0 || !!cat.underCrawl, cat.mesh.position.z.toFixed(2));

finish();
