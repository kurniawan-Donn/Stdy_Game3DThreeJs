// Kelompok "level4-malam": Level 4 Malam Hari (GDD §4 Level 4): pemilik
// tidur, meter TERBANGUN (rumus, ×1,25 tiap bangun), bangun → senter →
// menyelidiki → tidur lagi, camilan tengah malam detik 150, senter (35°,
// 12 m, 2 m di luar sorotan, berkas bulan), kilau mata, kneading & jam
// beker, matahari terbit.
import { check, section, finish } from './support/check.mjs';
import { createGame } from './support/harness.mjs';
import { MISCHIEF, SUSPICION } from '../js/config.js';
import { LEVELS } from '../js/levels/index.js';
import { ownerHearNoise } from '../js/entities/owner/index.js';
import { senseCat } from '../js/systems/perception.js';
import { isInDarkZone, isInLightZone } from '../js/world/house.js';

const g = await createGame({ seedValue: 1414 });
const { ctx } = g;
const o = ctx.owner;
const cat = ctx.cat;
const L4 = LEVELS[g.levelIndex('malam-hari')];
const N = L4.NIGHT;
const W = N.WAKE;
const n = () => ctx.night;

section('data & suasana (GDD Level 4)');
check('meter terbangun: jangkau 2×radius, isi 25×radius×(1−jarak/2r), turun 3/dtk, ×1,25 tiap bangun', W.HEAR_MULT === 2 && W.GAIN === 25 && W.DECAY === 3 && W.SPEEDUP === 1.25 && N.SNACK_AT === 150 && N.SNACK_DURATION === 8);
check('senter 35°, 12 m, 2 m di luar sorotan; kilau +10/dtk maks. 80', N.FLASHLIGHT.ANGLE_DEG === 35 && N.FLASHLIGHT.RANGE === 12 && N.FLASHLIGHT.NEAR_RANGE === 2 && N.GLINT.SUSPICION_PER_SEC === 10 && N.GLINT.CAP === 80);
check('kneading & jam beker menggantikan "acak-acak selimut"', L4.ACTIVE_MISCHIEF.includes('knead') && L4.ACTIVE_MISCHIEF.includes('alarmClock') && !L4.ACTIVE_MISCHIEF.includes('blanket'));
g.play('malam-hari');
g.hide();
g.step();
check('mulai: pemilik tidur di kasur', o.asleep && o.activity === 'sleep' && n().wake === 0);
check('hampir seluruh rumah gelap kecuali berkas bulan di ruang tamu', isInDarkZone(0, 0) && isInDarkZone(5, -3) && isInLightZone(-5.7, 2.3) && !isInDarkZone(-5.7, 2.3));
check('HUD: ikon Zzz', __els['wake-badge'].classList.contains('active'));
check('suara malam: jangkrik & detak jam', (() => {
  g.run(10);
  return g.heard('cricket').length >= 1 && g.heard('clockTick').length >= 1;
})());

section('meter TERBANGUN');
g.play('malam-hari');
g.hide();
const ear = N.EAR;
ownerHearNoise(ctx, { x: ear.x + 3, z: ear.z, radius: 4, source: 'mischief-glass' });
check('gelas pecah 3 m dari kepala → +62,5', Math.abs(n().wake - 62.5) < 1e-6, n().wake.toFixed(2));
n().wake = 0;
ownerHearNoise(ctx, { x: ear.x + 5, z: ear.z, radius: 0.4, source: 'step-walk' });
check('jalan biasa beberapa meter → 0', n().wake === 0);
ownerHearNoise(ctx, { x: ear.x + 0.3, z: ear.z + 0.3, radius: 2, source: 'step-run' });
check('lari di samping kasur → ±+37', Math.abs(n().wake - 25 * 2 * (1 - Math.hypot(0.3, 0.3) / 4)) < 1e-6 && n().wake > 35 && n().wake < 45, n().wake.toFixed(1));
const w0 = n().wake;
g.run(2);
check(`meter turun ${W.DECAY}/dtk saat tidur`, Math.abs(w0 - n().wake - 2 * W.DECAY) < 0.05);
check('tidur: pemilik tidak melihat (kucing di depannya)', (() => {
  g.park(-4.0, 0, -3.0);
  g.run(0.5);
  return !o.seen && o.meter === 0;
})());
check('tidur: tidak menghalangi kucing (bisa berjalan di atas kasur)', (() => {
  g.park(-5.2, 0.55, -3.05);
  g.run(0.3);
  return Math.hypot(cat.mesh.position.x + 5.2, cat.mesh.position.z + 3.05) < 0.1;
})());

section('bangun → senter → menyelidiki → tidur lagi');
g.play('malam-hari');
g.hide();
g.clearLogs();
ownerHearNoise(ctx, { x: 1.5, z: -3.0, radius: 5, source: 'mischief-alarmClock' });
n().wake = W.MAX;
n().full = true;
const lastNoise = { ...n().lastNoise };
g.step();
check('meter penuh → bangun, duduk di tepi kasur (menguap)', !o.asleep && o.activity === 'wakeup' && o.pose === 'sit' && g.heard('ownerYawn').length === 1);
g.run(N.SIT_UP_TIME + 0.1);
check(`setelah ${N.SIT_UP_TIME} dtk: senter menyala, menyelidiki sumber suara terakhir`, o.flashlightOn && o.state === 'investigate' && Math.hypot(o.attention.x - lastNoise.x, o.attention.z - lastNoise.z) < 0.01);
check('senter: SpotLight menyala', !!ctx.flashlight && ctx.flashlight.spot.visible !== false);
check(`pengali meter berikutnya ×${W.SPEEDUP}`, Math.abs(n().mult - W.SPEEDUP) < 1e-9 && n().wakeCount === 1);
check(`menyorot sekeliling ${L4.OWNER.SUSPICION.INVESTIGATE_LOOK_TIME} dtk (pengubah level)`, SUSPICION.INVESTIGATE_LOOK_TIME === 6);
g.run(60, () => o.asleep);
check('tidak menemukan apa-apa → kembali tidur, meter 0', o.asleep && n().wake === 0 && !o.flashlightOn);
ownerHearNoise(ctx, { x: ear.x + 3, z: ear.z, radius: 4, source: 'mischief-glass' });
check('suara berikutnya mengisi meter ×1,25 (62,5 → 78,1)', Math.abs(n().wake - 62.5 * 1.25) < 1e-6, n().wake.toFixed(2));

section('senter (GDD Level 4)');
g.play('malam-hari');
g.hide();
n().wake = W.MAX;
n().full = true;
g.step();
g.run(N.SIT_UP_TIME + 0.1);
// Pemilik berdiri dengan senter: uji pandangan langsung
o.mesh.position.set(-2.0, 0, 2.0);
const eye = { x: -2.0, y: 1.6, z: 2.0 };
o.flashlightOn = true;
const look = (x, z, opts = {}) => {
  g.park(x, 0, z);
  cat.moveMode = opts.sneak ? 'sneak' : 'walk';
  const r = senseCat(ctx, eye, opts.yaw ?? 0);
  cat.moveMode = 'walk';
  return r.visibility > 0;
};
// rumah gelap: tanpa senter 3 m tak terlihat (gelap ×0,7 = 2,24 m)
check('dalam sorotan (35°) 2,8 m: terlihat walau gelap', look(-2.0, 4.8));
check('di luar sorotan, 1,5 m: tetap terlihat (sekitar 2 m)', look(-2.0 + 1.5 * Math.sin(30 * Math.PI / 180), 2.0 + 1.5 * Math.cos(30 * Math.PI / 180)));
check('di luar sorotan, 2,8 m: tidak terlihat', !look(-2.0 + 2.8 * Math.sin(30 * Math.PI / 180), 2.0 + 2.8 * Math.cos(30 * Math.PI / 180)));
// Sepanjang ruang tamu (z 2): mata di x −6,5 menghadap timur
const lookEast = (dx, sneak) => {
  g.park(-6.5 + dx, 0, 2.0);
  cat.moveMode = sneak ? 'sneak' : 'walk';
  const r = senseCat(ctx, { x: -6.5, y: 1.6, z: 2.0 }, Math.PI / 2);
  cat.moveMode = 'walk';
  return r.visibility > 0;
};
check('mengendap: sorotan ×0,5 → 5 m terlihat, 7 m tidak (berjalan 7 m terlihat)', lookEast(5, true) && !lookEast(7, true) && lookEast(7, false));
check('berkas bulan: terlihat dengan pandangan biasa walau di luar sorotan', (() => {
  o.mesh.position.set(-4.0, 0, 2.3);
  const e2 = { x: -4.0, y: 1.6, z: 2.3 };
  g.park(-5.7, 0, 2.3); // di berkas bulan, 1,7 m ke barat (di luar sorotan yang menghadap +Z)
  const r = senseCat(ctx, e2, -Math.PI / 2 + 0.6);
  return r.visibility > 0;
})());
check('pemilik tidur dengan senter mati: tidak ada sorotan', (() => {
  g.play('malam-hari');
  g.hide();
  g.run(0.2);
  return !o.flashlightOn && ctx.flashlight.spot.intensity === 0 && !ctx.flashlight.beam.visible;
})());

section('kilau mata (GDD Level 4)');
g.play('malam-hari');
g.hide();
n().wake = W.MAX;
n().full = true;
g.step();
g.run(N.SIT_UP_TIME + 0.1);
// Kucing jauh di sorotan, terhalang tidak, menghadap pemilik → berkilau; tak terlihat (bersembunyi di kolong?) → curiga naik ≤ 80
o.state = 'curious';
o.mesh.position.set(-2.0, 0, -0.9);
o.yaw = Math.PI / 2;
o.headYaw = 0;
o.attention = { x: 3.0, z: -0.9 };
g.park(2.5, 0, -0.9); // lorong, 4,5 m di depan (di sorotan; gelap)
cat.yaw = -Math.PI / 2; // menghadap pemilik
cat.moveMode = 'sneak';
g.hold({ sneak: true });
g.run(0.3);
check('mata kucing berkilau di sorotan saat menghadap pemilik', ctx.flashlight.glint === true);
g.hold({});

section('kenakalan malam');
g.play('malam-hari');
g.hide();
const knead = ctx.interaction.items.find((i) => i.label.toLowerCase().includes('injak') && i.surfaceY !== undefined && i.position.y > 0.4 && i.position.x < -4);
const clock = ctx.interaction.items.find((i) => /jam/i.test(i.label));
check('kneading tersedia di atas pemilik tidur; jam beker di nakas', !!knead && !!clock);
g.park(knead.position.x + 0.1, knead.surfaceY, knead.position.z);
cat.mesh.position.y = knead.surfaceY;
g.step();
const c0 = ctx.state.chaos;
g.press('interact');
g.run(4, () => ctx.state.chaos > c0 && !cat.action);
check(`kneading: +${MISCHIEF.knead.CHAOS} Chaos, meter terbangun +${N.KNEAD_WAKE}`, ctx.state.chaos - c0 === MISCHIEF.knead.CHAOS && n().wake >= N.KNEAD_WAKE - 5, `wake ${n().wake.toFixed(1)}`);
g.play('malam-hari');
g.hide();
const clk = ctx.interaction.items.find((i) => /jam/i.test(i.label));
g.park(clk.position.x + 0.1, clk.surfaceY, clk.position.z);
cat.mesh.position.y = clk.surfaceY;
g.step();
g.press('interact');
g.run(4, () => ctx.state.chaos > 0 && !cat.action);
check(`jam beker: +${MISCHIEF.alarmClock.CHAOS} Chaos, suara ${MISCHIEF.alarmClock.NOISE_RADIUS} m, berdering`, ctx.state.chaos === MISCHIEF.alarmClock.CHAOS && g.heard('alarmRing').length === 1);
g.run(2);
check('dering di samping kasur membangunkan pemilik', !o.asleep);

section('camilan tengah malam');
g.play('malam-hari');
g.hide();
ctx.time = N.SNACK_AT - 0.5;
g.run(1);
check(`detik ${N.SNACK_AT}: bangun sendiri (tanpa menaikkan pengali)`, !o.asleep && o.wakeReason === 'snack' && n().mult === 1);
g.run(N.SIT_UP_TIME + 0.2);
g.run(40, () => o.activity === 'snack' && o.phase === 'do');
check('berjalan ke kulkas dengan senter', o.activity === 'snack' && o.flashlightOn && Math.hypot(o.mesh.position.x - N.SNACK_SPOT.x, o.mesh.position.z - N.SNACK_SPOT.z) < 0.4);
g.run(N.SNACK_DURATION + 30, () => o.asleep);
check(`${N.SNACK_DURATION} dtk di kulkas, lalu kembali tidur`, o.asleep && n().snackDone);
g.run(30);
check('camilan hanya sekali per level', o.asleep);

section('matahari terbit');
g.play('malam-hari');
g.hide();
ctx.state.timeLeft = 0.5;
g.run(1);
check('waktu habis → matahari terbit dulu (kontrol dikunci, belum layar hasil)', !!n().dawn && !ctx.state.isGameOver);
g.run(N.DAWN_DURATION + 0.5);
check(`setelah ${N.DAWN_DURATION} dtk: pemilik bangun pagi, layar hasil "Pagi telah tiba!"`, ctx.state.isGameOver && g.results && /Pagi/.test(g.results.reason) && o.activity === 'morning');

finish();
