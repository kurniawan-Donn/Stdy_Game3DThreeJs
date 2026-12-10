// Kelompok "level2-deadline": Level 2 (GDD §4 Level 2): menoleh lebih
// sering, 2 rapat video (detik 45 & 150, 40 dtk), suara ≥ 3 m saat rapat =
// langsung "!", suara pelan hanya curiga, indikator SEDANG RAPAT.
import { check, section, finish } from './support/check.mjs';
import { createGame } from './support/harness.mjs';
import { OWNER_ROUTINE, SUSPICION as S } from '../js/config.js';
import { LEVELS } from '../js/levels/index.js';
import { ownerHearNoise } from '../js/entities/owner/index.js';

const g = await createGame({ seedValue: 909 });
const { ctx } = g;
const o = ctx.owner;
const L2 = LEVELS[g.levelIndex('deadline')];
const M = L2.MEETINGS;

section('data (GDD Level 2)');
check('rapat di detik 45 & 150, 40 dtk, suara keras ≥ 3 m, dilewati jika sisa < 45 dtk', M.START_TIMES.join() === '45,150' && M.DURATION === 40 && M.LOUD_RADIUS === 3 && M.MIN_TIME_LEFT === 45);
g.play('deadline');
g.hide();
check('menoleh tiap 8–12 dtk saat bekerja (Level 1: 12–20)', OWNER_ROUTINE.GLANCE_INTERVAL_MIN === 8 && OWNER_ROUTINE.GLANCE_INTERVAL_MAX === 12);
// Catat tiap jeda menoleh yang baru diundi selama bekerja (hitung mundur glanceIn naik lagi)
const drawn = [];
let prevIn = o.glanceIn;
g.run(40, () => {
  if (o.activity === 'work' && o.glanceIn > prevIn + 0.5) drawn.push(o.glanceIn);
  prevIn = o.glanceIn;
  return !!o.inMeeting;
});
check('jeda menoleh yang diundi selalu 8–12 dtk', drawn.length >= 1 && drawn.every((v) => v >= 8 && v <= 12), drawn.map((v) => v.toFixed(1)).join(', '));

section('rapat video 1');
g.run(80, () => !!o.inMeeting);
check('rapat dimulai saat pemilik duduk di meja, tidak sebelum detik 45', !!o.inMeeting && ctx.time >= M.START_TIMES[0], ctx.time.toFixed(1));
check('indikator "SEDANG RAPAT" di HUD', __els['meeting-badge'].classList.contains('active'));
g.run(10);
const deskYaw = OWNER_ROUTINE.SPOTS.desk.yaw;
check('selama rapat: duduk diam menghadap laptop, tidak menoleh', !!o.inMeeting && Math.abs(o.headYaw) < 0.05 && Math.abs(Math.atan2(Math.sin(o.yaw - deskYaw), Math.cos(o.yaw - deskYaw))) < 0.05 && o.pose === 'type');
// suara pelan: hanya curiga, tetap duduk
const m0 = o.meter;
ownerHearNoise(ctx, { x: o.mesh.position.x + 0.5, z: o.mesh.position.z + 0.5, radius: 1.6, source: 'mischief-scratchSofa' });
check('suara pelan (< 3 m): hanya menambah curiga, tetap rapat', o.meter > m0 && !!o.inMeeting && o.state === 'routine');
g.run(M.DURATION);
check(`rapat selesai setelah ${M.DURATION} dtk, indikator hilang`, !o.inMeeting && !__els['meeting-badge'].classList.contains('active'));

section('suara keras saat rapat = langsung "!"');
g.play('deadline');
g.hide();
g.run(90, () => !!o.inMeeting);
g.clearLogs();
ownerHearNoise(ctx, { x: o.mesh.position.x + 1, z: o.mesh.position.z, radius: 4, source: 'mischief-glass' });
check('gelas pecah (4 m) terdengar saat rapat → "!" & mengejar', o.state === 'chase' && o.meter >= S.MAX && g.heard('meetingBusted').length === 1);
g.step();
check('mengejar → rapat bubar', !o.inMeeting);
g.play('deadline');
g.hide();
g.run(90, () => !!o.inMeeting);
ownerHearNoise(ctx, { x: o.mesh.position.x + 1, z: o.mesh.position.z, radius: 4.8, source: 'meow' });
check('meong (4,8 m) saat rapat → "!"', o.state === 'chase');
g.play('deadline');
g.hide();
g.run(90, () => !!o.inMeeting);
ownerHearNoise(ctx, { x: o.mesh.position.x + 6, z: o.mesh.position.z, radius: 4, source: 'mischief-glass' });
check('suara keras di luar radius pemilik: tidak terdengar', !!o.inMeeting && o.state === 'routine');

section('melihat kucing saat rapat');
g.play('deadline');
g.hide();
g.run(90, () => !!o.inMeeting);
const dp = o.mesh.position;
g.park(dp.x, 0, dp.z - 1.2); // di depan meja kerja, di hadapan pemilik
let maxMeter = 0;
g.run(1.2, () => {
  maxMeter = Math.max(maxMeter, o.meter);
  return o.state === 'chase' || ctx.capture.active;
});
check('melihat kucing: meter naik, pemilik tidak beranjak menyelidiki', maxMeter > 0 && (o.state === 'routine' || o.state === 'chase' || ctx.capture.active));
g.run(4, () => o.state === 'chase' || ctx.capture.active);
check('meter penuh saat rapat = "!"', o.state === 'chase' || ctx.capture.active);

section('rapat 2 & sisa waktu');
g.play('deadline');
g.hide();
ctx.state.invulnerableTimer = 999;
g.run(200, () => o.meetings[1].state !== 'pending');
check(`rapat kedua mulai ≥ detik ${M.START_TIMES[1]}`, o.meetings[1].state === 'active' && ctx.time >= M.START_TIMES[1], ctx.time.toFixed(1));
g.play('deadline');
g.hide();
ctx.state.timeLeft = M.MIN_TIME_LEFT - 1;
ctx.time = M.START_TIMES[0] + 1;
g.run(20);
check(`sisa waktu < ${M.MIN_TIME_LEFT} dtk: rapat dilewati`, o.meetings[0].state === 'skipped' && !o.inMeeting);

section('Level 1 tanpa rapat');
g.play('senin-pagi');
g.hide();
g.run(60);
check('Level 1: tidak ada rapat, jeda menoleh kembali 12–20 dtk', o.meetings.length === 0 && OWNER_ROUTINE.GLANCE_INTERVAL_MIN === 12 && OWNER_ROUTINE.GLANCE_INTERVAL_MAX === 20);

finish();
