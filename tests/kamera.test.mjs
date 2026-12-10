// Kelompok "kamera": orbit third-person (GDD §3 Kamera): mouse & zoom,
// batas pitch, sensitivitas & balik Y, auto-recenter, spring arm (tidak
// pernah menembus dinding), perabot memudar, kamera KETAHUAN, getaran.
import { check, section, finish } from './support/check.mjs';
import { createGame } from './support/harness.mjs';
import { seed } from './support/random.mjs';
import { CAMERA, CAMERA_OCCLUSION, ROOM_HALF_W, ROOM_HALF_D, ROOM } from '../js/config.js';
import { triggerShake, snapCameraBehind } from '../js/core/camera.js';
import { isWalkable } from '../js/systems/navGrid.js';
import { startCapture } from '../js/systems/capture.js';

// Segmen vs kotak penghalang kamera (memperhitungkan minY: ambang atas pintu
// mulai 2 m, jadi kamera boleh lewat di bawahnya)
function crossesBlocker(a, b, box) {
  let t0 = 0;
  let t1 = 1;
  const axes = [[a.x, b.x - a.x, box.minX, box.maxX], [a.y, b.y - a.y, box.minY || 0, box.topHeight], [a.z, b.z - a.z, box.minZ, box.maxZ]];
  for (const [o, d, lo, hi] of axes) {
    if (Math.abs(d) < 1e-9) {
      if (o <= lo || o >= hi) return false;
      continue;
    }
    let u = (lo - o) / d;
    let v = (hi - o) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u);
    t1 = Math.min(t1, v);
    if (t0 >= t1) return false;
  }
  return true;
}

const g = await createGame({ seedValue: 404 });
const { ctx } = g;
const rig = ctx.camRig;
const cam = ctx.camera.position;
const DEG = Math.PI / 180;
const cat = ctx.cat;

function setup(x = -2.5, z = 1.0) {
  g.play('senin-pagi');
  ctx.owner.away = true;
  g.park(x, 0, z);
  cat.yaw = Math.PI;
  snapCameraBehind(ctx);
  g.run(0.5);
}

section('orbit & input mouse');
setup();
check(`jarak awal ${CAMERA.DISTANCE} m, pitch ${CAMERA.PITCH_DEFAULT_DEG}°`, Math.abs(rig.zoom - CAMERA.DISTANCE) < 0.05 && Math.abs(rig.pitch - CAMERA.PITCH_DEFAULT_DEG * DEG) < 0.01);
const armNow = cam.distanceTo(rig.focus);
check('kamera di lengan orbit dari titik fokus (ruang terbuka)', Math.abs(armNow - rig.zoom) < 0.1, armNow.toFixed(2));
check('kamera di belakang kucing (yaw 0 → kamera di +Z)', cam.z > cat.mesh.position.z + 1);
const y0 = rig.yaw;
ctx.input.mouseDX = 100;
g.step();
check('mouse ke kanan memutar yaw (sens × px)', Math.abs(y0 - rig.yaw - 100 * CAMERA.MOUSE_SENSITIVITY) < 1e-6);
for (let i = 0; i < 30; i++) {
  ctx.input.mouseDY = 400;
  g.step();
}
check(`pitch dibatasi ≤ ${CAMERA.PITCH_MAX_DEG}°`, Math.abs(rig.pitch - CAMERA.PITCH_MAX_DEG * DEG) < 1e-6);
for (let i = 0; i < 30; i++) {
  ctx.input.mouseDY = -400;
  g.step();
}
check(`pitch dibatasi ≥ ${CAMERA.PITCH_MIN_DEG}° (tidak menembus lantai)`, Math.abs(rig.pitch - CAMERA.PITCH_MIN_DEG * DEG) < 1e-6 && cam.y >= CAMERA.FLOOR_MIN - 1e-6);
for (let i = 0; i < 20; i++) {
  ctx.input.wheel = 1000;
  g.step();
}
check(`roda mouse: zoom ≤ ${CAMERA.MAX_DISTANCE} m`, rig.distance === CAMERA.MAX_DISTANCE);
for (let i = 0; i < 40; i++) {
  ctx.input.wheel = -1000;
  g.step();
}
check(`zoom ≥ ${CAMERA.MIN_DISTANCE} m`, rig.distance === CAMERA.MIN_DISTANCE);

section('sensitivitas & balik sumbu Y (Pengaturan)');
setup();
const turn = (sens, invert) => {
  ctx.save.settings.sensitivity = sens;
  ctx.save.settings.invertY = invert;
  rig.pitch = 0.5;
  const a = rig.yaw;
  ctx.input.mouseDX = 100;
  ctx.input.mouseDY = 20;
  g.step();
  return [Math.abs(rig.yaw - a), rig.pitch - 0.5];
};
const [t1, p1] = turn(1, false);
const [t2] = turn(2, false);
const [, p3] = turn(1, true);
check('sensitivitas ×2 → putaran ×2', Math.abs(t2 / t1 - 2) < 0.01);
check('balik sumbu Y membalik arah pitch', Math.sign(p3) === -Math.sign(p1) && p1 !== 0);
ctx.save.settings.sensitivity = 1;
ctx.save.settings.invertY = false;

section('auto-recenter (GDD §3)');
setup();
rig.yaw = 1.2; // kamera menyamping
rig.mouseIdle = 0;
cat.yaw = Math.PI; // berjalan menjauhi kamera: belakang kucing = yaw 0
g.hold({ forward: true });
// "maju" mengikuti kamera, jadi arahkan kucing lewat yaw-nya: cukup cek perilaku kamera
g.run(CAMERA.RECENTER_DELAY - 0.5);
const before = rig.yaw;
check(`belum berputar sebelum ${CAMERA.RECENTER_DELAY} dtk mouse diam`, Math.abs(before - 1.2) < 1e-6 || Math.abs(before - 1.2) < 0.05);
g.run(2.5);
g.hold({});
const behind = cat.yaw + Math.PI;
const diff = Math.abs(Math.atan2(Math.sin(behind - rig.yaw), Math.cos(behind - rig.yaw)));
check('mouse diam + kucing berjalan → kamera kembali ke belakang kucing', diff < 0.3, diff.toFixed(2));

section('spring arm: kamera tidak pernah menembus dinding');
seed(4040);
let bad = 0;
let samples = 0;
let worst = '';
for (let n = 0; n < 60; n++) {
  const x = -6.8 + Math.random() * 13.6;
  const z = -4.8 + Math.random() * 9.6;
  if (!isWalkable(ctx.nav, x, z)) continue;
  g.play('senin-pagi');
  ctx.owner.away = true;
  g.park(x, 0, z);
  for (let k = 0; k < 8; k++) {
    rig.yaw = (k / 8) * Math.PI * 2;
    rig.pitch = (10 + Math.random() * 40) * DEG;
    rig.distance = CAMERA.MAX_DISTANCE;
    for (let i = 0; i < 40; i++) g.step();
    samples++;
    const inside = Math.abs(cam.x) < ROOM_HALF_W && Math.abs(cam.z) < ROOM_HALF_D && cam.y > 0 && cam.y < ROOM.HEIGHT;
    const crosses = ctx.cameraBlockers.some((b) => crossesBlocker(rig.focus, cam, b));
    if (!inside || crosses) {
      bad++;
      worst = `kucing (${x.toFixed(1)}, ${z.toFixed(1)}) yaw ${rig.yaw.toFixed(1)} → kamera (${cam.x.toFixed(2)}, ${cam.y.toFixed(2)}, ${cam.z.toFixed(2)})`;
    }
  }
}
check(`${samples} posisi × arah: kamera selalu di dalam rumah & tidak di balik dinding dalam`, bad === 0 && samples > 200, bad ? `${bad} salah, mis. ${worst}` : `${samples}`);
g.play('senin-pagi');
ctx.owner.away = true;
g.park(-6.7, 0, 2.0); // menempel dinding barat
rig.yaw = -Math.PI / 2; // kamera ke barat (ke arah dinding)
rig.distance = CAMERA.MAX_DISTANCE;
g.run(1);
check('menempel dinding: lengan memendek', cam.distanceTo(rig.focus) < 1.0 && cam.x > -ROOM_HALF_W + CAMERA.WALL_MARGIN - 0.05, cam.distanceTo(rig.focus).toFixed(2));
rig.yaw = Math.PI / 2; // kamera menjauh dari dinding
g.run(3);
check('menjauh dari dinding: lengan memanjang lagi pelan', cam.distanceTo(rig.focus) > 3.0);

section('perabot penghalang memudar');
g.play('senin-pagi');
ctx.owner.away = true;
// Kucing di belakang rak buku (x −1,55..−0,75, z 4,7..5) dilihat dari ruang tamu
g.park(-1.15, 0, 4.45);
rig.yaw = Math.PI; // kamera di −Z dari kucing; rak buku di +Z, jadi tidak menghalangi
g.run(1);
const shelfEntry = () => ctx.furnitureRefs.fadeables.find((e) => e.colliders.some((b) => b.topHeight > 1.7 && b.minX < -1 && b.maxX > -1.3 && b.minZ > 4.5));
const fadeFree = shelfEntry() ? shelfEntry().fade : -1;
g.park(-3.0, 0, 2.5); // di belakang sofa? gunakan meja/rak: kucing di balik kursi baca
g.play('senin-pagi');
ctx.owner.away = true;
g.park(-4.6, 0, 3.4); // di balik kursi baca (x −4,88..−4,32, z 2,52..3,07) dilihat dari −Z
rig.yaw = Math.PI;
rig.pitch = 8 * DEG;
rig.distance = 2.6;
g.run(1.5);
const chairEntry = ctx.furnitureRefs.fadeables.find((e) => e.colliders.some((b) => Math.abs(b.minX + 4.88) < 0.05));
check('perabot di antara kamera & kucing memudar', !!chairEntry && chairEntry.fade < 0.5, chairEntry ? chairEntry.fade.toFixed(2) : 'tidak ditemukan');
check(`opasitas pudar ${CAMERA_OCCLUSION.FADE_OPACITY}`, !!chairEntry && Math.abs(chairEntry.fade - CAMERA_OCCLUSION.FADE_OPACITY) < 0.05);
rig.yaw = 0;
g.run(1.5);
check('tidak menghalangi lagi → kembali utuh', chairEntry.fade === 1);
check('perabot yang tidak menghalangi tetap utuh', fadeFree === -1 || fadeFree === 1);
// Perabot yang diinjak kucing tidak memudar
g.play('senin-pagi');
ctx.owner.away = true;
g.park(2.0, 0.45, 1.6); // di atas dudukan sofa
rig.pitch = 60 * DEG;
g.run(1);
const sofaEntry = ctx.furnitureRefs.fadeables.find((e) => e.colliders.some((b) => b.crawlHeight === 0.28 && b.minX === 1));
check('perabot yang sedang diinjak kucing tidak memudar', !sofaEntry || sofaEntry.fade > 0.9);

section('kamera KETAHUAN');
g.play('senin-pagi');
const o = ctx.owner;
g.park(o.mesh.position.x + 0.8, 0, o.mesh.position.z + 0.8);
startCapture(ctx);
g.run(0.6);
check('kamera berputar ke samping pemilik & kucing', rig.capture > 0.9);
const mid = { x: (o.mesh.position.x + cat.mesh.position.x) / 2, z: (o.mesh.position.z + cat.mesh.position.z) / 2 };
check('fokus di antara pemilik & kucing', Math.hypot(rig.focus.x - mid.x, rig.focus.z - mid.z) < 0.5);
g.run(6, () => !ctx.capture.active);
g.run(0.3);
check('setelah respawn di keranjang: kamera normal lagi', !ctx.capture.active && rig.capture === 0);

section('getaran');
setup();
triggerShake(ctx.cameraShake, 0.05, 0.3);
g.step();
check('getaran menggeser kamera sesaat', ctx.cameraShake.offset.length() > 0.001);
g.run(0.4);
check('getaran berhenti setelah durasinya', ctx.cameraShake.offset.length() === 0);

finish();
