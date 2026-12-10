// Kelompok "latihan": Level 0 (GDD §15) dimainkan dari awal sampai selesai:
// gerak → lompat → naik meja kopi → jatuhkan gelas → sembunyi di kardus
// (pemilik lewat, gagal jika bergerak) → ditangkap sekali (nyawa tetap).
import { check, section, finish } from './support/check.mjs';
import { createGame } from './support/harness.mjs';
import { TUTORIAL as T, FURNITURE_LAYOUT, MISCHIEF_LAYOUT } from '../js/config.js';
import { LEVELS, levelAt } from '../js/levels/index.js';
import { formatKeys } from '../js/core/input.js';
import { skipTutorial } from '../js/core/gameFlow.js';

const g = await createGame({ seedValue: 808 });
const { ctx } = g;
const cat = ctx.cat;
const o = ctx.owner;
const L0 = levelAt(-1);
const tut = () => ctx.tutorial;
const stepId = () => tut().steps[tut().step].id;
const waitStep = (id, sec = 4) => g.run(sec, () => stepId() === id && tut().phase !== 'pause');

section('data latihan (GDD §15)');
check('Latihan: tanpa timer, nyawa tidak berkurang, hanya gelas', L0.TUTORIAL === true && L0.DURATION === 0 && L0.ACTIVE_MISCHIEF.join() === 'glass');
check('6 langkah berurutan', L0.STEPS.map((s) => s.id).join() === 'move,jump,table,glass,box,caught');
check('teks memakai nama tombol dari pengaturan ({move} → W A S D)', formatKeys(L0.STEPS[0].text, ctx.input).includes('W A S D') && formatKeys(L0.STEPS[1].text, ctx.input).includes('Spasi'));
check('langkah gerak/lompat/gelas/kardus punya teks versi sentuh', ['move', 'jump', 'glass', 'box'].every((id) => L0.STEPS.find((s) => s.id === id).touch));

section('alur latihan');
g.play('latihan');
check('mulai: langkah 1 "Gerak", pemilik di luar layar, timer tidak berjalan', stepId() === 'move' && o.activity === 'offstage' && g.tutorialStep && g.tutorialStep.index === 1 && g.tutorialStep.total === 6);
const t0 = ctx.state.timeLeft;
g.park(-2.5, 0, 3.5);
tut().lastPos.copy(cat.mesh.position); // pindah posisi uji tidak dihitung sebagai berjalan
ctx.camRig.yaw = 0;
g.hold({ forward: true });
g.run(0.4);
check('belum 1,5 m: langkah belum selesai', stepId() === 'move' && tut().phase === 'run');
g.run(0.6);
g.hold({});
check(`berjalan ${T.MOVE_DIST} m → langkah selesai (bunyi)`, g.heard('tutorialStep').length === 1);
waitStep('jump');
check('timer latihan tidak berkurang', ctx.state.timeLeft === t0);
g.press('jump');
g.run(1);
check('langkah 2 "Lompat": melompat & mendarat → selesai', g.heard('tutorialStep').length === 2);
waitStep('table');
check('langkah 3: panah penanda di meja kopi', tut().marker.visible && Math.abs(tut().markerAt.x - FURNITURE_LAYOUT.coffeeTable.colliders[0].x) < 1e-6);
const ct = FURNITURE_LAYOUT.coffeeTable.colliders[0];
g.park(ct.x - 0.3, 0, ct.z - ct.depth / 2 - 0.3);
ctx.camRig.yaw = Math.PI; // maju = +Z ke meja
g.hold({ forward: true });
g.press('jump');
g.run(0.35);
g.hold({});
g.run(0.8);
check('naik ke atas meja kopi → selesai', g.heard('tutorialStep').length === 3, `y=${cat.mesh.position.y.toFixed(2)}`);
waitStep('glass');
const gl = MISCHIEF_LAYOUT.glass[T.GLASS_INDEX];
const glassItem = ctx.interaction.items.find((i) => i.label === 'Dorong gelas');
g.park(glassItem.position.x + 0.15, glassItem.surfaceY, glassItem.position.z);
cat.mesh.position.y = glassItem.surfaceY;
g.step();
g.press('interact');
g.run(4, () => g.heard('tutorialStep').length === 4);
check('langkah 4: jatuhkan gelas (prang!) → selesai', ctx.state.mischiefCount === 1 && g.heard('shatter').length >= 1 && g.heard('tutorialStep').length === 4, `${gl.x},${gl.z}`);
waitStep('box');
const box = ctx.hideBoxes[T.BOX_INDEX];
check('langkah 5: panah di kardus K1', tut().marker.visible && Math.abs(tut().markerAt.x - box.mesh.position.x) < 1e-6);
// Percobaan gagal: masuk kardus lalu bergerak saat pemilik lewat
g.park(box.mesh.position.x, 0, box.mesh.position.z + 0.45);
g.step();
g.press('interact');
check('masuk kardus → teks "Diam! Pemilik datang..."', !!cat.inBox && tut().phase === 'wait' && g.tutorialStep.text.startsWith('Diam'));
g.run(T.BOX_WAIT_BEFORE_PATROL + 0.2);
check('pemilik muncul dari lorong (patroli)', tut().phase === 'patrol' && o.activity !== 'offstage' && !o.away);
ctx.camRig.yaw = Math.PI;
let failed = false;
for (let i = 0; i < 60 * 8 && !failed; i++) {
  g.hold({ forward: (i >> 4) % 2 === 0, back: (i >> 4) % 2 === 1 }); // goyang-goyang kardus
  g.step();
  failed = tut().phase === 'fail';
}
g.hold({});
check('bergerak saat dilihat → "Ketahuan bergerak!", langkah diulang', failed && g.tutorialStep.text.startsWith('Ketahuan'));
g.run(T.FAIL_TIME + 6, () => tut().phase === 'enter' && !ctx.capture.active);
check('setelah pesan gagal: kembali ke "masuk kardus", nyawa tetap 3', tut().phase === 'enter' && ctx.state.lives === 3);
// Percobaan berhasil: masuk kardus & diam
if (cat.inBox) g.press('interact');
g.run(0.2);
g.park(box.mesh.position.x, 0, box.mesh.position.z + 0.45);
g.step();
g.press('interact');
g.run(20, () => stepId() === 'caught' || g.heard('tutorialStep').length === 5);
check('diam di kardus: pemilik lewat & pergi tanpa curiga → selesai', g.heard('tutorialStep').length === 5);
if (cat.inBox) g.press('interact');
waitStep('caught');
g.run(0.3);
check('langkah 6: pemilik muncul & mengejar', o.state === 'chase');
g.park(o.mesh.position.x + 1.2, 0, o.mesh.position.z + 0.6);
g.run(10, () => g.tutorialDone);
check('ditangkap sekali → nyawa tidak berkurang', ctx.state.lives === 3);
check('latihan selesai → layar "Latihan selesai!", tersimpan', g.tutorialDone && ctx.save.tutorialDone === true);

section('lewati & ulangi');
ctx.save.tutorialDone = false;
g.play('latihan');
skipTutorial(ctx);
check('Lewati latihan: ditandai selesai', ctx.save.tutorialDone === true);
g.play('latihan');
check('latihan bisa diulang dari awal', stepId() === 'move' && tut().step === 0);
g.play('senin-pagi');
check('level biasa: tanpa latihan', ctx.tutorial === null);

finish();
