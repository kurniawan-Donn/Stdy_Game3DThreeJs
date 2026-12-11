// Kelompok "kerangka": memastikan lingkungan uji sendiri benar (stub DOM,
// three, acak ber-seed, konteks game, langkah frame). Jika ini gagal, hasil
// kelompok lain tidak bisa dipercaya.
import * as THREE from 'three';
import { check, section, finish } from './support/check.mjs';
import { seed } from './support/random.mjs';
import { createGame } from './support/harness.mjs';
import { LEVELS } from '../js/levels/index.js';

section('lingkungan');
check('three r128 termuat (ES module)', THREE.REVISION === '128');
seed(42);
const a = [Math.random(), Math.random(), Math.random()];
seed(42);
const b = [Math.random(), Math.random(), Math.random()];
check('Math.random ber-seed: seed sama → urutan sama', a.join() === b.join() && a[0] !== a[1]);
seed(43);
check('seed berbeda → urutan berbeda', Math.random() !== a[0]);

section('konteks game');
const g = await createGame({ seedValue: 1 });
const ctx = g.ctx;
check('Level 1 dimuat, flow = playing', ctx.state.levelIndex === g.levelIndex('senin-pagi') && ctx.flow.state === 'playing');
check('7 level terdaftar (Latihan di luar urutan)', LEVELS.length === 6 && g.levelIndex('latihan') === -1);
check('dunia lengkap: collider, navigasi, kenakalan, robot', ctx.colliders.length > 30 && ctx.nav && ctx.mischief.instances.length === 14 && ctx.obstacles.length === 0 && g.parked.length >= 1); // robot diparkir harness
const t0 = ctx.state.timeLeft;
g.run(1);
check('satu detik permainan: timer berkurang 1 detik', Math.abs(t0 - ctx.state.timeLeft - 1) < 0.02, `${(t0 - ctx.state.timeLeft).toFixed(3)}`);

section('determinisme');
function trace(s) {
  g.play('senin-pagi', { parkRobots: false, seedValue: s });
  g.hide();
  g.run(20);
  const o = ctx.owner.mesh.position;
  const r = ctx.obstacles.map((x) => `${x.mesh.position.x.toFixed(4)},${x.mesh.position.z.toFixed(4)}`).join(';');
  return `${o.x.toFixed(4)},${o.z.toFixed(4)}|${ctx.owner.activity}|${r}`;
}
const t1 = trace(7);
const t2 = trace(7);
check('seed sama → pemilik & robot di posisi yang persis sama setelah 20 detik', t1 === t2, t1);

finish();
