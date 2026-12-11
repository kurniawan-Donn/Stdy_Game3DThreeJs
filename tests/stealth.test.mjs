// Kelompok "stealth": alat sembunyi & hal lucu (GDD §5, §11, §12):
// kardus, ikon mata HUD, robot vacuum (menumpang, menyingkir, tidak
// melukai), bola benang, catnip/zoomies, tidur di sinar matahari, loaf.
import { check, section, finish } from './support/check.mjs';
import { createGame } from './support/harness.mjs';
import { HIDE_BOX, RIDE, YARN, CATNIP, SUN_ZONES, SUN_NAP, IDLE, STAMINA, SUSPICION as S, PLAYER, VACUUM } from '../js/config.js';
import { enterBox } from '../js/entities/hideBox.js';
import { hideStatus } from '../js/systems/hiding.js';
import { senseCat } from '../js/systems/perception.js';
import { scoreMischief } from '../js/systems/chaos.js';
import { startCapture } from '../js/systems/capture.js';
import * as THREE from 'three';

const g = await createGame({ seedValue: 606 });
const { ctx } = g;
const o = ctx.owner;
const cat = ctx.cat;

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
}

section('kardus (GDD §12)');
g.play('senin-pagi');
o.away = true;
check(`${HIDE_BOX.POSITIONS.length} kardus sesuai denah`, ctx.hideBoxes.length === 4 && ctx.hideBoxes.every((b, i) => Math.hypot(b.mesh.position.x - HIDE_BOX.POSITIONS[i].x, b.mesh.position.z - HIDE_BOX.POSITIONS[i].z) < 0.01));
const box = ctx.hideBoxes[0]; // K1 ruang tamu (−4,3; 0,05)
g.park(box.mesh.position.x, 0, box.mesh.position.z + 0.45);
g.step();
check('dekat kardus: prompt "Masuk kardus"', ctx.interaction.current && ctx.interaction.current.label === 'Masuk kardus');
g.press('interact');
check('E = masuk kardus (kucing tak terlihat, bunyi)', cat.inBox === box && !cat.mesh.visible && g.heard('boxIn').length === 1);
check('di dalam kardus: ikon mata tertutup (tersembunyi)', hideStatus(ctx).hidden);
ctx.camRig.yaw = Math.PI; // maju = +Z
const b0 = box.mesh.position.clone();
g.hold({ forward: true });
g.run(0.6);
g.hold({});
const moved = box.mesh.position.distanceTo(b0);
check('kardus ikut bergerak, pelan (kecepatan mengendap)', moved > 0.3 && moved < PLAYER.SNEAK_SPEED * 0.6 + 0.05, moved.toFixed(2));
g.press('jump');
g.run(0.3);
check('di dalam kardus tidak bisa melompat', cat.mesh.position.y < 0.01);
check('langkah di dalam kardus senyap', g.noises.filter((n) => n.source.startsWith('step') && n.radius > 0).length === 0);
// Pemilik melihat kardus diam vs bergerak
standOwner(box.mesh.position.x, box.mesh.position.z + 2.0, Math.PI); // di ruang tamu, menghadap −Z ke kardus
const eye = { x: o.mesh.position.x, y: 1.6, z: o.mesh.position.z };
g.run(0.3);
const still = senseCat(ctx, eye, Math.PI);
check('kardus diam di depan pemilik: tidak dicurigai sama sekali', still.inCone && still.visibility === 0);
ctx.camRig.yaw = Math.PI; // maju = +Z, mendekati pemilik
g.hold({ forward: true });
g.step();
g.step();
const movingSense = senseCat(ctx, eye, Math.PI);
g.hold({});
check(`kardus bergerak dalam pandangan: terlihat (curiga ×${HIDE_BOX.MOVE_GAIN_MULT})`, movingSense.boxMoving && movingSense.visibility > 0);
o.away = true;
g.press('interact');
check('E lagi = keluar lewat sisi depan', !cat.inBox && cat.mesh.visible && g.heard('boxOut').length === 1);
check('kardus yang ditinggal: bisa dinaiki (0,40 m)', Math.abs(box.collider.topHeight - HIDE_BOX.HEIGHT) < 0.01 || Math.abs(box.collider.topHeight - 0.4) < 0.01);
// Masuk kardus di depan mata pemilik tidak menyelamatkan
const box2 = () => ctx.hideBoxes[1]; // K2 (0,2; 4,55)
function enterInView(state) {
  g.play('senin-pagi');
  const b = box2();
  g.park(b.mesh.position.x - 0.45, 0, b.mesh.position.z);
  standOwner(b.mesh.position.x - 2.0, b.mesh.position.z, Math.PI / 2, state);
  o.meter = state === 'chase' ? S.MAX : 20;
  o.attention = { x: b.mesh.position.x - 0.45, z: b.mesh.position.z };
  ctx.state.invulnerableTimer = 0;
  g.run(0.1);
  const seenRecently = ctx.time - (o.lastSeenAt ?? -99) <= HIDE_BOX.ENTER_GRACE;
  g.press('interact');
  return seenRecently && !!cat.inBox;
}
check(`saat dikejar: masuk kardus ≤ ${HIDE_BOX.ENTER_GRACE} dtk setelah terlihat`, enterInView('chase'));
check('→ kardus "ketahuan"', cat.inBox && cat.inBox.compromised);
g.run(4, () => ctx.capture.active);
check('pemilik tetap mengejar & menangkap, kardus diangkat & dilempar', ctx.capture.active && !cat.inBox && box2().tossed);
enterInView('curious');
g.run(3);
check(
  'pemilik curiga (belum mengejar) melihat kucing masuk kardus → tidak selamat (bug #1, diperbaiki v1.0.1)',
  ctx.capture.active || o.state === 'chase' || (!!cat.inBox && cat.inBox.compromised)
);
// …tetapi kardus kembali aman setelah pemilik kembali ke rutinitas tanpa melihatnya
g.run(10, () => ctx.capture.active);
check('setelah ketahuan & tertangkap, kardus berikutnya kembali aman (status ketahuan tidak menempel)', (() => {
  g.run(6, () => !ctx.capture.active);
  g.play('senin-pagi');
  o.away = true;
  const b = ctx.hideBoxes[0];
  g.park(b.mesh.position.x, 0, b.mesh.position.z + 0.45);
  g.step();
  g.press('interact');
  o.away = false;
  return !!cat.inBox && !cat.inBox.compromised && hideStatus(ctx).hidden;
})());

section('ikon mata HUD (GDD §12)');
g.play('senin-pagi');
g.park(-3, 0, 2.5);
standOwner(-3, 0.5, 0);
o.attention = { x: -3, z: 2.5 };
g.run(0.1);
check('terlihat penuh: mata terbuka', __els['hide-status'].className.includes('open'));
g.hide();
o.away = true;
g.run(0.1);
check('tidak terlihat: ikon kosong', __els['hide-status'].className === 'hide-eye');
g.park(-1.5, 0, -0.9); // lorong gelap
g.run(0.1);
check('area gelap: tanda bulan di ikon mata', __els['dark-status'].classList.contains('active'));

section('robot vacuum (GDD §12)');
g.play('senin-pagi', { parkRobots: false });
o.away = true;
const robot = ctx.obstacles[0];
check(`robot Ø ${(VACUUM.RADIUS * 2).toFixed(2)} m berkeliaran ${VACUUM.BASE_SPEED} m/s`, Math.abs(VACUUM.RADIUS * 2 - 0.34) < 0.01 && VACUUM.BASE_SPEED === 0.6);
const r0 = robot.mesh.position.clone();
g.hide();
g.run(3);
check('robot bergerak sendiri', robot.mesh.position.distanceTo(r0) > 0.5);
// Menumpang: jatuh ke atas robot
robot.mesh.position.set(-3, 0, 2.5);
robot.speed = 0;
g.park(-3, 0.6, 2.5);
cat.isGrounded = false;
cat.vel.set(0, 0, 0);
g.run(0.6);
check('mendarat di atas robot = menumpang (bunyi bip)', cat.riding === robot && g.heard('robotBeep').length >= 1);
robot.speed = VACUUM.BASE_SPEED;
const rr = robot.mesh.position.clone();
g.hold({ forward: true });
g.run(1);
g.hold({});
check('menumpang: ikut robot, WASD tidak mengarahkan', cat.riding === robot && Math.hypot(cat.mesh.position.x - robot.mesh.position.x, cat.mesh.position.z - robot.mesh.position.z) < 0.05);
check('menumpang: langkah senyap', g.noises.filter((n) => n.source.startsWith('step') && n.radius > 0).length === 0);
g.press('jump');
g.run(0.6);
check('Spasi = turun', !cat.riding);
check(`pemilik melihat kucing menumpang: curiga ×${RIDE.SUSPICION_MULT}`, RIDE.SUSPICION_MULT === 0.5);
// Robot tidak mendorong kucing di lantai
g.play('senin-pagi', { parkRobots: false });
o.away = true;
const rb = ctx.obstacles[0];
g.park(-3, 0, 2.0);
rb.mesh.position.set(-3, 0, 3.2);
rb.heading = Math.PI; // menuju −Z, ke arah kucing
const c0 = cat.mesh.position.clone();
let minGap = 9;
g.run(4, () => {
  minGap = Math.min(minGap, Math.hypot(rb.mesh.position.x - cat.mesh.position.x, rb.mesh.position.z - cat.mesh.position.z));
  return false;
});
check('robot berbelok sebelum menabrak kucing (tidak mendorong)', cat.mesh.position.distanceTo(c0) < 0.05 && minGap > PLAYER.RADIUS + VACUUM.RADIUS - 0.05, minGap.toFixed(2));
check('robot tidak melukai (tidak ada KETAHUAN)', !ctx.capture.active && ctx.state.lives === 3);
// Saat dikejar, robot di dekatnya menyingkir/berhenti
g.play('senin-pagi', { parkRobots: false });
const rc = ctx.obstacles[0];
rc.mesh.position.set(-3, 0, 2.5);
g.park(-1.5, 0, 3.5);
standOwner(-1.5, 1.0, 0, 'chase');
o.meter = S.MAX;
o.attention = { x: -1.5, z: 3.5 };
ctx.state.invulnerableTimer = 99; // jangan sampai tertangkap
g.run(2);
const yieldPos = rc.mesh.position.clone();
g.run(1);
check('saat pemilik mengejar: robot di dekatnya menyingkir lalu diam', !!rc.yield && rc.mesh.position.distanceTo(yieldPos) < 0.05);
o.state = 'routine';
o.meter = 0;
g.hide();
g.run(VACUUM.YIELD_RESUME_DELAY + 1.5);
check(`kejaran selesai: robot berkeliaran lagi setelah ${VACUUM.YIELD_RESUME_DELAY} dtk`, !rc.yield && rc.mesh.position.distanceTo(yieldPos) > 0.2);

section('bola benang (GDD §12)');
g.play('senin-pagi');
o.away = true;
const yarnItem = ctx.interaction.items.find((i) => i.label === 'Tendang');
const yarn = ctx.yarnBalls[0];
const y0 = yarn.mesh.position.clone();
g.park(y0.x + 0.3, 0, y0.z);
cat.yaw = -Math.PI / 2; // menghadap −X, ke arah bola
g.step();
check(`${YARN.POSITIONS.length} bola; dekat bola: prompt "Tendang"`, ctx.yarnBalls.length === 2 && ctx.interaction.current === yarnItem);
g.press('interact');
g.run(5);
const rolled = yarn.mesh.position.distanceTo(y0);
check('E = tendang, bola menggelinding ±1,7 m', rolled > 1.0 && rolled < 2.6, rolled.toFixed(2));
const yn = g.noises.filter((n) => n.radius === YARN.NOISE_RADIUS);
check(`bola berhenti → suara ${YARN.NOISE_RADIUS} m (pengalih)`, yn.length === 1);
check('bisa ditendang berulang', (() => {
  g.park(yarn.mesh.position.x + 0.3, 0, yarn.mesh.position.z);
  cat.yaw = -Math.PI / 2;
  g.run(YARN.COOLDOWN + 0.1);
  return ctx.interaction.current === yarnItem;
})());

section('catnip & zoomies (GDD §11)');
g.play('senin-pagi');
o.away = true;
check('satu catnip per level di samping meja kerja', Math.hypot(ctx.catnip.mesh.position.x - CATNIP.POSITION.x, ctx.catnip.mesh.position.z - CATNIP.POSITION.z) < 0.05);
g.park(CATNIP.POSITION.x, 0, CATNIP.POSITION.z);
g.step();
check('dimakan otomatis saat disentuh → zoomies', cat.zoomiesT > CATNIP.ZOOMIES_DURATION - 0.2 && g.heard('catnip').length === 1);
g.park(-2.5, 0, 4.2);
ctx.camRig.yaw = 0;
ctx.stamina.value = 50;
g.hold({ forward: true });
g.run(0.6);
const zs = Math.hypot(cat.vel.x, cat.vel.z);
g.hold({});
check(`zoomies: ${CATNIP.SPEED} m/s, langkah senyap, stamina tidak terkuras`, Math.abs(zs - CATNIP.SPEED) < 0.3 && ctx.stamina.value >= 50 && g.noises.filter((n) => n.source.startsWith('step') && n.radius > 0).length === 0, zs.toFixed(2));
g.run(CATNIP.ZOOMIES_DURATION);
check(`berakhir setelah ${CATNIP.ZOOMIES_DURATION} dtk`, cat.zoomiesT <= 0);
check('tidak muncul lagi di level yang sama', !ctx.catnip.active && ctx.catnip.mesh.visible === false);

section('tidur di sinar matahari (GDD §12)');
g.play('senin-pagi');
o.away = true;
const sun = SUN_ZONES[0];
g.park(sun.x, 0, sun.z);
ctx.stamina.value = 20;
g.run(0.2);
check('di berkas matahari: prompt "Tahan E: Tidur"', ctx.interaction.current && ctx.interaction.current.label.includes('Tidur'));
ctx.input.keys.KeyE = true;
g.run(SUN_NAP.HOLD_TIME + 0.2);
ctx.input.keys.KeyE = false;
check(`tahan E ${SUN_NAP.HOLD_TIME} dtk → tidur (menguap)`, cat.sleeping && g.heard('catYawn').length === 1);
const st1 = ctx.stamina.value;
g.run(1);
check(`stamina pulih ${STAMINA.SUN_NAP_REGEN_PER_SEC}/dtk`, Math.abs(ctx.stamina.value - st1 - STAMINA.SUN_NAP_REGEN_PER_SEC) < 1, (ctx.stamina.value - st1).toFixed(1));
standOwner(sun.x + 1.8, sun.z, -Math.PI / 2);
o.attention = { x: sun.x, z: sun.z };
g.run(1);
check('pemilik melihat kucing tidur: tidak curiga', o.meter < 1 && o.sense.ignoredSleep);
scoreMischief(ctx, 'tissue', new THREE.Vector3(sun.x + 0.5, 0, sun.z));
o.meter = 0;
g.run(0.5);
check(`kecuali ada kekacauan baru ≤ ${SUN_NAP.RECENT_CHAOS_RADIUS} m dalam ${SUN_NAP.RECENT_CHAOS_WINDOW} dtk`, o.meter > 1);
o.away = true;
g.hold({ forward: true });
g.step();
g.hold({});
check('bangun dengan input gerak', !cat.sleeping);

section('loaf & animasi idle (GDD §12)');
g.play('senin-pagi');
o.away = true;
g.park(-2.5, 0, 3.0);
g.run(IDLE.LOAF_DELAY - 0.5);
check(`belum loaf sebelum ${IDLE.LOAF_DELAY} dtk`, !cat.loaf);
g.run(1);
check(`diam ${IDLE.LOAF_DELAY} dtk → loaf, ♥ melayang`, cat.loaf);
g.run(3);
check('ikon ♥ kecil melayang saat loaf', g.floated('heart').length >= 1);
g.hold({ forward: true });
g.step();
g.hold({});
check('bergerak → loaf berhenti', !cat.loaf);

finish();
