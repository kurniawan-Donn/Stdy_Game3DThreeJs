// Kelompok "level-bonus": Minggu Bersih-bersih (GDD §4 Level Bonus):
// suasana, jadwal 5 ruangan × 50 dtk, elap → letakkan kemoceng → sapu →
// cek kolong → ambil kemoceng, membereskan kekacauan (−50%), ulang sekali
// + "Lho, kok?!", robot menyedot serpihan, pakaian bersih, kemoceng,
// keranjang cucian, dan Level 1 kembali normal.
import { check, section, finish } from './support/check.mjs';
import { createGame } from './support/harness.mjs';
import { MISCHIEF, DUSTER_PROP, PLAYER, SUSPICION as S } from '../js/config.js';
import { LEVELS, levelLabel } from '../js/levels/index.js';
import { isInDarkZone } from '../js/world/house.js';
import { musicLevelAt } from '../js/world/sunday.js';
import { scheduledRoom } from '../js/systems/cleaning.js';
import { exitBox } from '../js/entities/hideBox.js';

const g = await createGame({ seedValue: 1616 });
const { ctx } = g;
const o = ctx.owner;
const cat = ctx.cat;
const LB = LEVELS[g.levelIndex('minggu-bersih')];
const C = LB.CLEANING;
const room = () => o.clean && C.ROOMS[o.clean.room];

// Kucing bersembunyi di keranjang cucian (kamar mandi, aman selama diam)
function hideInBasket() {
  const basket = ctx.hideBoxes.find((b) => b.fixed);
  const wasAway = o.away;
  o.away = true; // masuk tanpa terlihat
  g.park(basket.mesh.position.x + 0.45, 0, basket.mesh.position.z);
  g.step();
  if (!cat.inBox) g.press('interact');
  o.away = wasAway;
  return basket;
}
// Kenakalan tanpa terlihat pemilik
function sneakyMischief(label, where = null) {
  const it = ctx.interaction.items.find((i) => i.label === label && (!i.isEnabled || i.isEnabled(ctx)) && (!where || Math.hypot(i.position.x - where.x, i.position.z - where.z) < 0.3));
  if (!it) return 0;
  o.away = true;
  if (cat.inBox) exitBox(ctx);
  const y = it.surfaceY ?? 0;
  g.park(it.position.x + 0.1, y, it.position.z);
  cat.mesh.position.y = y;
  g.step();
  const c0 = ctx.state.chaos;
  g.press('interact');
  g.run(5, () => ctx.state.chaos > c0 && !cat.action);
  o.away = false;
  return ctx.state.chaos - c0;
}

section('data & suasana');
check(`kartu "BONUS", 5 menit, target 400, 5 ruangan × ${C.ROOM_TIME} dtk`, levelLabel(LB) === 'BONUS' && LB.DURATION === 300 && LB.TARGET_CHAOS === 400 && C.ROOMS.map((r) => r.id).join() === 'living,kitchen,bedroom,bathroom,hallway' && C.ROOM_TIME === 50);
check('pakaian bersih & kemoceng menggantikan selimut', LB.ACTIVE_MISCHIEF.includes('laundry') && LB.ACTIVE_MISCHIEF.includes('duster') && !LB.ACTIVE_MISCHIEF.includes('blanket'));
g.play('minggu-bersih');
g.hide();
g.step();
check('kamar tidur terang (tirai terbuka), lorong tetap gelap', !isInDarkZone(-5, -3) && isInDarkZone(-2, -0.9));
check('tirai tipis berkibar & speaker musik di rak TV', !!ctx.sunday && ctx.sunday.sheers.length >= 4 && Math.hypot(ctx.sunday.speaker.position.x - C.SPEAKER.x, ctx.sunday.speaker.position.z - C.SPEAKER.z) < 0.01);
g.park(C.SPEAKER.x, 0, C.SPEAKER.z + 0.6);
const nearL = musicLevelAt(ctx);
g.park(-6, 0, -4);
const farL = musicLevelAt(ctx);
check('musik sedikit lebih keras di dekat speaker', nearL > farL && farL > 0);
check('dua robot mulai di ruangan berbeda', (() => {
  g.play('minggu-bersih', { parkRobots: false });
  return ctx.obstacles.length === 2 && C.ROBOT_STARTS.every((s, i) => Math.hypot(ctx.obstacles[i].mesh.position.x - s.x, ctx.obstacles[i].mesh.position.z - s.z) < 0.01);
})());
check('keranjang cucian (tempat sembunyi tetap) di kamar mandi', ctx.hideBoxes.some((b) => b.fixed && Math.hypot(b.mesh.position.x - C.LAUNDRY_BASKET.x, b.mesh.position.z - C.LAUNDRY_BASKET.z) < 0.01));

section('rutinitas bersih-bersih');
g.play('minggu-bersih');
hideInBasket();
check('mulai: mengelap debu di ruang tamu dengan kemoceng', o.cleanMode && o.clean.room === 0 && o.clean.step === 'dust' && o.tool === 'duster');
check('HUD: ikon 5 ruangan', __els['clean-rooms'].classList.contains('active'));
g.run(C.DUST_TIME - 1);
check(`mengelap ${C.DUST_TIME} dtk`, o.clean.step === 'dust');
g.run(8, () => o.clean.step === 'sweep'); // berjalan ke tempat kemoceng & meletakkannya dulu
g.step();
const duster = g.inst('duster');
check('meletakkan kemoceng di lantai (tempat tetap ruangan) lalu menyapu dengan sapu', o.clean.step === 'sweep' && duster.state === 'placed' && Math.hypot(duster.home.x - C.ROOMS[0].duster.x, duster.home.z - C.ROOMS[0].duster.z) < 0.01 && o.tool === 'broom');
let maxV = 0;
let prev = o.mesh.position.clone();
const yaws = [];
g.run(8, () => {
  const v = prev.distanceTo(o.mesh.position) * 60;
  prev = o.mesh.position.clone();
  if (o.clean.step === 'sweep') {
    maxV = Math.max(maxV, v);
    yaws.push(o.headYaw);
  }
  return false;
});
check(`menyapu pelan ≤ ${C.SWEEP_SPEED} m/s`, maxV > 0.3 && maxV <= C.SWEEP_SPEED + 0.05, maxV.toFixed(2));
check(`kepala bergoyang ±${Math.round((C.HEAD_SWAY * 180) / Math.PI)}°`, Math.max(...yaws) > C.HEAD_SWAY * 0.7 && Math.min(...yaws) < -C.HEAD_SWAY * 0.7);
g.run(60, () => o.clean.room === 1);
check(`±${C.FETCH_BEFORE} dtk sebelum giliran habis: mengambil kemoceng, lalu pindah ke dapur`, o.clean.room === 1 && duster.state === 'owner' && ctx.time >= C.ROOM_TIME - C.FETCH_BEFORE - 2 && ctx.time <= C.ROOM_TIME + 8, ctx.time.toFixed(1));
const order = [];
g.run(220, () => {
  if (order.at(-1) !== o.clean.room) order.push(o.clean.room);
  return false;
});
check('urutan ruangan: tamu → dapur → kamar tidur → kamar mandi → lorong → ulang', order.join() === '1,2,3,4,0', order.join());
check('jadwal HUD: giliran 50 dtk', scheduledRoom(ctx).index === Math.floor(ctx.time / 50) % 5);

section('cek kolong (bagian rutinitas)');
g.play('minggu-bersih');
o.away = false;
// Kucing bersembunyi di kolong sofa sambil mengendap
g.park(2.0, 0, 0.95);
ctx.camRig.yaw = Math.PI;
o.away = true;
g.hold({ forward: true, sneak: true });
g.run(0.9);
g.hold({ sneak: true });
o.away = false;
ctx.state.invulnerableTimer = 0;
let checkedSofa = false;
g.run(50, () => {
  if (o.clean.step === 'check') checkedSofa = true;
  return ctx.capture.active;
});
g.hold({});
check(`setelah ${C.CHECK_AT} dtk menyapu ruang tamu: selalu membungkuk memeriksa kolong sofa`, checkedSofa);
check('kucing di kolong sofa ditarik keluar', ctx.capture.active);
g.play('minggu-bersih');
hideInBasket();
g.run(50);
check('keranjang cucian yang diam tetap aman', !ctx.capture.active && !!cat.inBox && o.state !== 'chase');

section('membereskan kekacauan');
g.play('minggu-bersih', { seedValue: 1617 });
const TISSUE = { x: 1.6, z: 0.55 }; // tisu di meja kopi ruang tamu (ruangan pertama)
const got = sneakyMischief('Tumpahkan tisu', TISSUE);
hideInBasket();
check(`tisu di meja kopi (ruang tamu): +${MISCHIEF.tissue.CHAOS}`, got === MISCHIEF.tissue.CHAOS);
ctx.state.timeLeft = 1e6;
// Hanya kekacauan yang TERLIHAT saat menyapu yang dibereskan; bisa baru
// terlihat di giliran ruang tamu berikutnya (5 ruangan × 50 dtk)
g.run(300, () => o.clean.step === 'tidy');
check('pemilik melihat kekacauan di ruangan jadwalnya → mendatangi & berjongkok', o.clean.step === 'tidy' && C.ROOMS[o.clean.room].id === 'living', `detik ${ctx.time.toFixed(0)}`);
g.run(C.TIDY_TIME + 3, () => ctx.state.chaos < got);
const pen = Math.round(got * C.TIDY_FRACTION);
check(`dibereskan: Chaos −${pen} (50%), angka merah melayang`, ctx.state.chaos === got - pen && g.floated('penalty').some((f) => f.text === `-${pen}`) && g.heard('tidy').length >= 1);
const tissue = ctx.mischief.instances.find((i) => i.type === 'tissue' && i.spec.x === 1.6);
check('objek kembali seperti semula & bisa dinakali sekali lagi', !!tissue && !tissue.done && !tissue.exhausted);
// Ulang: "Lho, kok?!"
const c1 = ctx.state.chaos;
const again = sneakyMischief('Tumpahkan tisu', TISSUE);
hideInBasket();
check('kenakalan ulang memberi Chaos lagi', again === MISCHIEF.tissue.CHAOS);
const m0 = o.meter;
g.run(300, () => g.floated('speech').some((f) => f.text.includes('Lho')));
check('melihat kekacauan ulang: "Lho, kok?!" +30 Chaos (balon teks)', g.floated('speech').some((f) => f.text.includes('Lho')) && g.heard('lhoKok').length >= 1 && ctx.state.chaos >= c1 + again + MISCHIEF.lhoKok.CHAOS - pen - 8);
check(`curiga pemilik +${C.LHO_KOK_SUSPICION}`, o.meter >= Math.min(S.NOISE_CAP, m0 + C.LHO_KOK_SUSPICION) - 9 || o.state !== 'routine');
g.run(300, () => {
  const t = ctx.mischief.instances.find((i) => i.type === 'tissue' && i.spec.x === 1.6);
  return t && t.exhausted;
});
const t2 = ctx.mischief.instances.find((i) => i.type === 'tissue' && i.spec.x === 1.6);
check('setelah dibereskan kedua kali: rapi tapi tidak bisa dinakali lagi', !!t2 && t2.exhausted && !ctx.interaction.items.some((i) => i.label === 'Tumpahkan tisu' && Math.abs(i.position.x - 1.6) < 0.01 && (!i.isEnabled || i.isEnabled(ctx))));

section('robot menyedot serpihan');
g.play('minggu-bersih', { seedValue: 1618 }); // robot diparkir dulu
o.away = true;
// gelas di kamar tidur (belum giliran dibersihkan, jadi tidak dibereskan pemilik)
const glassGot = sneakyMischief('Dorong gelas', { x: -5.3, z: -1.7 });
o.away = true;
g.run(1.5);
const shards = () => ctx.physics.bodies.filter((b) => b.radius <= C.SUCK_MAX_RADIUS && b.mesh.position.y < C.SUCK_MAX_Y + 0.02);
const s0 = shards();
check('pecahan gelas tidak memudar sendiri di level ini', s0.length >= 4 && (g.run(20), shards().length === s0.length), `${s0.length}`);
g.unparkRobots();
const r = ctx.obstacles[0];
const center = s0.reduce((a, b) => ({ x: a.x + b.mesh.position.x / s0.length, z: a.z + b.mesh.position.z / s0.length }), { x: 0, z: 0 });
let sucked = 0;
for (const b of s0) {
  r.mesh.position.set(b.mesh.position.x, 0, b.mesh.position.z);
  g.step();
  if (!ctx.physics.bodies.includes(b)) sucked++;
}
check('robot yang melintas menyedot pecahan (bunyi sedot)', sucked === s0.length && g.heard('suck').length >= 1, `${sucked}/${s0.length} @${center.x.toFixed(1)},${center.z.toFixed(1)}`);
check('bukti habis → kekacauan hilang (tidak dibereskan, Chaos tetap)', ctx.cleaning.messes.every((m) => m.type !== 'glass') && ctx.state.chaos === glassGot);
o.away = false;

section('kenakalan khusus');
check('nilai: pakaian 75 (0,6 m), kemoceng 35 (0,6 m), "Lho, kok?!" 30 tanpa combo', MISCHIEF.laundry.CHAOS === 75 && MISCHIEF.laundry.NOISE_RADIUS === 0.6 && MISCHIEF.duster.CHAOS === 35 && MISCHIEF.lhoKok.CHAOS === 30 && MISCHIEF.lhoKok.NO_COMBO === true);
g.play('minggu-bersih');
const lg = sneakyMischief('Acak pakaian bersih') || sneakyMischief(ctx.interaction.items.find((i) => /pakaian/i.test(i.label))?.label);
check('mengacak tumpukan pakaian bersih di kasur: +75', lg === 75, `${lg}`);
// Kemoceng
g.play('minggu-bersih');
hideInBasket();
g.run(C.DUST_TIME + 8, () => g.inst('duster').state === 'placed');
const d = g.inst('duster');
if (cat.inBox) {
  o.away = true;
  g.press('interact');
}
o.away = true;
g.park(d.home.x + 0.3, 0, d.home.z);
g.step();
check('kemoceng di lantai: prompt "Gigit kemoceng"', ctx.interaction.current && ctx.interaction.current.label === 'Gigit kemoceng');
g.press('interact');
check('E = gigit: kucing membawanya', cat.carrying === d && d.state === 'carried');
ctx.camRig.yaw = Math.PI;
g.hold({ forward: true });
g.run(0.8);
const sp = Math.hypot(cat.vel.x, cat.vel.z);
check(`membawa: kecepatan ×${DUSTER_PROP.CARRY_SPEED_MULT}, suara seret`, Math.abs(sp - PLAYER.WALK_SPEED * DUSTER_PROP.CARRY_SPEED_MULT) < 0.1 && g.noises.some((n) => n.source === 'step-drag'), sp.toFixed(2));
g.hold({});
g.press('jump');
g.run(0.3);
check('membawa: tidak bisa melompat', cat.mesh.position.y < 0.01);
const c2 = ctx.state.chaos;
g.press('interact');
check(`E = lepas < ${DUSTER_PROP.DROP_MIN_DIST} m dari tempatnya: tanpa Chaos`, d.state === 'dropped' && ctx.state.chaos === c2);
g.press('interact');
g.hold({ forward: true });
g.run(1.2);
g.hold({});
g.press('interact');
check(`dilepas ≥ ${DUSTER_PROP.DROP_MIN_DIST} m: +${MISCHIEF.duster.CHAOS}`, ctx.state.chaos === c2 + MISCHIEF.duster.CHAOS, `${ctx.state.chaos - c2}`);
// Kepergok membawa kemoceng
g.press('interact');
o.away = false;
o.state = 'curious';
o.mesh.position.set(cat.mesh.position.x, 0, cat.mesh.position.z - 1.5);
o.yaw = 0;
o.headYaw = 0;
o.attention = { x: cat.mesh.position.x, z: cat.mesh.position.z };
g.run(0.2);
check('pemilik melihat kucing membawa kemoceng = kepergok (meter 100)', o.meter >= S.MAX || o.state === 'chase' || ctx.capture.active);
const chaosBeforeCatch = ctx.state.chaos;
check('tertangkap → kemoceng terlepas tanpa Chaos', (() => {
  g.run(4, () => ctx.capture.active);
  g.run(0.2); // kemoceng dilepas pada update kenakalan berikutnya
  return ctx.capture.active && !cat.carrying && g.inst('duster').state === 'dropped' && ctx.state.chaos === chaosBeforeCatch;
})());

section('keranjang cucian');
g.play('minggu-bersih');
const basket = hideInBasket();
check('E = masuk: hanya mata mengintip', cat.inBox === basket && !cat.mesh.visible);
const bp = basket.mesh.position.clone();
g.hold({ forward: true });
g.run(0.6);
g.hold({});
check('keranjang tidak bisa dipindah (kucing diam di dalam)', basket.mesh.position.distanceTo(bp) < 0.01);

section('kembali ke Level 1');
g.play('senin-pagi');
g.hide();
g.step();
check('Level 1: tanpa bersih-bersih, sapu, speaker, keranjang; selimut kembali', !o.cleanMode && !ctx.cleaning && !ctx.sunday && !ctx.hideBoxes.some((b) => b.fixed) && ctx.mischief.instances.some((i) => i.type === 'blanket') && !__els['clean-rooms'].classList.contains('active'));
check('kamar tidur gelap lagi di Level 1', isInDarkZone(-5, -3));

finish();
