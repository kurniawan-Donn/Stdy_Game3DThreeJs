// Kelompok "pemilik": AI pemilik rumah (GDD §8, §9): penglihatan (kerucut,
// jangkauan, mengendap, gelap, jarak dekat, line-of-sight, kolong),
// meter curiga, pendengaran, state, rutinitas & navigasi, kejar & raih,
// tempat tinggi, alur KETAHUAN & nyawa.
import { check, section, finish } from './support/check.mjs';
import { createGame } from './support/harness.mjs';
import { OWNER, PERCEPTION, SUSPICION as S, CHASE, CAPTURE, BASKET, GAME, OWNER_ROUTINE as R, RESULTS, HIDE_SPOT } from '../js/config.js';
import { senseCat } from '../js/systems/perception.js';
import { ownerHearNoise } from '../js/entities/owner/index.js';
import { isWalkable } from '../js/systems/navGrid.js';
import { isPositionFree } from '../js/systems/collision.js';
import { startCapture } from '../js/systems/capture.js';
import { hideSpotOf } from '../js/systems/hiding.js';

const g = await createGame({ seedValue: 505 });
const { ctx } = g;
const o = ctx.owner;
const cat = ctx.cat;
const DEG = Math.PI / 180;

// Pemilik berdiri diam di (x, z) menghadap yaw (yaw 0 = menghadap +Z)
function standOwner(x, z, yaw, state = 'curious') {
  o.away = false;
  o.asleep = false;
  o.mesh.visible = true;
  o.mesh.position.set(x, 0, z);
  o.yaw = yaw;
  o.mesh.rotation.y = yaw;
  o.headYaw = 0;
  o.pose = 'stand';
  o.state = state;
  o.stateT = 0;
  o.meter = 0;
  o.path = null;
  o.attention = { x, z: z + 1 };
}
// Pandangan dari mata pemilik berdiri di (x, z) ke arah yaw
const eye = (x, z) => ({ x, y: OWNER.EYE_HEIGHT_STAND, z });
function sees(ex, ez, yaw, cx, cz, opts = {}) {
  g.park(cx, opts.y || 0, cz);
  cat.yaw = 0;
  cat.moveMode = opts.sneak ? 'sneak' : 'walk';
  cat.parts.bodyPivot.scale.y = opts.sneak ? 0.7 : 1;
  const r = senseCat(ctx, eye(ex, ez), yaw);
  cat.moveMode = 'walk';
  cat.parts.bodyPivot.scale.y = 1;
  return r;
}

g.play('senin-pagi');
ctx.owner.away = true;

section('penglihatan (GDD §8)');
// Ruang tamu terbuka: mata di (−3, 0,5) menghadap +Z
check('kucing 2 m di depan: terlihat', sees(-3, 0.5, 0, -3, 2.5).visibility === 1);
const halfA = OWNER.VISION_ANGLE_DEG / 2;
const at = (deg, d) => [-3 + Math.sin(deg * DEG) * d, 0.5 + Math.cos(deg * DEG) * d];
check(`kerucut ${OWNER.VISION_ANGLE_DEG}°: ${halfA - 3}° dari sumbu terlihat`, sees(-3, 0.5, 0, ...at(halfA - 3, 2)).visibility > 0);
check(`${halfA + 3}° dari sumbu: tidak terlihat`, sees(-3, 0.5, 0, ...at(halfA + 3, 2)).visibility === 0);
check('di belakang (2 m): tidak terlihat', sees(-3, 2.5, 0, -3, 0.5).visibility === 0);
check(`jangkauan ${OWNER.VISION_RANGE} m: 3,0 m terlihat, 3,4 m tidak`, sees(-3, 0.5, 0, -3, 3.5).visibility > 0 && sees(-3, 0.5, 0, -3, 3.9).visibility === 0);
check(`mengendap ×${PERCEPTION.SNEAK_RANGE_MULT}: 2,0 m tidak terlihat, 1,4 m terlihat`, sees(-3, 0.5, 0, -3, 2.5, { sneak: true }).visibility === 0 && sees(-3, 0.5, 0, -3, 1.9, { sneak: true }).visibility > 0);
check(`jarak < ${PERCEPTION.CLOSE_RANGE} m: terlihat walau di belakang`, sees(-3, 1.0, 0, -3, 0.55).visibility > 0);
// Lorong gelap (z −1,5..−0,3): jangkauan ×0,7 = 2,24 m
const darkR = OWNER.VISION_RANGE * PERCEPTION.DARK_RANGE_MULT;
check(`area gelap ×${PERCEPTION.DARK_RANGE_MULT}: ${(darkR - 0.2).toFixed(1)} m terlihat, ${(darkR + 0.2).toFixed(1)} m tidak`, sees(-4, -0.9, Math.PI / 2, -4 + darkR - 0.2, -0.9).visibility > 0 && sees(-4, -0.9, Math.PI / 2, -4 + darkR + 0.2, -0.9).visibility === 0);
// Dinding menghalangi: mata di lorong, kucing di kamar mandi di balik dinding (bukan lewat pintu)
check('dinding dalam menghalangi pandangan', sees(-2.3, -0.9, Math.PI, -2.3, -2.6).visibility === 0);
check('lewat bukaan pintu terlihat', sees(-3.4, -0.9, Math.PI, -3.4, -2.6).visibility > 0 || sees(-3.4, -0.9, Math.PI, -3.4, -2.4).visibility > 0);
// Lampu berdiri tidak menghalangi (occludes: false): kucing di balik tiang lampu (−5,4; 3,7)
check('lampu berdiri & tanaman tidak menghalangi', sees(-5.4, 2.0, 0, -5.4, 4.2).visibility > 0);
// Kucing di atas kulkas tetap terlihat dari bawah (perabot yang dipijak tidak menutupi)
check('kucing di atas kulkas terlihat dari dapur', sees(5.0, -2.0, Math.atan2(6.4 - 5, -4.7 + 2), 6.4, -4.7, { y: 1.8 }).visibility > 0);
// Kolong tempat sembunyi
// masuk kolong sofa sambil mengendap (dari depan sofa)
g.park(2.0, 0, 0.95);
ctx.camRig.yaw = Math.PI;
g.hold({ forward: true, sneak: true });
g.run(0.9);
g.hold({ sneak: true });
g.run(0.3);
const spot = hideSpotOf(cat);
const hid = senseCat(ctx, eye(2.0, 0.7), 0);
// Pemilik membungkuk memeriksa kolong ini (HIDE_SPOT.KNEEL_DURATION) → kucing ditarik keluar
standOwner(2.0, 0.75, 0, 'investigate');
o.phase = 'kneel';
o.checkingSpot = spot;
ctx.state.invulnerableTimer = 0;
g.run(HIDE_SPOT.KNEEL_DURATION + 0.3, () => ctx.capture.active);
const pulledOut = ctx.capture.active;
g.run(6, () => !ctx.capture.active);
g.hold({});
check('merendah di kolong sofa: tidak terlihat', !!spot && hid.visibility === 0 && hid.hiddenSpot);
check(`kecuali pemilik membungkuk memeriksa kolong itu (${HIDE_SPOT.KNEEL_DURATION} dtk) → ditarik keluar`, pulledOut);

section('meter curiga (GDD §8)');
g.play('senin-pagi');
function meterAfter(dist, sec, setup) {
  standOwner(-3, 0.5, 0);
  g.park(-3, 0, 0.5 + dist);
  if (setup) setup();
  o.attention = { x: -3, z: 0.5 + dist };
  const m0 = o.meter;
  g.run(sec);
  return o.meter - m0;
}
const nearGain = meterAfter(0.7, 0.25);
check(`≤ ${S.GAIN_NEAR_DIST} m: naik ${S.GAIN_NEAR}/dtk`, Math.abs(nearGain - S.GAIN_NEAR * 0.25) < 1.5, nearGain.toFixed(1));
const farGain = meterAfter(3.1, 0.5);
check(`di ujung jangkauan: ±${S.GAIN_FAR}/dtk`, farGain > S.GAIN_FAR * 0.5 * 0.7 && farGain < S.GAIN_FAR * 0.5 * 1.6, farGain.toFixed(1));
standOwner(-3, 0.5, 0);
o.meter = 30;
g.hide();
o.attention = { x: -3, z: 2 };
g.run(0.5);
check(`tidak melihat apa-apa: turun ${S.DECAY}/dtk`, Math.abs(30 - o.meter - S.DECAY * 0.5) < 0.6, (30 - o.meter).toFixed(2));
standOwner(-3, 0.5, 0);
g.park(-3, 0, 1.6);
o.attention = { x: -3, z: 1.6 };
g.clearLogs();
g.run(3, () => o.state === 'chase' || ctx.capture.active);
check('meter penuh → "!" mengejar + bunyi (sedekat ini langsung diraih)', (o.state === 'chase' || ctx.capture.active) && o.meter >= S.MAX && g.heard('alarm').length === 1);
// Kepergok sedang berbuat nakal = langsung 100
g.play('senin-pagi');
const tissue = ctx.interaction.items.find((i) => i.label === 'Tumpahkan tisu');
g.park(tissue.position.x + 0.2, tissue.surfaceY, tissue.position.z);
cat.mesh.position.y = tissue.surfaceY;
g.step();
standOwner(0.2, tissue.position.z, Math.PI / 2); // di ruang tamu, menghadap timur ke meja kopi
o.attention = { x: tissue.position.x, z: tissue.position.z };
g.press('interact');
g.run(0.2);
check('kepergok sedang berbuat nakal: meter langsung 100', o.meter >= S.MAX || o.state === 'chase');

section('pendengaran (GDD §8)');
g.play('senin-pagi');
function hear(ev, setup) {
  standOwner(0, 2.5, 0, 'routine');
  o.activity = 'window';
  if (setup) setup();
  const m0 = o.meter;
  ownerHearNoise(ctx, { x: 0, z: 2.5 + (ev.dist ?? 1), radius: ev.radius, source: ev.source });
  return { gain: o.meter - m0, state: o.state };
}
const glassH = hear({ radius: 4, source: 'mischief-glass' });
check('kenakalan (gelas 4 m): +40 & pergi menyelidiki', glassH.gain === 40 && glassH.state === 'investigate');
const stepH = hear({ radius: 2, source: 'step-run' });
check(`langkah lari (2 m): +${2 * S.NOISE_PER_METER * S.FOOTSTEP_MULT} & hanya menoleh (CURIGA)`, Math.abs(stepH.gain - 3) < 1e-9 && stepH.state === 'curious');
const meowH = hear({ radius: 4.8, source: 'meow' });
check(`meong: +${S.MEOW_GAIN} & menyelidiki`, meowH.gain === S.MEOW_GAIN && meowH.state === 'investigate');
const farH = hear({ radius: 2, source: 'mischief-tissue', dist: 2.5 });
check('di luar radius: tidak terdengar', farH.gain === 0 && farH.state === 'routine');
const capH = hear({ radius: 5, source: 'mischief-alarmClock' }, () => (o.meter = 70));
check(`suara saja tidak melewati ${S.NOISE_CAP} (tidak pernah langsung "!")`, o.meter === S.NOISE_CAP && capH.state !== 'chase');
const ann = hear({ radius: 4, source: 'mischief-glass' }, () => {
  ctx.meow.history.length = 0;
  ctx.meow.history.push(ctx.time, ctx.time, ctx.time);
});
check(`jengkel (meong 3×/30 dtk): kenaikan ×${S.ANNOYED_MULT} (gelas 40 → 60)`, ann.gain === 40 * S.ANNOYED_MULT, `${ann.gain}`);
ctx.meow.history.length = 0;
const awayH = hear({ radius: 4, source: 'mischief-glass' }, () => (o.away = true));
check('di toilet / di luar ruangan: tidak mendengar', awayH.gain === 0);

section('state CURIGA → MENYELIDIKI → rutinitas');
g.play('senin-pagi');
g.hide();
standOwner(-3, 0.5, 0, 'routine');
o.activity = 'window';
o.phase = 'do';
ownerHearNoise(ctx, { x: -3, z: 1.0, radius: 0.8, source: 'land' });
check('suara kecil: berhenti & menatap (CURIGA, ikon ?)', o.state === 'curious');
g.run(S.CURIOUS_LOOK_TIME + 0.3);
check(`meter < ${S.INVESTIGATE_AT}: setelah menatap ${S.CURIOUS_LOOK_TIME} dtk & meter habis → kembali rutinitas`, o.state === 'routine');
standOwner(-3, 0.5, 0, 'routine');
o.activity = 'window';
o.phase = 'do';
const p0 = o.mesh.position.clone();
ownerHearNoise(ctx, { x: -3, z: 3.5, radius: 4, source: 'mischief-glass' });
g.run(1.0);
const walked = o.mesh.position.distanceTo(p0);
check(`menyelidiki: berjalan ±${OWNER.INVESTIGATE_SPEED} m/s ke titik suara`, o.state === 'investigate' && walked > 1.0 && walked < 1.7, walked.toFixed(2));
g.run(12, () => o.state === 'routine');
check(`menoleh ${S.INVESTIGATE_LOOK_TIME} dtk di titik suara lalu kembali rutinitas`, o.state === 'routine' && g.heard('ownerHmm').length >= 1);

section('kejar & raih (GDD §8)');
g.play('senin-pagi');
standOwner(-3, 0.5, 0, 'chase');
o.meter = S.MAX;
g.park(-3, 0, 4.5);
o.attention = { x: -3, z: 4.5 };
cat.mesh.position.y = 0;
// ukur kecepatan lari pemilik dari jauh (kucing diam di luar jangkauan raih)
const q0 = o.mesh.position.clone();
g.run(0.5);
const v = o.mesh.position.distanceTo(q0) / 0.5;
check(`mengejar ${OWNER.CHASE_SPEED} m/s (antara kucing jalan & lari)`, Math.abs(v - OWNER.CHASE_SPEED) < 0.25, v.toFixed(2));
g.run(3, () => ctx.capture.active);
check(`meraih ≤ ${CHASE.CATCH_RADIUS} m → KETAHUAN`, ctx.capture.active);
// Tempat tinggi: kucing di atas kulkas (1,8 m) tidak bisa diraih
g.play('senin-pagi');
g.park(6.4, 1.8, -4.7);
standOwner(5.6, -3.8, Math.PI, 'chase');
o.meter = S.MAX;
o.attention = { x: 6.4, z: -4.7 };
g.run(CHASE.WAIT_UNDER_HIGH + 2, () => o.state !== 'chase');
check(`di atas kulkas: tidak diraih, menunggu ${CHASE.WAIT_UNDER_HIGH} dtk lalu menyerah (meter ${S.AFTER_CHASE_LEVEL})`, !ctx.capture.active && o.state === 'routine' && o.meter <= S.AFTER_CHASE_LEVEL + 0.01);
// Kolong: tidak bisa diraih
g.play('senin-pagi');
g.park(2.0, 0, 1.65);
cat.moveMode = 'sneak';
g.step();
standOwner(2.0, 0.6, 0, 'chase');
o.meter = S.MAX;
o.attention = { x: 2.0, z: 1.65 };
g.hold({ sneak: true });
g.run(CHASE.WAIT_UNDER_HIGH + 2, () => ctx.capture.active || o.state !== 'chase');
g.hold({});
check('di kolong sofa: tidak bisa diraih, pemilik akhirnya menyerah', !ctx.capture.active && o.state !== 'chase' && !!cat.underCrawl);
// Kehilangan jejak
g.play('senin-pagi');
standOwner(-3, 0.5, 0, 'chase');
o.meter = S.MAX;
o.attention = { x: -3, z: 2 };
g.hide();
g.run(S.LOSE_TRACK_TIME + 1, () => o.state !== 'chase');
check(`tidak melihat kucing ${S.LOSE_TRACK_TIME} dtk → rutinitas, meter ${S.AFTER_CHASE_LEVEL}`, o.state === 'routine' && Math.abs(o.meter - S.AFTER_CHASE_LEVEL) < 0.01);

section('KETAHUAN & nyawa (GDD §9)');
g.play('senin-pagi');
g.park(o.mesh.position.x + 0.7, 0, o.mesh.position.z + 0.7);
g.clearLogs();
const lives0 = ctx.state.lives;
startCapture(ctx);
check(`slow motion ×${CAPTURE.TIME_SCALE}, teks KETAHUAN!, dentum`, ctx.capture.timeScale === CAPTURE.TIME_SCALE && g.fx.includes('caught:true') && g.heard('caught').length === 1);
g.run(CAPTURE.SLOWMO_DURATION + 0.1);
check('desaturasi & fade ke hitam', g.fx.includes('desat') && g.fx.some((f) => f.startsWith('fade') && f !== 'fade0.0'));
g.run(CAPTURE.FADE_OUT + CAPTURE.BLACK_HOLD + CAPTURE.FADE_IN + 0.2);
check('kucing di keranjang (pojok barat laut ruang tamu)', !ctx.capture.active && Math.hypot(cat.mesh.position.x - BASKET.x, cat.mesh.position.z - BASKET.z) < 0.2);
check('nyawa −1', ctx.state.lives === lives0 - 1);
check('pemilik kembali rutinitas, meter 0', o.state === 'routine' && o.meter === 0);
check(`kebal ±${CAPTURE.INVULNERABLE} dtk`, ctx.state.invulnerableTimer > CAPTURE.INVULNERABLE - 0.8);
check(`total ${GAME.MAX_LIVES} nyawa`, GAME.MAX_LIVES === 3 && lives0 === 3);
// Nyawa habis → level gagal, 50% Chaos ke tabungan
g.play('senin-pagi');
ctx.state.chaos = 200;
const bank0 = ctx.save.chaosBank;
for (let k = 0; k < GAME.MAX_LIVES; k++) {
  ctx.state.invulnerableTimer = 0;
  g.park(o.mesh.position.x + 0.7, 0, o.mesh.position.z + 0.7);
  startCapture(ctx);
  g.run(5, () => !ctx.capture.active || ctx.state.isGameOver);
}
check('nyawa habis → layar hasil "Nyawa habis!"', ctx.state.isGameOver && g.results && g.results.reason === RESULTS.OUT_OF_LIVES_REASON && !g.results.won);
check(`hanya ${RESULTS.BANK_FRACTION_OUT_OF_LIVES * 100}% Chaos masuk tabungan`, g.results.banked === 100 && ctx.save.chaosBank === bank0 + 100);

section('rutinitas & navigasi (GDD §8)');
g.play('senin-pagi', { seedValue: 5050 });
ctx.state.timeLeft = 1e6; // level tidak berakhir selama uji rutinitas panjang
g.hide();
check('mulai bekerja di laptop (ruang kerja)', o.activity === 'work');
g.run(4);
check('duduk di kursi meja kerja', Math.hypot(o.mesh.position.x - R.SPOTS.desk.x, o.mesh.position.z - R.SPOTS.desk.z) < 0.3 && (o.pose === 'type' || o.pose === 'sit' || o.pose === 'stretch' || o.pose === 'glance'));
const acts = new Set();
let insideFurniture = 0;
let maxSpeed = 0;
let prev = o.mesh.position.clone();
let toiletSeen = 0;
let toiletVisits = 0;
let wasAway = false;
let doorClosedDuringToilet = true;
const dt = 1 / 60;
for (let i = 0; i < 60 * 600; i++) {
  g.step();
  acts.add(o.activity);
  const p = o.mesh.position;
  const sp = prev.distanceTo(p) / dt;
  // saat berjalan (bukan duduk di kursi kerja / berdiri di titik kegiatan)
  const atSpot = Object.values(R.SPOTS).some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.7);
  if (!o.away && sp > 0.3 && !atSpot && !isPositionFree(ctx.colliders.filter((b) => !b.door), p.x, p.z, OWNER.RADIUS * 0.5)) insideFurniture++;
  if (o.state === 'routine' && !o.away) maxSpeed = Math.max(maxSpeed, sp);
  prev = p.clone();
  if (o.activity === 'toilet' && o.away) {
    toiletSeen++;
    if (!wasAway) toiletVisits++;
    if (ctx.door.collider.topHeight === 0) doorClosedDuringToilet = false;
  }
  wasAway = o.activity === 'toilet' && o.away;
  if (ctx.state.isGameOver) break;
}
check('10 menit: kegiatan kerja, minum, jendela, lemari (acak berbobot)', acts.has('work') && acts.has('drink') && acts.has('window') && acts.has('bedroom'), [...acts].join(','));
check(`berjalan santai ≤ ${OWNER.WALK_SPEED} m/s`, maxSpeed <= OWNER.WALK_SPEED + 0.05, maxSpeed.toFixed(2));
check('saat berjalan tidak pernah menembus perabot', insideFurniture === 0, `${insideFurniture} frame`);
check(`toilet tepat sekali dalam 10 menit (maks. sekali per level)`, toiletVisits === 1, `${toiletVisits}×`);
check(`di toilet ±${OWNER.TOILET_DURATION} dtk, pintu kamar mandi tertutup`, Math.abs(toiletSeen / 60 - OWNER.TOILET_DURATION) < 2 && doorClosedDuringToilet, `${(toiletSeen / 60).toFixed(1)} dtk`);
check('bunyi siraman toilet', g.heard('flush').length === 1);

finish();
