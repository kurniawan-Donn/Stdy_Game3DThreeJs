// Kelompok "level-save": sistem level (GDD §4, §10), alur game (§14),
// simpanan & migrasi, toko kustomisasi, log playtest, dan 20× ganti level
// tanpa kebocoran objek.
import { check, section, finish } from './support/check.mjs';
import { createGame } from './support/harness.mjs';
import { localStorageStub } from './support/dom.mjs';
import * as C from '../js/config.js';
import { LEVELS, levelLabel, TUTORIAL_INDEX } from '../js/levels/index.js';
import { isLevelUnlocked, highestUnlockedIndex, nextLevelIndex, loadLevel } from '../js/systems/levelManager.js';
import { endLevel, countStars, starThresholds } from '../js/systems/level.js';
import * as saveMod from '../js/core/save.js';
import { buyItem, equipItem, canBuy, isOwned, isEquipped, selectedLook } from '../js/systems/shop.js';
import { setCatLook } from '../js/entities/cat.js';
import { pauseGame, resumeGame, updateFlowInput, retryLevel, playNextLevel, playLevel } from '../js/core/gameFlow.js';
import * as PL from '../js/systems/playtestLog.js';
import { scoreMischief } from '../js/systems/chaos.js';
import * as THREE from 'three';

const g = await createGame({ seedValue: 707 });
const { ctx } = g;
const idx = (k) => g.levelIndex(k);

section('daftar level (GDD §4)');
const table = [
  ['senin-pagi', 'Senin Pagi', 240, 300],
  ['deadline', 'Deadline', 240, 400],
  ['sore-hujan', 'Sore Hujan', 270, 450],
  ['malam-hari', 'Malam Hari', 300, 350],
  ['kedatangan-tamu', 'Kedatangan Tamu', 300, 500],
  ['minggu-bersih', 'Minggu Bersih-bersih', 300, 400]
];
check('6 level berurutan + Latihan di luar urutan', LEVELS.map((l) => l.key).join() === table.map((t) => t[0]).join() && TUTORIAL_INDEX === -1);
for (const [key, name, dur, target] of table) {
  const L = LEVELS[idx(key)];
  check(`${levelLabel(L)} ${name}: ${dur / 60} menit, target ${target}`, L.name === name && L.DURATION === dur && L.TARGET_CHAOS === target);
}
check('ambang bintang per level: Deadline 700, Sore Hujan 720, Kedatangan Tamu 900 untuk ★★★', [['deadline', 700], ['sore-hujan', 720], ['kedatangan-tamu', 900]].every(([k, v]) => Math.round(LEVELS[idx(k)].TARGET_CHAOS * starThresholds(LEVELS[idx(k)])[2]) === v));
check('level lain memakai 100/150/200%', ['senin-pagi', 'malam-hari', 'minggu-bersih'].every((k) => starThresholds(LEVELS[idx(k)]) === C.STAR_THRESHOLDS));
check('Bonus berlabel "BONUS", bukan "Level 6"', levelLabel(LEVELS[idx('minggu-bersih')]) === 'BONUS');

section('membuka level (GDD §4)');
const sv = saveMod.defaultSave();
check('awal: Level 1 & Latihan terbuka, Level 2 terkunci', isLevelUnlocked(sv, 0) && isLevelUnlocked(sv, TUTORIAL_INDEX) && !isLevelUnlocked(sv, 1));
sv.levels['senin-pagi'] = { bestChaos: 250, bestStars: 0 };
check('Level 1 tanpa bintang: Level 2 tetap terkunci', !isLevelUnlocked(sv, 1));
sv.levels['senin-pagi'] = { bestChaos: 310, bestStars: 1 };
check(`minimal ${C.LEVEL_UNLOCK_MIN_STARS} ★ → level berikutnya terbuka`, isLevelUnlocked(sv, 1) && nextLevelIndex(sv, 0) === 1 && highestUnlockedIndex(sv) === 1);
for (const k of ['deadline', 'sore-hujan', 'malam-hari']) sv.levels[k] = { bestChaos: 1, bestStars: 1 };
check('Bonus terkunci sebelum Level 5 mendapat ★', !isLevelUnlocked(sv, idx('minggu-bersih')));
sv.levels['kedatangan-tamu'] = { bestChaos: 1, bestStars: 1 };
check('Bonus terbuka setelah Level 5 ★', isLevelUnlocked(sv, idx('minggu-bersih')) && nextLevelIndex(sv, idx('minggu-bersih')) === -1);

section('pengubah level dipulihkan saat ganti level');
const snap = () => JSON.stringify({ o: C.OWNER, r: C.OWNER_ROUTINE, s: C.SUSPICION, p: C.PERCEPTION, m: C.MISCHIEF_LAYOUT, h: C.HIDE_BOX.POSITIONS, y: C.YARN.POSITIONS, n: C.CATNIP.POSITION, d: C.DARK_ZONES, v: C.VACUUM, c: C.CHASE });
g.play('senin-pagi');
const base = snap();
const lightBase = [ctx.lights.sun.intensity, ctx.lights.hemi.intensity].join();
let changed = 0;
for (const [key] of table) {
  g.play(key);
  if (snap() !== base) changed++;
  g.play('senin-pagi');
  if (snap() !== base) check(`${key}: config kembali seperti semula`, false);
}
check('setiap level yang menimpa config dipulihkan sepenuhnya saat kembali ke Level 1', snap() === base && changed >= 3, `${changed} level menimpa config`);
check('pencahayaan kembali seperti Level 1', [ctx.lights.sun.intensity, ctx.lights.hemi.intensity].join() === lightBase);
check('kenakalan per level: Latihan hanya gelas', (() => {
  g.play('latihan');
  const ok = ctx.mischief.instances.every((i) => i.type === 'glass');
  g.play('senin-pagi');
  return ok;
})());

section('akhir level (GDD §10)');
function finishLevel(key, chaos, reason = 'timeUp') {
  g.play(key);
  ctx.state.chaos = chaos;
  g.results = null;
  const bank0 = ctx.save.chaosBank;
  endLevel(ctx, reason);
  return { r: g.results, gained: ctx.save.chaosBank - bank0 };
}
ctx.save = saveMod.defaultSave();
let res = finishLevel('senin-pagi', 250);
check('waktu habis di bawah target: gagal, 0 ★, Chaos tetap 100% ke tabungan', res.r && !res.r.won && res.r.stars === 0 && res.gained === 250);
check('bunyi gagal, flow = hasil', g.heard('gameOver').length === 1 && ctx.flow.state === 'results');
res = finishLevel('senin-pagi', 460);
check('450 Chaos (≥150%): menang ★★, tabungan +460, rekor tersimpan', res.r.won && res.r.stars === 2 && res.gained === 460 && ctx.save.levels['senin-pagi'].bestStars === 2 && ctx.save.levels['senin-pagi'].bestChaos === 460);
check('menang: jingle + bintang satu per satu', g.heard('win').length === 1 && g.heard('stars2').length === 1);
res = finishLevel('senin-pagi', 320);
check('rekor tidak turun saat hasil lebih buruk', ctx.save.levels['senin-pagi'].bestStars === 2 && ctx.save.levels['senin-pagi'].bestChaos === 460);
check('Level berikutnya tersedia (hasNext)', res.r.hasNext === true);
check('layar hasil memuat level, target, total tabungan', res.r.levelName === 'Senin Pagi' && res.r.target === 300 && res.r.bank === ctx.save.chaosBank);
res = finishLevel('senin-pagi', 300, 'outOfLives');
check(`nyawa habis: hanya ${C.RESULTS.BANK_FRACTION_OUT_OF_LIVES * 100}% Chaos`, !res.r.won && res.gained === 150 && res.r.reason === C.RESULTS.OUT_OF_LIVES_REASON);
check('timer level berjalan & berakhir otomatis', (() => {
  g.play('senin-pagi');
  g.hide();
  ctx.state.timeLeft = 1.0;
  g.run(1.5);
  return ctx.state.isGameOver && ctx.state.timeLeft === 0;
})());
check('setelah level berakhir dunia berhenti (waktu main tetap)', (() => {
  const t = ctx.time;
  g.run(1);
  return ctx.time === t;
})());

section('alur: pause, ulangi, level berikutnya (GDD §14)');
g.play('senin-pagi');
ctx.input.pointerLocked = false;
check('P = pause', (() => {
  ctx.input.pressed.KeyP = true;
  updateFlowInput(ctx);
  ctx.input.pressed = {};
  return ctx.flow.state === 'paused' && g.heard('pause').length === 1;
})());
check('P lagi = lanjut', (() => {
  ctx.input.pressed.KeyP = true;
  updateFlowInput(ctx);
  ctx.input.pressed = {};
  return ctx.flow.state === 'playing' && g.heard('resume').length === 1;
})());
check('tidak bisa pause setelah level berakhir', (() => {
  ctx.state.isGameOver = true;
  const r = pauseGame(ctx);
  ctx.state.isGameOver = false;
  return r === false;
})());
ctx.save.levels['senin-pagi'] = { bestChaos: 400, bestStars: 1 };
finishLevel('senin-pagi', 100);
retryLevel(ctx);
check('Ulangi: level yang sama dari awal', ctx.flow.state === 'playing' && ctx.state.levelIndex === 0 && ctx.state.chaos === 0 && !ctx.state.isGameOver);
finishLevel('senin-pagi', 400);
playNextLevel(ctx);
check('Level Berikutnya → Deadline', ctx.state.levelIndex === 1 && ctx.flow.state === 'playing');
check('level terkunci tidak bisa dimainkan', (() => {
  const s = ctx.save;
  ctx.save = saveMod.defaultSave();
  const ok = playLevel(ctx, 3) === false;
  ctx.save = s;
  return ok;
})());

section('simpanan (GDD §14)');
const KEY = C.SAVE.KEY;
localStorageStub.clear();
const d = saveMod.defaultSave();
check(`skema v${C.SAVE.VERSION}: tabungan 0, kucing oranye, pengaturan bawaan`, d.version === C.SAVE.VERSION && d.chaosBank === 0 && d.selected.cat === 'orange' && d.owned.cats.join() === 'orange' && d.settings.quality === 'auto');
d.chaosBank = 123;
d.levels.deadline = { bestChaos: 500, bestStars: 2 };
saveMod.writeSave(d);
const back = saveMod.loadSave();
check('tulis → baca ulang sama', back.chaosBank === 123 && back.levels.deadline.bestStars === 2);
localStorageStub.clear();
localStorageStub.setItem('meongMayhem.save.v1', JSON.stringify({ chaosBank: 675, levels: { 1: { bestChaos: 320, bestStars: 1 } } }));
const mig = saveMod.loadSave();
check('save v1 lama dimigrasi (kunci lama, level angka → key)', mig.version === C.SAVE.VERSION && mig.chaosBank === 675 && mig.levels['senin-pagi'].bestStars === 1 && mig.tutorialDone === true);
check('hasil migrasi ditulis di kunci baru', JSON.parse(localStorageStub.getItem(KEY)).version === C.SAVE.VERSION);
localStorageStub.setItem(KEY, JSON.stringify({ version: 2, chaosBank: 50, settings: { volume: 0.4, music: false, quality: 'low' } }));
const m2 = saveMod.loadSave();
check('v2 → v3: volume → Master, musik mati → volume Musik 0, kualitas dipertahankan', m2.settings.volume === 0.4 && m2.settings.musicVolume === 0 && m2.settings.quality === 'low');
localStorageStub.setItem(KEY, '{rusak');
check('save rusak → nilai bawaan, tanpa crash', saveMod.loadSave().chaosBank === 0);
localStorageStub.setItem(KEY, JSON.stringify({ version: 3, chaosBank: -50, owned: { cats: ['white', 7], accessories: 'x' }, selected: { cat: 'calico' }, settings: { volume: 'keras', hudSize: 'raksasa' } }));
const bad = saveMod.loadSave();
check('data bertipe salah dirapikan (tabungan ≥ 0, item valid, pilihan yang tidak dimiliki ditolak)', bad.chaosBank === 0 && bad.owned.cats.join() === 'orange,white' && bad.owned.accessories.length === 0 && bad.selected.cat === 'orange' && bad.settings.volume === C.SETTINGS.DEFAULTS.volume && bad.settings.hudSize === 'normal');
const realSet = localStorageStub.setItem;
localStorageStub.setItem = () => {
  throw new Error('QuotaExceeded');
};
check('kuota penuh: writeSave gagal tanpa crash', saveMod.writeSave(d) === false);
localStorageStub.setItem = realSet;
const realLS = window.localStorage;
Object.defineProperty(window, 'localStorage', { get: () => { throw new Error('blocked'); }, configurable: true });
check('localStorage diblokir: game tetap jalan dengan nilai bawaan', saveMod.loadSave().chaosBank === 0 && saveMod.writeSave(d) === false);
Object.defineProperty(window, 'localStorage', { value: realLS, configurable: true, writable: true });
localStorageStub.setItem(KEY, JSON.stringify(d));
const fresh = saveMod.resetSave();
check('Hapus Progres: kembali ke awal & kunci dihapus', fresh.chaosBank === 0 && localStorageStub.getItem(KEY) === null);

section('toko kustomisasi (GDD §14)');
const prices = { white: 300, gray: 300, black: 500, tabby: 600, calico: 800, chonky: 1000, bowtie: 150, scarf: 200, hat: 250, bell: 400 };
const allItems = [...C.CUSTOMIZATION.CATS, ...C.CUSTOMIZATION.ACCESSORIES];
check('harga sesuai GDD (7 kucing, 4 aksesoris)', C.CUSTOMIZATION.CATS.length === 7 && C.CUSTOMIZATION.ACCESSORIES.length === 4 && Object.entries(prices).every(([id, p]) => allItems.find((i) => i.id === id).price === p) && allItems.find((i) => i.id === 'orange').price === 0);
const shopSave = saveMod.defaultSave();
shopSave.chaosBank = 350;
check('tabungan kurang: tidak bisa membeli', !canBuy(shopSave, 'cat', 'black') && buyItem(shopSave, 'cat', 'black') === false && shopSave.chaosBank === 350);
check('membeli: tabungan berkurang, item dimiliki', buyItem(shopSave, 'cat', 'white') && shopSave.chaosBank === 50 && isOwned(shopSave, 'cat', 'white'));
check('tidak bisa membeli dua kali', !canBuy(shopSave, 'cat', 'white'));
check('memakai item yang dimiliki', equipItem(shopSave, 'cat', 'white') && isEquipped(shopSave, 'cat', 'white') && selectedLook(shopSave).cat === 'white');
check('tidak bisa memakai item yang belum dimiliki', equipItem(shopSave, 'accessory', 'bell') === false);
shopSave.chaosBank = 1000;
buyItem(shopSave, 'accessory', 'bell');
equipItem(shopSave, 'accessory', 'bell');
setCatLook(ctx.cat, selectedLook(shopSave));
check('kalung lonceng: efek gameplay aktif (cat.bell)', ctx.cat.bell === true && !ctx.cat.darkStealth);
buyItem(shopSave, 'cat', 'black');
equipItem(shopSave, 'cat', 'black');
setCatLook(ctx.cat, selectedLook(shopSave));
check(`kucing hitam: lebih sulit terlihat di area gelap (×${C.CUSTOMIZATION.BLACK_CAT_DARK_RANGE_MULT})`, ctx.cat.darkStealth === true && C.CUSTOMIZATION.BLACK_CAT_DARK_RANGE_MULT === 0.5);
setCatLook(ctx.cat, { cat: 'orange', accessory: null });
check('kembali ke kucing oranye tanpa aksesoris: tanpa efek', !ctx.cat.bell && !ctx.cat.darkStealth);

section('log playtest (F3 → K / J)');
localStorageStub.removeItem(C.PLAYTEST_LOG.KEY);
ctx.playtest = PL.createPlaytestLog();
g.play('senin-pagi');
check('mati secara bawaan: tidak mencatat', !ctx.playtest.enabled && !ctx.playtest.current);
PL.setPlaytestEnabled(ctx.playtest, true);
g.play('senin-pagi');
ctx.time = 12;
scoreMischief(ctx, 'tissue', new THREE.Vector3(0, 0, 2));
ctx.time = 15;
scoreMischief(ctx, 'glass', new THREE.Vector3(0, 0, 2));
ctx.state.chaos = 650;
endLevel(ctx, 'timeUp');
const sess = ctx.playtest.sessions.at(-1);
check('sesi: Chaos per kenakalan (combo dihitung), hasil, bintang', sess && sess.mischief.length === 2 && sess.mischief[1].amount === 60 && sess.result === 'menang' && sess.stars === 3);
g.play('senin-pagi');
g.play('deadline');
check('keluar di tengah level dicatat "keluar"', ctx.playtest.sessions.at(-1).result === 'keluar');
check('disimpan terpisah dari save & bisa diekspor JSON', JSON.parse(localStorageStub.getItem(C.PLAYTEST_LOG.KEY)).sessions.length === 2 && JSON.parse(PL.playtestJson(ctx.playtest)).sessions.length === 2);
PL.clearPlaytestLog(ctx.playtest);
PL.setPlaytestEnabled(ctx.playtest, false);
ctx.playtest = null;

section('20× ganti level tanpa kebocoran (CLAUDE.md: Memory)');
function census() {
  const geos = new Set();
  const mats = new Set();
  let objs = 0;
  ctx.scene.traverse((o) => {
    objs++;
    if (o.geometry) geos.add(o.geometry);
    if (o.material) for (const m of [].concat(o.material)) mats.add(m);
  });
  return { objs, geos: geos.size, mats: mats.size, items: ctx.interaction.items.length, bodies: ctx.physics.bodies.length, overrides: ctx.levelOverrides.length };
}
const order = ['senin-pagi', 'deadline', 'sore-hujan', 'malam-hari', 'kedatangan-tamu', 'minggu-bersih', 'latihan'];
for (const k of order) {
  g.play(k);
  g.run(0.5);
}
g.play('senin-pagi');
g.run(0.5);
const c1 = census();
for (let n = 0; n < 20; n++) {
  g.play(order[n % order.length]);
  g.run(0.5);
}
g.play('senin-pagi');
g.run(0.5);
const c2 = census();
check('objek scene, geometri, material, interaksi, benda fisika, pengubah config kembali sama', JSON.stringify(c1) === JSON.stringify(c2), `${JSON.stringify(c1)} → ${JSON.stringify(c2)}`);

finish();
